import { getAllGames, getGameById, GAME_STATUS } from "./games.data.js";
import { BaseGameCard } from "./BaseGameCard.js";
import { appState } from "../core/AppState.js";
import { eventBus } from "../core/EventBus.js";
import { storage } from "../storage/StorageManager.js";
import { profileService } from "../profile/ProfileService.js";
import { modal } from "../ui/Modal.js";
import { SESSION_CONFIG } from "../../conexion/connection.config.js";

export class GamesUI {
    get grid() { return document.getElementById("gamesGrid"); }
    get counter() { return document.getElementById("gamesCounter"); }

    init() {
        if (!this.grid) return console.warn("No existe #gamesGrid.");
        this.render();
    }

    render() {
        const games = getAllGames();
        this.updateCounter(games);
        if (!games.length) return this.renderEmpty();
        this.grid.innerHTML = games.map(game => new BaseGameCard(game).render()).join("");
        this.bindLinks();
    }

    updateCounter(games) {
        if (!this.counter) return;
        const available = games.filter(game => game.status === GAME_STATUS.AVAILABLE).length;
        this.counter.textContent = available === 1 ? "1 juego" : `${available} juegos`;
    }

    renderEmpty() {
        this.grid.innerHTML = `<div class="games-empty"><div class="games-empty__icon">🎮</div><h3 class="games-empty__title">No hay juegos disponibles</h3><p class="games-empty__description">Los juegos aparecerán aquí.</p></div>`;
    }

    bindLinks() {
        this.grid.querySelectorAll("[data-game-link]").forEach(link => {
            link.addEventListener("click", event => this.handleGameClick(event, link.dataset.gameLink));
        });
    }

    async handleGameClick(event, gameId) {
        const game = getGameById(gameId);
        if (!game) {
            event.preventDefault();
            return modal.alert({ title: "Juego no encontrado", icon: "⚠️", type: "error", message: "No se encontró este juego." });
        }
        if (game.status !== GAME_STATUS.AVAILABLE) {
            event.preventDefault();
            return modal.alert({ title: "Próximamente", icon: "🕹️", message: "Este juego todavía no está disponible." });
        }
        const profile = profileService.getProfile();
        if (!profile) {
            event.preventDefault();
            return modal.alert({ title: "Falta tu jugador", icon: "👤", type: "warning", message: "Primero crea o recupera tu jugador." });
        }
        this.createHandoff(game, profile);
        appState.set("currentGame", game.id);
        eventBus.emit("game:opening", { gameId: game.id, profileId: profile.id, route: game.route });
    }

    createHandoff(game, profile) {
        const now = Date.now();
        const handoff = {
            version: SESSION_CONFIG.handoffVersion,
            gameId: game.id,
            profileId: profile.id,
            installationId: storage.getInstallationId(),
            createdAt: now,
            expiresAt: now + SESSION_CONFIG.handoffLifetimeMs
        };
        sessionStorage.setItem(SESSION_CONFIG.handoffKey, JSON.stringify(handoff));
        return handoff;
    }

    static getHandoff(expectedGameId = null) {
        try {
            const raw = sessionStorage.getItem(SESSION_CONFIG.handoffKey);
            if (!raw) return null;
            const handoff = JSON.parse(raw);
            if (!handoff || handoff.version !== SESSION_CONFIG.handoffVersion || !handoff.gameId || !handoff.profileId || Number(handoff.expiresAt) < Date.now()) {
                this.clearHandoff();
                return null;
            }
            return expectedGameId && handoff.gameId !== expectedGameId ? null : handoff;
        } catch {
            this.clearHandoff();
            return null;
        }
    }

    static clearHandoff() { sessionStorage.removeItem(SESSION_CONFIG.handoffKey); }
    refresh() { this.render(); }
}

export const gamesUI = new GamesUI();
