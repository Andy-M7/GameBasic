import { EventBus } from "../config/core/EventBus.js";
import { connectionManager } from "./ConnectionManager.js";
import { ROOM_CONFIG } from "./connection.config.js";

function sessionId() {
    return globalThis.crypto?.randomUUID?.() || `room_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

export class RoomManager {
    constructor() {
        this.events = new EventBus();
        this.room = null;
        this.players = new Map();
        this.localPlayer = null;
        this.pendingJoin = null;
        this.joinOrderCounter = 0;
        this.bindConnectionEvents();
    }

    on(eventName, callback) { return this.events.on(eventName, callback); }

    generateRoomCode() {
        const bytes = new Uint8Array(ROOM_CONFIG.codeLength);
        crypto.getRandomValues(bytes);
        return [...bytes].map(value => ROOM_CONFIG.alphabet[value % ROOM_CONFIG.alphabet.length]).join("");
    }

    normalizeCode(code) { return String(code || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, ""); }
    roomPeerId(code) { return ROOM_CONFIG.prefix + this.normalizeCode(code).toLowerCase(); }

    async createRoom({ player, code = null, settings = {} }) {
        this.validatePlayer(player);
        const roomCode = this.normalizeCode(code || this.generateRoomCode());
        this.validateRoomCode(roomCode);
        this.localPlayer = this.preparePlayer(player);
        const localPeerId = await connectionManager.start({
            peerId: this.roomPeerId(roomCode),
            metadata: { roomCode, profileId: player.id, role: "host" },
            maxPeers: ROOM_CONFIG.maxPlayers - 1
        });
        const createdAt = Date.now();
        this.room = {
            code: roomCode,
            sessionId: sessionId(),
            hostPeerId: localPeerId,
            localPeerId,
            isHost: true,
            maxPlayers: ROOM_CONFIG.maxPlayers,
            createdAt,
            settings: { ...settings }
        };
        this.joinOrderCounter = 0;
        this.players.clear();
        this.players.set(localPeerId, {
            ...this.localPlayer,
            peerId: localPeerId,
            host: true,
            connected: true,
            joinedAt: createdAt,
            joinOrder: 0
        });
        const info = this.getRoomInfo();
        this.events.emit("room:created", info);
        return info;
    }

    async joinRoom({ code, player }) {
        this.validatePlayer(player);
        const roomCode = this.normalizeCode(code);
        this.validateRoomCode(roomCode);
        this.localPlayer = this.preparePlayer(player);
        const localPeerId = await connectionManager.start({
            metadata: { roomCode, profileId: player.id, role: "player" },
            maxPeers: 1
        });
        const hostPeerId = this.roomPeerId(roomCode);
        this.room = {
            code: roomCode,
            sessionId: null,
            hostPeerId,
            localPeerId,
            isHost: false,
            maxPlayers: ROOM_CONFIG.maxPlayers,
            createdAt: null,
            settings: {}
        };
        this.players.clear();
        await connectionManager.connect(hostPeerId, { roomCode, profileId: player.id, role: "player" });
        const welcome = this.waitForWelcome();
        this.sendJoinRequest();
        return welcome;
    }

    sendJoinRequest() {
        if (!this.room || this.room.isHost) return false;
        return connectionManager.send(this.room.hostPeerId, { type: "room:join", player: this.localPlayer });
    }

    waitForWelcome() {
        if (this.pendingJoin) return this.pendingJoin.promise;
        let resolveJoin, rejectJoin;
        const promise = new Promise((resolve, reject) => { resolveJoin = resolve; rejectJoin = reject; });
        const timer = setTimeout(() => {
            this.pendingJoin = null;
            rejectJoin(new Error("La sala no respondió."));
        }, ROOM_CONFIG.joinTimeoutMs);
        this.pendingJoin = {
            promise,
            resolve: value => { clearTimeout(timer); this.pendingJoin = null; resolveJoin(value); },
            reject: error => { clearTimeout(timer); this.pendingJoin = null; rejectJoin(error); }
        };
        return promise;
    }

    bindConnectionEvents() {
        connectionManager.on("data", payload => this.handleMessage(payload.peerId, payload.data));
        connectionManager.on("peer-connected", payload => this.handlePeerConnected(payload.peerId));
        connectionManager.on("peer-disconnected", payload => this.handleDisconnect(payload.peerId));
    }

    handlePeerConnected(peerId) {
        if (!this.room) return;
        if (!this.room.isHost && peerId === this.room.hostPeerId) this.sendJoinRequest();
    }

    handleMessage(peerId, message) {
        if (!message || typeof message !== "object") return;
        const handlers = {
            "room:join": () => this.handleJoinRequest(peerId, message),
            "room:welcome": () => this.handleWelcome(message),
            "room:rejected": () => this.handleRejected(message),
            "room:player-joined": () => this.handlePlayerJoined(message.player),
            "room:player-left": () => this.handlePlayerLeft(message.peerId),
            "room:leave": () => this.handleGuestLeave(peerId),
            "room:closed": () => this.handleRoomClosed()
        };
        handlers[message.type]?.();
    }

    handleJoinRequest(peerId, message) {
        if (!this.room?.isHost) return;
        const existingByPeer = this.players.get(peerId);
        const existingByProfile = [...this.players.values()].find(item => item.id === message.player?.id && !item.host);
        const reconnecting = Boolean(existingByPeer || existingByProfile);
        if (!reconnecting && this.players.size >= this.room.maxPlayers) {
            connectionManager.send(peerId, { type: "room:rejected", reason: "room-full" });
            connectionManager.disconnect(peerId);
            return;
        }

        const previous = existingByPeer || existingByProfile;
        if (existingByProfile && existingByProfile.peerId !== peerId) this.players.delete(existingByProfile.peerId);
        const player = {
            ...this.preparePlayer(message.player),
            peerId,
            host: false,
            connected: true,
            joinedAt: previous?.joinedAt || Date.now(),
            joinOrder: previous?.joinOrder ?? ++this.joinOrderCounter
        };
        this.players.set(peerId, player);
        connectionManager.send(peerId, { type: "room:welcome", room: this.getRoomInfo(), players: this.getPlayers() });
        if (!reconnecting) connectionManager.broadcast({ type: "room:player-joined", player }, peerId);
        this.events.emit(reconnecting ? "room:player-reconnected" : "room:player-joined", player);
    }

    handleWelcome(message) {
        if (!this.room || this.room.isHost) return;
        this.room = { ...this.room, ...(message.room || {}), localPeerId: connectionManager.getLocalPeerId(), isHost: false };
        this.players.clear();
        for (const player of message.players || []) if (player?.peerId) this.players.set(player.peerId, player);
        const localPeerId = connectionManager.getLocalPeerId();
        const known = [...this.players.values()].find(item => item.id === this.localPlayer?.id);
        this.players.set(localPeerId, {
            ...this.localPlayer,
            peerId: localPeerId,
            host: false,
            connected: true,
            joinedAt: known?.joinedAt || Date.now(),
            joinOrder: known?.joinOrder ?? 999
        });
        const info = this.getRoomInfo();
        this.pendingJoin?.resolve(info);
        this.events.emit("room:joined", info);
    }

    handleRejected(message) {
        const reason = message.reason === "room-full" ? "La sala está llena." : "No se pudo entrar a la sala.";
        this.pendingJoin?.reject(new Error(reason));
        this.events.emit("room:rejected", { reason: message.reason });
    }

    handlePlayerJoined(player) {
        if (!player?.peerId) return;
        this.players.set(player.peerId, player);
        this.events.emit("room:player-joined", player);
    }

    handlePlayerLeft(peerId) {
        const player = this.players.get(peerId);
        this.players.delete(peerId);
        this.events.emit("room:player-left", player || { peerId });
    }

    handleGuestLeave(peerId) {
        if (!this.room?.isHost) return;
        this.handlePlayerLeft(peerId);
        connectionManager.broadcast({ type: "room:player-left", peerId });
        connectionManager.disconnect(peerId);
    }

    handleDisconnect(peerId) {
        const player = this.players.get(peerId);
        if (player) {
            player.connected = false;
            this.players.set(peerId, player);
        }
        this.events.emit("room:peer-disconnected", { peerId, player: player || null });
    }

    handleRoomClosed() {
        this.events.emit("room:closed");
        connectionManager.stop();
        this.reset();
    }

    leaveRoom() {
        if (!this.room) return;
        if (this.room.isHost) connectionManager.broadcast({ type: "room:closed" });
        else connectionManager.send(this.room.hostPeerId, { type: "room:leave" });
        connectionManager.stop();
        this.reset();
    }

    validatePlayer(player) { if (!player?.id) throw new Error("Faltan los datos del jugador."); }
    validateRoomCode(code) { if (code.length !== ROOM_CONFIG.codeLength) throw new Error("Código de sala inválido."); }
    preparePlayer(player) { return { id: player.id, username: String(player.username || "Jugador").slice(0, 20), avatarKey: player.avatarKey || null }; }

    getRoomInfo() { return this.room ? { ...this.room, playerCount: this.players.size } : null; }
    getPlayers() { return [...this.players.values()].map(player => ({ ...player })); }
    getLocalPlayer() { return this.localPlayer ? { ...this.localPlayer } : null; }
    getHostPeerId() { return this.room?.hostPeerId || null; }
    isHost() { return Boolean(this.room?.isHost); }

    reset() {
        this.pendingJoin?.reject?.(new Error("La sala fue cerrada."));
        this.pendingJoin = null;
        this.room = null;
        this.players.clear();
        this.localPlayer = null;
        this.joinOrderCounter = 0;
    }
}

export const roomManager = new RoomManager();
