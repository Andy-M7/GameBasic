import { EventBus } from "../../../config/core/EventBus.js";
import { modal } from "../../../config/ui/Modal.js";
import { toast } from "../../../config/ui/Toast.js";
import { victoryUI } from "../../../config/games/VictoryUI.js";
import { LOTERIA_MODES, DRAW_CONFIG, getCardName } from "../config/loteria.config.js";
import { loteriaSprite } from "../core/LoteriaSprite.js";

export class LoteriaGameUI {
    constructor() {
        this.events = new EventBus();
        this.initialized = false;
        this.isHost = false;
        this.currentState = null;
        this.lastCurrentCardId = null;
    }

    on(eventName, callback) { return this.events.on(eventName, callback); }

    init() {
        if (this.initialized) return;
        this.populateSpeeds();
        this.bindButton("startGameButton", "host:start");
        this.bindButton("pauseGameButton", "host:toggle-pause");
        this.bindButton("nextCardButton", "host:next");
        this.bindButton("openPhysicalDeck", "host:open-physical");
        this.bindButton("loteriaButton", "game:claim");
        this.bindButton("leaveRoomButton", "game:leave");
        document.getElementById("lotHistoryButton")?.addEventListener("click", () => this.openCardHistory());
        victoryUI.bind("#lotVictoriesButton");
        document.getElementById("roomCodeButton")?.addEventListener("click", () => this.copyRoomCode());
        document.getElementById("drawSpeedSelect")?.addEventListener("change", event => {
            this.events.emit("host:speed", { intervalMs: Number(event.target.value) });
        });
        this.initialized = true;
    }

    bindButton(id, eventName) {
        document.getElementById(id)?.addEventListener("click", () => this.events.emit(eventName));
    }

    renderProfile(profile) {
        const element = document.getElementById("lotProfile");
        if (!element) return;
        element.innerHTML = profile
            ? `<strong>${this.escape(profile.username)}</strong><span>🪙 ${Number(profile.coins || 0)}</span>`
            : `<strong>Jugador</strong>`;
    }

    renderRoom(room) {
        if (!room) return;
        const roomButton = document.getElementById("roomCodeButton");
        if (roomButton) {
            roomButton.dataset.code = room.code || "";
            roomButton.textContent = room.code || "------";
        }
        this.setHost(Boolean(room.isHost));
        this.renderPlayerCount(room.playerCount || 1, room.maxPlayers || 15);
    }

    renderPlayerCount(current, maximum) {
        const element = document.getElementById("playerCounter");
        if (!element) return;
        element.textContent = String(Number(current || 0));
        element.dataset.maximum = String(Number(maximum || 15));
        element.title = `${Number(current || 0)}/${Number(maximum || 15)} jugadores`;
    }

    renderConnection(status = "offline") {
        const element = document.getElementById("connectionStatus");
        if (!element) return;
        const labels = { online: "Conectado", reconnecting: "Reconectando", offline: "Sin conexión" };
        const safe = labels[status] ? status : "offline";
        element.dataset.status = safe;
        element.title = labels[safe];
        element.setAttribute("aria-label", labels[safe]);
    }

    setHost(isHost) {
        this.isHost = Boolean(isHost);
        document.getElementById("hostControls")?.classList.toggle("hidden", !this.isHost);
        document.getElementById("lotHostToggle")?.classList.toggle("hidden", !this.isHost);
        this.renderHostControls(this.currentState);
    }

    renderHostControls(state) {
        if (!this.isHost || !state) return;
        const physical = state.mode === LOTERIA_MODES.PHYSICAL;
        document.getElementById("systemControls")?.classList.remove("hidden");
        document.getElementById("physicalControls")?.classList.toggle("hidden", !physical);

        const start = document.getElementById("startGameButton");
        const pause = document.getElementById("pauseGameButton");
        const next = document.getElementById("nextCardButton");
        const speed = document.getElementById("drawSpeedSelect");
        const physicalButton = document.getElementById("openPhysicalDeck");

        next?.classList.toggle("hidden", physical);
        speed?.classList.toggle("hidden", physical);
        speed?.closest("label")?.classList.toggle("hidden", physical);
        if (start) start.disabled = Boolean(state.started && !state.finished);
        if (pause) {
            pause.disabled = !state.started || state.finished || state.deckExhausted;
            pause.dataset.state = state.paused ? "paused" : "playing";
            pause.title = state.paused ? "Continuar" : "Pausar";
        }
        if (next) next.disabled = !state.started || state.paused || state.finished || state.deckExhausted;
        if (physicalButton) physicalButton.disabled = !state.started || state.paused || state.finished || state.deckExhausted;
    }

