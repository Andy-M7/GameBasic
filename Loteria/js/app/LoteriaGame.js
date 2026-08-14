import { appState } from "../../../config/core/AppState.js";
import { modal } from "../../../config/ui/Modal.js";
import { fullscreenUI } from "../../../config/ui/FullscreenUI.js";
import { toast } from "../../../config/ui/Toast.js";
import { gameSession } from "../../../conexion/GameSession.js";
import { floatingChatUI } from "../../../config/chat/FloatingChatUI.js";
import { marketService } from "../../../config/market/MarketService.js";
import { createInitialLoteriaState } from "../config/loteria.config.js";
import { loteriaSprite } from "../core/LoteriaSprite.js";
import { loteriaState } from "../core/LoteriaState.js";
import { loteriaLobbyUI } from "../ui/LoteriaLobbyUI.js";
import { loteriaGameUI } from "../ui/LoteriaGameUI.js";
import { loteriaRoomUI } from "../ui/LoteriaRoomUI.js";
import { loteriaMobileUI } from "../ui/LoteriaMobileUI.js";
import { loteriaRoundController } from "../controllers/LoteriaRoundController.js";
import { loteriaHostController } from "../controllers/LoteriaHostController.js";
import { loteriaWinnerController } from "../controllers/LoteriaWinnerController.js";

export class LoteriaGame {
    constructor() {
        this.initialized = false;
        this.themeMedia = null;
        this.leaving = false;
    }

    get loading() { return document.getElementById("lotLoading"); }
    get loadingText() { return document.getElementById("lotLoadingText"); }
    get loadingBar() { return document.getElementById("lotLoadingBar"); }
    get content() { return document.getElementById("lotContent"); }

    async init() {
        if (this.initialized) return;
        try {
            this.setLoading(8, "Preparando GamesBasic...");
            await gameSession.init({ gameId: "loteria", initialState: createInitialLoteriaState() });
            this.setLoading(24, "Cargando jugador...");
            this.applyAppearance(appState.getSettings());

            this.setLoading(38, "Preparando interfaz...");
            loteriaGameUI.init();
            loteriaLobbyUI.init();
            loteriaRoomUI.init();
            loteriaMobileUI.init();
            fullscreenUI.bind("#lotFullscreenButton");
            await floatingChatUI.init({ messagesId: "chatMessages", formId: "chatForm" });

            loteriaWinnerController.init();
            loteriaHostController.init();
            loteriaRoundController.init();
            this.bindEvents();
            loteriaGameUI.renderProfile(gameSession.getProfile());

            this.setLoading(76, "Preparando mesa...");
            loteriaLobbyUI.show();
            this.initialized = true;
            this.completeLoading();

            /* Recursos pesados después de mostrar la interfaz. */
            setTimeout(() => marketService.init().catch(console.warn), 80);
            setTimeout(() => loteriaSprite.preload().catch(error => console.warn("Sprite Lotería:", error)), 120);
        } catch (error) {
            console.error("Error iniciando Lotería:", error);
            this.showFatalError(error);
        }
    }

    bindEvents() {
        loteriaLobbyUI.on("lobby:create", data => this.createRoom(data));
        loteriaLobbyUI.on("lobby:join", data => this.joinRoom(data.code));
        loteriaGameUI.on("game:leave", () => this.confirmLeave());
        loteriaRoomUI.on("room:closed", () => this.roomClosed());
        window.addEventListener("pagehide", () => { try { gameSession.leave(); } catch {} });
    }

    async createRoom({ mode, hostWillPlay, boardsPerPlayer = 1 }) {
        loteriaLobbyUI.setBusy(true);
        loteriaLobbyUI.showMessage("Creando sala...");
        try {
            loteriaState.replaceState(createInitialLoteriaState(mode));
            const room = await gameSession.createRoom({ roomSettings: { boardsPerPlayer: Math.max(1, Math.min(2, Number(boardsPerPlayer) || 1)) } });
            gameSession.setState(loteriaState.getState());
            loteriaRoomUI.enter(room);
            await loteriaRoundController.prepare({ play: hostWillPlay, waitForState: false });
            loteriaLobbyUI.hide();
            loteriaLobbyUI.setBusy(false);
            loteriaGameUI.renderConnection("online");
            toast.success(`Sala ${room.code} creada.`);
        } catch (error) {
            console.error("Error creando sala:", error);
            this.cleanupFailedRoom();
            loteriaLobbyUI.setBusy(false);
            loteriaLobbyUI.showMessage(error?.message || "No se pudo crear la sala.", "error");
        }
    }

