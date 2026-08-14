import { CHAT_CONFIG } from "../config/app.config.js";
import { EventBus } from "../config/core/EventBus.js";
import { generateId } from "../config/core/Utils.js";
import { connectionManager } from "./ConnectionManager.js";
import { roomManager } from "./RoomManager.js";

const PUBLIC = "public";
const PRIVATE = "private";

export class ChatManager {
    constructor() {
        this.events = new EventBus();
        this.messages = [];
        this.messageIds = new Set();
        this.pending = [];
        this.lastSendAt = 0;
        this.initialized = false;
        this.roomSessionKey = null;
        this.nextSeq = 1;
        this.recovery = new Map();
        this.bindConnectionEvents();
    }

    on(eventName, callback) { return this.events.on(eventName, callback); }

    async init() {
        const room = roomManager.getRoomInfo();
        if (!room?.code) throw new Error("No existe una sala activa.");
        const key = `${room.code}:${room.sessionId || room.createdAt || "session"}`;
        if (this.roomSessionKey !== key) this.resetMemory();
        this.roomSessionKey = key;
        this.initialized = true;
        if (!roomManager.isHost()) this.requestRecovery();
        this.flushPending();
        return this.getMessages();
    }

    createMessage(text, { visibility = PUBLIC, recipientIds = [] } = {}) {
        const player = roomManager.getLocalPlayer();
        if (!player?.id) throw new Error("No existe un jugador activo.");
        const clean = String(text || "").trim().slice(0, CHAT_CONFIG.maxMessageLength);
        if (!clean) throw new Error("El mensaje está vacío.");
        const safeVisibility = visibility === PRIVATE ? PRIVATE : PUBLIC;
        return {
            id: generateId("msg_"),
            seq: null,
            senderId: player.id,
            senderName: player.username,
            text: clean,
            visibility: safeVisibility,
            recipientIds: safeVisibility === PRIVATE ? [...new Set(recipientIds.map(String))] : [],
            createdAt: Date.now()
        };
    }

    async send(text, options = {}) {
        const now = Date.now();
        if (now - this.lastSendAt < CHAT_CONFIG.minimumSendIntervalMs) return false;
        const message = this.createMessage(text, options);
        this.lastSendAt = now;

        if (roomManager.isHost()) {
            const official = this.makeOfficial(message);
            this.distributeOfficial(official);
            return true;
        }

        const hostPeerId = roomManager.getHostPeerId();
        if (hostPeerId && connectionManager.isConnected(hostPeerId)) {
            connectionManager.send(hostPeerId, { channel: "chat", type: "chat:submit", message });
            this.addMessage({ ...message, localPending: true });
            return true;
        }

        this.queuePending(message);
        this.addMessage({ ...message, localPending: true });
        this.events.emit("chat:queued", message);
        return false;
    }

    makeOfficial(message) {
        return { ...message, seq: this.nextSeq++, localPending: false, createdAt: Number(message.createdAt) || Date.now() };
    }

    distributeOfficial(message) {
        if (message.visibility === PRIVATE) {
            const recipients = new Set([message.senderId, ...(message.recipientIds || [])]);
            const localId = roomManager.getLocalPlayer()?.id;
            if (localId && recipients.has(localId)) this.addMessage(message);
            for (const player of roomManager.getPlayers()) {
                if (!player.host && recipients.has(player.id) && player.peerId) {
                    connectionManager.send(player.peerId, { channel: "chat", type: "chat:message", message });
                }
            }
            return;
        }
        this.addMessage(message);
        connectionManager.broadcast({ channel: "chat", type: "chat:message", message });
    }

    bindConnectionEvents() {
        connectionManager.on("data", payload => this.handleNetworkMessage(payload.peerId, payload.data));
        connectionManager.on("peer-connected", payload => {
            if (payload.peerId === roomManager.getHostPeerId()) {
                this.flushPending();
                if (!roomManager.isHost()) this.requestRecovery();
            }
        });
        roomManager.on("room:joined", () => { this.flushPending(); this.requestRecovery(); });
        roomManager.on("room:player-reconnected", player => {
            if (roomManager.isHost() && player?.peerId) this.sendRecoveryTo(player.peerId, this.lastPublicSeq());
        });
    }

