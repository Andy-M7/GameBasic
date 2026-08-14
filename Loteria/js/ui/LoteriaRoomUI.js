import { EventBus } from "../../../config/core/EventBus.js";
import { toast } from "../../../config/ui/Toast.js";
import { gameSession } from "../../../conexion/GameSession.js";
import { loteriaGameUI } from "./LoteriaGameUI.js";
import { loteriaPlayersUI } from "./LoteriaPlayersUI.js";
import { loteriaChatUI } from "./LoteriaChatUI.js";

export class LoteriaRoomUI {
    constructor() {
        this.events = new EventBus();
        this.initialized = false;
        this.active = false;
    }

    on(eventName, callback) { return this.events.on(eventName, callback); }

    init() {
        if (this.initialized) return;
        loteriaPlayersUI.init();
        loteriaChatUI.init();
        loteriaChatUI.setEnabled(false);
        this.bindChat();
        this.bindSession();
        this.bindBrowser();
        this.initialized = true;
    }

    enter(room) {
        if (!room) return false;
        this.active = true;
        loteriaGameUI.renderRoom(room);
        loteriaPlayersUI.setLocalPeerId(room.localPeerId);
        this.refreshPlayers();
        loteriaChatUI.render(gameSession.getChatMessages());
        loteriaChatUI.setEnabled(true);
        loteriaGameUI.renderConnection(navigator.onLine ? "online" : "offline");
        return true;
    }

    refreshPlayers() {
        if (!this.active) return;
        const players = gameSession.getPlayers() || [];
        const room = gameSession.getRoom();
        loteriaPlayersUI.render(players);
        loteriaGameUI.renderPlayerCount(players.length, room?.maxPlayers || 15);
    }

    bindChat() {
        loteriaChatUI.on("chat:send", async ({ text, ...options }) => {
            if (!this.active) return;
            try {
                const sent = await gameSession.sendChat(text, options);
                if (!sent) toast.info("Mensaje pendiente hasta recuperar conexión.");
            } catch (error) {
                toast.error(error?.message || "No se pudo enviar el mensaje.");
            }
        });
    }

    bindSession() {
        gameSession.on("player:joined", () => {
            this.refreshPlayers();
            if (this.active) loteriaGameUI.renderConnection("online");
        });
        gameSession.on("player:left", () => this.refreshPlayers());
        gameSession.on("player:disconnected", () => {
            this.refreshPlayers();
            if (this.active) loteriaGameUI.renderConnection("reconnecting");
        });
        gameSession.on("chat:message", message => {
            if (this.active) loteriaChatUI.append(message);
        });
        gameSession.on("connection:reconnecting", () => {
            if (this.active) loteriaGameUI.renderConnection("reconnecting");
        });
        gameSession.on("connection:failed", () => {
            if (this.active) loteriaGameUI.renderConnection("offline");
        });
        gameSession.on("session:room-closed", () => {
            if (!this.active) return;
            this.reset();
            this.events.emit("room:closed");
        });
    }

    bindBrowser() {
        window.addEventListener("offline", () => { if (this.active) loteriaGameUI.renderConnection("offline"); });
        window.addEventListener("online", () => { if (this.active) loteriaGameUI.renderConnection("reconnecting"); });
    }

    reset() {
        this.active = false;
        loteriaPlayersUI.clear();
        loteriaChatUI.clear();
        loteriaChatUI.setEnabled(false);
        loteriaGameUI.renderConnection("offline");
    }
}

export const loteriaRoomUI = new LoteriaRoomUI();
