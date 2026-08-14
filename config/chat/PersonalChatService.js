import { EventBus } from "../core/EventBus.js";
import { normalizeUsername } from "../core/Utils.js";
import { CHAT_CONFIG, STORAGE_LIMITS_CONFIG } from "../app.config.js";
import { storage } from "../storage/StorageManager.js";
import { profileService } from "../profile/ProfileService.js";

function uid(prefix = "msg") {
    return globalThis.crypto?.randomUUID?.() || `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

export class PersonalChatService {
    constructor() {
        this.events = new EventBus();
        this.profile = null;
        this.peer = null;
        this.peerReady = null;
        this.codePeer = null;
        this.friends = new Map();
        this.connections = new Map();
        this.pendingAcks = new Map();
        this.initialized = false;
        this.searchableByUsername = true;
        this.searchableByCode = false;
    }

    on(name, callback) { return this.events.on(name, callback); }

    async init() {
        if (this.initialized) return true;
        await storage.init();
        await profileService.init();
        this.profile = profileService.getProfile();
        if (!this.profile) return false;
        await this.loadFriends();
        this.events.emit("personal:friends", this.getFriends());
        this.startPeer();
        this.startCodePeer();
        this.initialized = true;
        return true;
    }

    handle(username) {
        return normalizeUsername(username || "")
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9_-]/g, "-")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "")
            .slice(0, 42);
    }

    normalizeShortId(value) {
        const compact = String(value || "")
            .trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (!/^GB[A-Z0-9]{6}$/.test(compact)) return null;
        return `GB-${compact.slice(2)}`;
    }

    parseReference(reference) {
        const raw = String(reference || "").trim();
        if (!raw) return {};
        const shortId = this.normalizeShortId(raw);
        if (shortId) return { shortId };
        if (/^gb_usr_[A-Za-z0-9_-]+$/i.test(raw)) return { id: raw };
        return { username: raw.replace(/^@/, "").trim() };
    }

    keyForUsername(username) { return `@${this.handle(username)}`; }
    peerIdForUsername(username) { return `${CHAT_CONFIG.personal.peerPrefix}${this.handle(username)}`; }
    peerIdForCode(shortId) {
        const code = this.normalizeShortId(shortId)?.replace(/[^A-Z0-9]/g, "").toLowerCase();
        return code ? `${CHAT_CONFIG.personal.codePeerPrefix || "gb-user-code-"}${code}` : null;
    }
    peerIdForId(profileId) {
        const clean = String(profileId || "").replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 70);
        return `${CHAT_CONFIG.personal.legacyPeerPrefix}${clean}`;
    }

    getOwnCode() { return this.profile?.shortId || ""; }
    getOwnUsername() { return this.profile?.username || ""; }
    friendsKey() { return `personal:friends:${this.profile?.id}`; }
    threadKey(friendKey) { return `personal:thread:${this.profile?.id}:${friendKey}`; }

    normalizeFriend(raw = {}) {
        const shortId = this.normalizeShortId(raw.shortId);
        const suppliedName = String(raw.username || "").trim().slice(0, 20);
        const username = suppliedName || shortId || "Amigo";
        const handle = raw.handle || (suppliedName ? this.handle(suppliedName) : "");
        const key = raw.key || (raw.id ? `id:${raw.id}` : null) || (shortId ? `#${shortId}` : null) || (handle ? `@${handle}` : null);
        return {
            key,
            id: raw.id || null,
            shortId,
            username,
            handle,
            addedAt: Number(raw.addedAt) || Date.now(),
            online: false
        };
    }

    async loadFriends() {
        const saved = await storage.chats.get(this.friendsKey());
        this.friends.clear();
        for (const raw of Array.isArray(saved) ? saved.slice(-STORAGE_LIMITS_CONFIG.maxFriends) : []) {
            const friend = this.normalizeFriend(raw);
            if (friend.key) this.friends.set(friend.key, friend);
        }
    }

    async saveFriends() {
        const list = [...this.friends.values()]
            .slice(-STORAGE_LIMITS_CONFIG.maxFriends)
            .map(({ online, ...friend }) => friend);
        await storage.chats.set(this.friendsKey(), list);
    }

    getFriends() { return [...this.friends.values()].map(friend => ({ ...friend })); }

    resolveKey(ref) {
        if (this.friends.has(ref)) return ref;
        const text = String(ref || "").trim();
        const shortId = this.normalizeShortId(text);
        for (const [key, friend] of this.friends) {
            if (
                friend.id === text ||
                (shortId && friend.shortId === shortId) ||
                friend.handle === this.handle(text.replace(/^@/, "")) ||
                normalizeUsername(friend.username) === normalizeUsername(text.replace(/^@/, ""))
            ) return key;
        }
        return null;
    }

    getFriend(ref) {
        const key = this.resolveKey(ref) || ref;
        const value = this.friends.get(key);
        return value ? { ...value } : null;
    }

    async addFriend({ reference = null, id = null, shortId = null, username = null } = {}) {
        await this.init();
        const parsed = reference ? this.parseReference(reference) : {};
        id = id || parsed.id || null;
        shortId = this.normalizeShortId(shortId || parsed.shortId);
        username = String(username || parsed.username || "").trim().slice(0, 20) || null;

        if (!id && !shortId && !username) throw new Error("Ingresa un usuario o ID de GamesBasic.");
        if (id && id === this.profile.id) throw new Error("Ese es tu propio ID.");
        if (shortId && shortId === this.normalizeShortId(this.profile.shortId)) throw new Error("Ese es tu propio ID.");
        if (username && normalizeUsername(username) === normalizeUsername(this.profile.username)) throw new Error("Ese es tu propio usuario.");

        const existingKey =
            (id && this.resolveKey(id)) ||
            (shortId && this.resolveKey(shortId)) ||
            (username && this.resolveKey(username));

        const key = existingKey ||
            (id ? `id:${id}` : null) ||
            (shortId ? `#${shortId}` : null) ||
            this.keyForUsername(username);

        const previous = this.friends.get(key) || {};
        const friend = this.normalizeFriend({
            ...previous,
            key,
            id: id || previous.id || null,
            shortId: shortId || previous.shortId || null,
            username: username || previous.username || null,
            addedAt: previous.addedAt || Date.now()
        });

        this.friends.set(key, friend);
        await this.saveFriends();
        this.events.emit("personal:friends", this.getFriends());
        return this.getFriend(key);
    }

    async removeFriend(ref) {
        const key = this.resolveKey(ref);
        if (!key) return false;
        this.connections.get(key)?.close?.();
        this.connections.delete(key);
        this.friends.delete(key);
        await storage.chats.delete(this.threadKey(key));
        await this.saveFriends();
        this.events.emit("personal:friends", this.getFriends());
        return true;
    }

    async getMessages(ref) {
        const key = this.resolveKey(ref) || ref;
        const saved = await storage.chats.get(this.threadKey(key));
        return Array.isArray(saved) ? saved.slice(-CHAT_CONFIG.personal.maxMessagesPerFriend) : [];
    }

    async appendMessage(ref, message) {
        const key = this.resolveKey(ref) || ref;
        const messages = await this.getMessages(key);
        if (!messages.some(item => item.id === message.id)) messages.push(message);
        const trimmed = messages.slice(-CHAT_CONFIG.personal.maxMessagesPerFriend);
        await storage.chats.set(this.threadKey(key), trimmed);
        return trimmed;
    }

    startPeer() {
        if (this.peer || typeof globalThis.Peer !== "function") return;
        this.peerReady = this.openPeer(this.peerIdForUsername(this.profile.username), true);
        this.peerReady.catch(() => {});
    }

    startCodePeer() {
        if (this.codePeer || typeof globalThis.Peer !== "function") return;
        const peerId = this.peerIdForCode(this.profile.shortId);
        if (!peerId) return;
        try {
            const peer = new globalThis.Peer(peerId);
            this.codePeer = peer;
            peer.on("open", () => {
                this.searchableByCode = true;
                this.events.emit("personal:code-ready", { peerId, shortId: this.profile.shortId });
            });
            peer.on("connection", connection => this.bindConnection(connection));
            peer.on("error", error => {
                if (error?.type === "unavailable-id") this.searchableByCode = false;
                else if (error?.type !== "peer-unavailable") console.warn("PersonalChat ID PeerJS:", error);
            });
        } catch (error) {
            console.warn("No se pudo habilitar el ID de chat:", error);
        }
    }

    openPeer(peerId, usernameAlias) {
        return new Promise((resolve, reject) => {
            this.peer = new globalThis.Peer(peerId);
            const timer = setTimeout(() => reject(new Error("No se pudo iniciar el chat personal.")), 6500);
            this.peer.on("open", () => {
                clearTimeout(timer);
                this.searchableByUsername = usernameAlias;
                this.events.emit("personal:ready", { peerId, searchableByUsername: usernameAlias });
                resolve(true);
            });
            this.peer.on("connection", connection => this.bindConnection(connection));
            this.peer.on("error", error => {
                if (error?.type === "unavailable-id" && usernameAlias) {
                    clearTimeout(timer);
                    try { this.peer.destroy(); } catch {}
                    this.peer = null;
                    this.searchableByUsername = false;
                    this.peerReady = this.openPeer(this.peerIdForId(this.profile.id), false);
                    this.peerReady.then(resolve).catch(reject);
                    return;
                }
                if (error?.type !== "peer-unavailable") console.warn("PersonalChat PeerJS:", error);
            });
        });
    }

    async ensurePeer() {
        await this.init();
        if (!this.peer) throw new Error("El chat personal no está disponible.");
        if (this.peer.open) return true;
        await this.peerReady;
        return true;
    }

    bindConnection(connection, friendKey = null) {
        const metadata = connection.metadata || {};
        let key = friendKey;
        const open = async () => {
            const friend = await this.addFriend({
                id: metadata.profileId,
                shortId: metadata.shortId,
                username: metadata.username || null
            });
            key = friend.key;
            this.connections.set(key, connection);
            this.setOnline(key, true);
            try {
                connection.send({
                    type: "personal:hello",
                    profileId: this.profile.id,
                    shortId: this.profile.shortId,
                    username: this.profile.username
                });
            } catch {}
        };
        connection.on("open", open);
        connection.on("data", data => this.handlePacket(connection, data, key));
        connection.on("close", () => key && this.setOnline(key, false));
        connection.on("error", () => key && this.setOnline(key, false));
        if (connection.open) open();
    }

    setOnline(ref, online) {
        const key = this.resolveKey(ref) || ref;
        const friend = this.friends.get(key);
        if (friend) { friend.online = Boolean(online); this.friends.set(key, friend); }
        this.events.emit("personal:presence", { friendId: key, online: Boolean(online) });
    }

    async connectTarget(target, key) {
        if (!target) throw new Error("offline");
        const connection = this.peer.connect(target, {
            reliable: true,
            metadata: {
                profileId: this.profile.id,
                shortId: this.profile.shortId,
                username: this.profile.username
            }
        });
        this.bindConnection(connection, key);
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                try { connection.close(); } catch {}
                reject(new Error("offline"));
            }, CHAT_CONFIG.personal.connectTimeoutMs);
            connection.on("open", () => { clearTimeout(timer); resolve(connection); });
            connection.on("error", () => { clearTimeout(timer); reject(new Error("offline")); });
        });
    }

    async connect(ref) {
        await this.ensurePeer();
        const key = this.resolveKey(ref);
        const friend = key ? this.friends.get(key) : null;
        if (!friend) throw new Error("Amigo no encontrado.");
        const existing = this.connections.get(key);
        if (existing?.open) return existing;

        const targets = [];
        if (friend.shortId) targets.push(this.peerIdForCode(friend.shortId));
        if (friend.username && !this.normalizeShortId(friend.username)) targets.push(this.peerIdForUsername(friend.username));
        if (friend.id) targets.push(this.peerIdForId(friend.id));

        for (const target of [...new Set(targets.filter(Boolean))]) {
            try { return await this.connectTarget(target, key); }
            catch {}
        }
        throw new Error("offline");
    }

    async sendMessage(ref, text) {
        const key = this.resolveKey(ref);
        const clean = String(text || "").trim().slice(0, CHAT_CONFIG.maxMessageLength);
        if (!key || !clean) return { sent: false, reason: clean ? "friend" : "empty" };
        let connection;
        try { connection = await this.connect(key); }
        catch { this.setOnline(key, false); return { sent: false, reason: "offline" }; }
        const message = {
            id: uid(),
            fromId: this.profile.id,
            fromShortId: this.profile.shortId,
            fromName: this.profile.username,
            toId: this.friends.get(key)?.id || key,
            text: clean,
            createdAt: Date.now()
        };
        const ack = new Promise(resolve => {
            const timer = setTimeout(() => { this.pendingAcks.delete(message.id); resolve(false); }, CHAT_CONFIG.personal.ackTimeoutMs);
            this.pendingAcks.set(message.id, () => { clearTimeout(timer); this.pendingAcks.delete(message.id); resolve(true); });
        });
        try { connection.send({ type: "personal:message", message }); }
        catch { return { sent: false, reason: "offline" }; }
        if (!(await ack)) return { sent: false, reason: "offline" };
        await this.appendMessage(key, { ...message, mine: true });
        this.events.emit("personal:message", { friendId: key, message: { ...message, mine: true } });
        return { sent: true, message };
    }

    async handlePacket(connection, packet, hintedKey = null) {
        if (!packet || typeof packet !== "object") return;
        if (packet.type === "personal:ack") { this.pendingAcks.get(packet.messageId)?.(); return; }
        if (packet.type === "personal:hello" && packet.username) {
            const friend = await this.addFriend({ id: packet.profileId, shortId: packet.shortId, username: packet.username });
            this.connections.set(friend.key, connection);
            this.setOnline(friend.key, true);
            return;
        }
        if (packet.type !== "personal:message" || !packet.message?.fromName) return;
        const message = packet.message;
        const friend = await this.addFriend({ id: message.fromId, shortId: message.fromShortId, username: message.fromName });
        const key = friend.key || hintedKey;
        await this.appendMessage(key, { ...message, mine: false });
        try { connection.send({ type: "personal:ack", messageId: message.id }); } catch {}
        this.events.emit("personal:message", { friendId: key, message: { ...message, mine: false } });
    }

    destroy() {
        for (const connection of this.connections.values()) try { connection.close(); } catch {}
        this.connections.clear();
        try { this.peer?.destroy?.(); } catch {}
        try { this.codePeer?.destroy?.(); } catch {}
        this.peer = null;
        this.codePeer = null;
        this.initialized = false;
        this.searchableByCode = false;
    }
}

export const personalChatService = new PersonalChatService();