    async handleNetworkMessage(peerId, packet) {
        if (!packet || packet.channel !== "chat") return;
        switch (packet.type) {
            case "chat:submit": this.handleSubmit(peerId, packet.message); break;
            case "chat:message": this.addMessage(packet.message); break;
            case "chat:history-request": this.handleHistoryRequest(peerId, packet.afterSeq); break;
            case "chat:history-probe": this.handleHistoryProbe(packet); break;
            case "chat:history-supply": this.handleHistorySupply(peerId, packet); break;
            case "chat:history-response": this.handleHistoryResponse(packet.messages); break;
        }
    }

    handleSubmit(peerId, message) {
        if (!roomManager.isHost()) return;
        const player = roomManager.getPlayers().find(item => item.peerId === peerId);
        if (!player || !this.validateIncoming(message, player)) return;
        const official = this.makeOfficial({
            ...message,
            senderId: player.id,
            senderName: player.username,
            recipientIds: Array.isArray(message.recipientIds) ? message.recipientIds.map(String).slice(0, 8) : []
        });
        this.distributeOfficial(official);
    }

    validateIncoming(message, player) {
        if (!message?.id || message.senderId !== player.id || typeof message.text !== "string") return false;
        const text = message.text.trim();
        if (!text || text.length > CHAT_CONFIG.maxMessageLength) return false;
        if (message.visibility === PRIVATE && !Array.isArray(message.recipientIds)) return false;
        return true;
    }

    addMessage(message) {
        if (!message?.id) return false;
        const normalized = {
            id: message.id,
            seq: Number.isFinite(Number(message.seq)) ? Number(message.seq) : null,
            senderId: String(message.senderId || ""),
            senderName: String(message.senderName || "Jugador").slice(0, 20),
            text: String(message.text || "").slice(0, CHAT_CONFIG.maxMessageLength),
            visibility: message.visibility === PRIVATE ? PRIVATE : PUBLIC,
            recipientIds: Array.isArray(message.recipientIds) ? message.recipientIds.map(String) : [],
            createdAt: Number(message.createdAt) || Date.now(),
            localPending: Boolean(message.localPending)
        };

        const existingIndex = this.messages.findIndex(item => item.id === normalized.id);
        if (existingIndex >= 0) {
            const previous = this.messages[existingIndex];
            this.messages[existingIndex] = { ...previous, ...normalized, localPending: normalized.seq == null && previous.localPending };
            this.events.emit("chat:message-updated", { ...this.messages[existingIndex] });
            return true;
        }

        this.messageIds.add(normalized.id);
        this.messages.push(normalized);
        this.messages.sort((a, b) => (a.seq ?? Number.MAX_SAFE_INTEGER) - (b.seq ?? Number.MAX_SAFE_INTEGER) || a.createdAt - b.createdAt);
        while (this.messages.length > CHAT_CONFIG.maxMessagesPerRoom) {
            const removed = this.messages.shift();
            if (removed?.id) this.messageIds.delete(removed.id);
        }
        if (normalized.seq && roomManager.isHost()) this.nextSeq = Math.max(this.nextSeq, normalized.seq + 1);
        this.events.emit("chat:message", { ...normalized });
        return true;
    }

    queuePending(message) {
        this.pending.push(message);
        this.pending = this.pending.slice(-CHAT_CONFIG.maxPendingMessages);
    }

    flushPending() {
        if (roomManager.isHost()) return true;
        const hostPeerId = roomManager.getHostPeerId();
        if (!hostPeerId || !connectionManager.isConnected(hostPeerId)) return false;
        const pending = [...this.pending];
        this.pending = [];
        for (const message of pending) connectionManager.send(hostPeerId, { channel: "chat", type: "chat:submit", message });
        if (pending.length) this.events.emit("chat:flushed", { count: pending.length });
        return true;
    }