    async joinRoom(code) {
        loteriaLobbyUI.setBusy(true);
        loteriaLobbyUI.showMessage("Entrando a la sala...");
        try {
            const room = await gameSession.joinRoom(code);
            loteriaRoomUI.enter(room);
            await loteriaRoundController.prepare({ play: true, waitForState: true });
            loteriaLobbyUI.hide();
            loteriaLobbyUI.setBusy(false);
            loteriaGameUI.renderConnection("online");
            toast.success(`Entraste a ${room.code}.`);
        } catch (error) {
            console.error("Error entrando a sala:", error);
            this.cleanupFailedRoom();
            loteriaLobbyUI.setBusy(false);
            loteriaLobbyUI.showMessage(error?.message || "No se pudo entrar a la sala.", "error");
        }
    }

    async confirmLeave() {
        const confirmed = await modal.confirm({
            title: "Salir de la sala",
            icon: "↪",
            message: "Al salir se elimina tu historial temporal de esta partida.",
            confirmText: "Salir",
            danger: true
        });
        if (confirmed) this.leaveRoom();
    }

    leaveRoom() {
        if (this.leaving) return;
        this.leaving = true;
        try { gameSession.leave(); } catch {}
        this.resetGameModules();
        loteriaLobbyUI.show();
        toast.info("Saliste de la sala.");
        setTimeout(() => { this.leaving = false; }, 200);
    }

    roomClosed() {
        this.resetGameModules();
        loteriaLobbyUI.show();
        modal.alert({ title: "Sala cerrada", icon: "🔌", type: "warning", message: "El anfitrión cerró la sala." });
    }

    cleanupFailedRoom() {
        try { gameSession.leave(); } catch {}
        this.resetGameModules();
    }

    resetGameModules() {
        loteriaHostController.reset();
        loteriaWinnerController.reset();
        loteriaRoundController.reset();
        loteriaRoomUI.reset();
        loteriaState.replaceState(createInitialLoteriaState());
        loteriaGameUI.renderConnection("offline");
        document.getElementById("hostControls")?.classList.remove("is-open");
        document.getElementById("lotPlayersPanel")?.classList.remove("is-open");
    }

    applyAppearance(settings = {}) {
        const root = document.documentElement;
        const theme = settings.theme || "dark";
        const layout = ["compact", "classic", "comfortable"].includes(settings.uiLayout) ? settings.uiLayout : "classic";
        root.dataset.uiLayout = layout;
        if (["dark", "neon", "light"].includes(theme)) { root.dataset.theme = theme; return; }
        this.themeMedia = window.matchMedia("(prefers-color-scheme: light)");
        const applySystem = () => { root.dataset.theme = this.themeMedia.matches ? "light" : "dark"; };
        applySystem();
        this.themeMedia.addEventListener?.("change", applySystem);
    }

    setLoading(progress, text) {
        if (this.loadingText) this.loadingText.textContent = text;
        if (this.loadingBar) this.loadingBar.style.width = `${Math.max(0, Math.min(100, Number(progress) || 0))}%`;
    }

    completeLoading() {
        this.setLoading(100, "Listo");
        setTimeout(() => {
            this.loading?.classList.add("hidden");
            this.content?.classList.remove("hidden");
        }, 140);
    }

    async showFatalError(error) {
        this.setLoading(100, "No se pudo iniciar Lotería.");
        this.loading?.classList.add("hidden");
        this.content?.classList.remove("hidden");
        await modal.alert({
            title: "No se pudo iniciar",
            icon: "⚠️",
            type: "error",
            message: error?.message || "Ocurrió un error al preparar la Lotería."
        });
        location.href = "../index.html";
    }
}

export const loteriaGame = new LoteriaGame();
loteriaGame.init();
