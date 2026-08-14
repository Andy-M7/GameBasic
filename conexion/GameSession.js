import { EventBus } from "../config/core/EventBus.js";
import { appState } from "../config/core/AppState.js";
import { storage } from "../config/storage/StorageManager.js";
import { profileService } from "../config/profile/ProfileService.js";
import { connectionManager } from "./ConnectionManager.js";
import { roomManager } from "./RoomManager.js";
import { syncManager } from "./SyncManager.js";
import { chatManager } from "./ChatManager.js";
import { SESSION_CONFIG } from "./connection.config.js";

export class GameSession {
    constructor() {
        this.events = new EventBus();
        this.gameId = null;
        this.profile = null;
        this.initialState = {};
        this.initialized = false;
        this.active = false;
        this.bindManagers();
    }

    on(eventName, callback) { return this.events.on(eventName, callback); }

    async init({ gameId, initialState = {} }) {
        if (!gameId) throw new Error("GameSession necesita un gameId.");
        this.gameId = String(gameId);
        this.initialState = { ...initialState };
        await storage.init();
        await profileService.init();
        const profile = profileService.getProfile();
        if (!profile) throw new Error("No existe un jugador activo.");

        const handoff = this.readHandoff();
        if (handoff && handoff.gameId === this.gameId && handoff.profileId !== profile.id) {
            throw new Error("La sesión pertenece a otro jugador.");
        }

        this.profile = profile;
        syncManager.configure({ namespace: this.gameId, initialState: this.initialState });
        appState.set("currentGame", this.gameId);
        this.initialized = true;
        const result = { gameId: this.gameId, profile: this.getProfile() };
        this.events.emit("session:ready", result);
        return result;
    }

    async createRoom({ code = null, roomSettings = {} } = {}) {
        this.ensureInitialized();
        this.prepareNetwork();
        const room = await roomManager.createRoom({ player: this.profile, code, settings: roomSettings });
        await chatManager.init();
        this.active = true;
        this.events.emit("session:room-created", room);
        return room;
    }

    async joinRoom(code) {
        this.ensureInitialized();
        this.prepareNetwork();
        const room = await roomManager.joinRoom({ code, player: this.profile });
        await chatManager.init();
        this.active = true;
        this.events.emit("session:room-joined", room);
        return room;
    }

    prepareNetwork() { connectionManager.enableReconnect(); }
    async sendChat(text, options = {}) { this.ensureActive(); return chatManager.send(text, options); }
    getChatMessages() { return chatManager.getMessages(); }
    sendAction(action, payload = null) { this.ensureActive(); return syncManager.sendAction(action, payload); }
    setState(state, options = {}) { this.ensureActive(); return syncManager.setState(state, options); }
    patchState(patch, options = {}) { this.ensureActive(); return syncManager.patch(patch, options); }
    getState() { return syncManager.getState(); }
    getRoom() { return roomManager.getRoomInfo(); }
    getPlayers() { return roomManager.getPlayers(); }
    isHost() { return roomManager.isHost(); }
    getProfile() { return this.profile ? { ...this.profile } : null; }

    readHandoff() {
        try {
            const raw = sessionStorage.getItem(SESSION_CONFIG.handoffKey);
            if (!raw) return null;
            const data = JSON.parse(raw);
            if (!data || data.version !== SESSION_CONFIG.handoffVersion || Number(data.expiresAt) < Date.now()) {
                this.clearHandoff();
                return null;
            }
            return data;
        } catch {
            this.clearHandoff();
            return null;
        }
    }

    clearHandoff() { sessionStorage.removeItem(SESSION_CONFIG.handoffKey); }

    bindManagers() {
        roomManager.on("room:player-joined", player => this.events.emit("player:joined", player));
        roomManager.on("room:player-reconnected", player => this.events.emit("player:joined", player));
        roomManager.on("room:player-left", player => this.events.emit("player:left", player));
        roomManager.on("room:peer-disconnected", data => this.events.emit("player:disconnected", data));
        roomManager.on("room:closed", () => {
            this.active = false;
            chatManager.reset();
            this.events.emit("session:room-closed");
        });
        syncManager.on("sync:state", data => this.events.emit("state:updated", data));
        syncManager.on("sync:action", data => this.events.emit("game:action", data));
        chatManager.on("chat:message", message => this.events.emit("chat:message", message));
        chatManager.on("chat:recovered", data => this.events.emit("chat:recovered", data));
        connectionManager.on("reconnect-scheduled", data => this.events.emit("connection:reconnecting", data));
        connectionManager.on("reconnect-failed", data => this.events.emit("connection:failed", data));
        connectionManager.on("peer-connected", data => this.events.emit("connection:connected", data));
    }

    ensureInitialized() {
        if (!this.initialized) throw new Error("GameSession todavía no está iniciado.");
    }

    ensureActive() {
        this.ensureInitialized();
        if (!this.active) throw new Error("No existe una sala activa.");
    }

    leave() {
        if (this.active) roomManager.leaveRoom();
        chatManager.reset();
        syncManager.reset(this.initialState);
        this.active = false;
        this.events.emit("session:left");
    }

    destroy() {
        this.leave();
        this.clearHandoff();
        this.gameId = null;
        this.profile = null;
        this.initialState = {};
        this.initialized = false;
    }
}

export const gameSession = new GameSession();