    populateSpeeds() {
        const select = document.getElementById("drawSpeedSelect");
        if (!select || select.options.length) return;
        for (const interval of DRAW_CONFIG.intervals) {
            const option = document.createElement("option");
            option.value = String(interval);
            option.textContent = `${interval / 1000}s`;
            option.selected = interval === DRAW_CONFIG.defaultIntervalMs;
            select.appendChild(option);
        }
    }

    async renderState(state) {
        if (!state) return;
        this.currentState = state;
        this.renderHostControls(state);
        const speed = document.getElementById("drawSpeedSelect");
        if (speed && state.drawIntervalMs) speed.value = String(state.drawIntervalMs);
        await this.renderCurrentCard(state.currentCardId);
    }

    async renderCurrentCard(cardId) {
        const container = document.getElementById("currentCard");
        const name = document.getElementById("currentCardName");
        if (!container) return;
        const changed = Number(cardId || 0) !== Number(this.lastCurrentCardId || 0);
        container.innerHTML = "";
        if (!cardId) {
            this.lastCurrentCardId = null;
            container.innerHTML = `<span class="lot-current__empty">🎴</span>`;
            if (name) name.textContent = "Esperando carta";
            return;
        }
        const canvas = loteriaSprite.createCanvas(cardId, "lot-current-card__image");
        if (changed) canvas.classList.add("is-changing");
        container.appendChild(canvas);
        this.lastCurrentCardId = Number(cardId);
        if (name) name.textContent = getCardName(cardId);
    }

    updateMarkedCount(count, raw = false) {
        const element = document.getElementById("markedCounter");
        if (!element) return;
        element.textContent = raw ? String(count || "0/16") : `${Number(count || 0)}/16`;
    }

    setClaimVisible(visible) { document.getElementById("loteriaButton")?.classList.toggle("hidden", !visible); }
    setClaimEnabled(enabled) { const button = document.getElementById("loteriaButton"); if (button) button.disabled = !enabled; }

    openPhysicalPicker(remainingCards = []) {
        const cards = Array.isArray(remainingCards) ? remainingCards : [];
        if (!cards.length) { toast.info("No quedan cartas disponibles."); return; }
        modal.open({
            id: "physical-card-picker",
            icon: "🃏",
            title: "Seleccionar carta",
            className: "lot-physical-modal",
            body: `<div id="physicalCardGrid" class="lot-physical-grid"></div>`,
            footer: `<button id="closePhysicalPicker" class="button button--secondary" type="button">Cerrar</button>`
        });
        const grid = modal.query("#physicalCardGrid");
        for (const cardId of cards) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "lot-board-card";
            button.title = getCardName(cardId);
            button.appendChild(loteriaSprite.createCanvas(cardId, "lot-board-card__image"));
            button.addEventListener("click", () => {
                modal.close();
                this.events.emit("host:physical-card", { cardId: Number(cardId) });
            });
            grid?.appendChild(button);
        }
        modal.query("#closePhysicalPicker")?.addEventListener("click", () => modal.close());
    }

    openCardHistory() {
        const ids = Array.isArray(this.currentState?.announcedCardIds) ? this.currentState.announcedCardIds : [];
        modal.open({
            id: "announced-cards-modal",
            title: `Cartas salidas (${ids.length}/54)`,
            className: "lot-history-modal",
            body: ids.length
                ? `<div class="lot-history-list">${ids.slice().reverse().map(cardId => `<div class="lot-history-row"><strong>${Number(cardId)}</strong><span>${this.escape(getCardName(cardId))}</span></div>`).join("")}</div>`
                : `<p class="modal__text">Todavía no ha salido ninguna carta.</p>`
        });
    }

    async copyRoomCode() {
        const button = document.getElementById("roomCodeButton");
        const code = button?.dataset.code || button?.textContent?.trim();
        if (!code) return;
        try {
            await navigator.clipboard.writeText(code);
            toast.success("Código copiado.");
        } catch {
            await modal.alert({ title: "Código de sala", icon: "🔗", message: code });
        }
    }

    escape(value) {
        return String(value ?? "").replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
    }
}

export const loteriaGameUI = new LoteriaGameUI();