    publicMessagesAfter(afterSeq = 0) {
        return this.messages.filter(message => message.visibility === PUBLIC && Number(message.seq) > Number(afterSeq || 0)).map(message => ({ ...message }));
    }

    lastPublicSeq() {
        return this.messages.reduce((max, message) => message.visibility === PUBLIC ? Math.max(max, Number(message.seq) || 0) : max, 0);
    }

    requestRecovery() {
        if (roomManager.isHost()) return;
        const hostPeerId = roomManager.getHostPeerId();
        if (!hostPeerId || !connectionManager.isConnected(hostPeerId)) return;
        connectionManager.send(hostPeerId, { channel: "chat", type: "chat:history-request", afterSeq: this.lastPublicSeq() });
    }

    handleHistoryRequest(requesterPeerId, afterSeq = 0) {
        if (!roomManager.isHost()) return;
        const requestId = generateId("hist_");
        const context = {
            requesterPeerId,
            afterSeq: Number(afterSeq) || 0,
            candidates: [{ peerId: roomManager.getRoomInfo()?.localPeerId, messages: this.publicMessagesAfter(afterSeq) }]
        };
        this.recovery.set(requestId, context);
        connectionManager.broadcast({ channel: "chat", type: "chat:history-probe", requestId, afterSeq: context.afterSeq }, requesterPeerId);
        setTimeout(() => this.finishRecovery(requestId), 180);
    }

    handleHistoryProbe(packet) {
        if (roomManager.isHost()) return;
        const hostPeerId = roomManager.getHostPeerId();
        if (!hostPeerId) return;
        connectionManager.send(hostPeerId, {
            channel: "chat",
            type: "chat:history-supply",
            requestId: packet.requestId,
            messages: this.publicMessagesAfter(packet.afterSeq)
        });
    }

    handleHistorySupply(peerId, packet) {
        if (!roomManager.isHost()) return;
        const context = this.recovery.get(packet.requestId);
        if (!context || !Array.isArray(packet.messages)) return;
        context.candidates.push({ peerId, messages: packet.messages.filter(message => message?.visibility !== PRIVATE) });
    }

    finishRecovery(requestId) {
        const context = this.recovery.get(requestId);
        if (!context) return;
        this.recovery.delete(requestId);
        const scored = context.candidates.map(candidate => {
            const messages = candidate.messages.filter(message => Number(message.seq) > context.afterSeq && message.visibility !== PRIVATE);
            const lastSeq = messages.reduce((max, message) => Math.max(max, Number(message.seq) || 0), 0);
            return { ...candidate, messages, lastSeq };
        }).sort((a, b) => b.lastSeq - a.lastSeq || b.messages.length - a.messages.length);
        const best = scored[0]?.messages || [];
        this.sendRecoveryTo(context.requesterPeerId, context.afterSeq, best);
    }

    sendRecoveryTo(peerId, afterSeq = 0, supplied = null) {
        const messages = Array.isArray(supplied) ? supplied : this.publicMessagesAfter(afterSeq);
        connectionManager.send(peerId, { channel: "chat", type: "chat:history-response", messages });
    }

    handleHistoryResponse(messages) {
        if (!Array.isArray(messages)) return;
        for (const message of messages) if (message?.visibility !== PRIVATE) this.addMessage(message);
        this.events.emit("chat:recovered", { count: messages.length });
    }

    getMessages() { return this.messages.map(message => ({ ...message })); }

    clearHistory() {
        this.messages = [];
        this.messageIds.clear();
        this.pending = [];
        this.events.emit("chat:cleared");
        return true;
    }

    resetMemory() {
        this.messages = [];
        this.messageIds.clear();
        this.pending = [];
        this.lastSendAt = 0;
        this.nextSeq = 1;
        this.recovery.clear();
    }

    reset() {
        this.resetMemory();
        this.roomSessionKey = null;
        this.initialized = false;
    }
}

export const chatManager = new ChatManager();
