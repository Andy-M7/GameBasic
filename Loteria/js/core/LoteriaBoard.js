import { EventBus } from "../../../config/core/EventBus.js";
import { MARKET_CONFIG } from "../../../config/app.config.js";
import { BOARD_CONFIG, createRandomBoard, getCardName, isValidCardId } from "../config/loteria.config.js";
import { loteriaSprite } from "./LoteriaSprite.js";

const CHARACTER_SPRITE_URL = new URL("../../../Assets/img/characters.webp", import.meta.url).href;
const FEEDBACK_MS = Object.freeze({ blocked: 310, announced: 520, marked: 340 });

export class LoteriaBoard {
    constructor({ boardId = "board-1" } = {}) {
        this.events = new EventBus();
        this.boardId = boardId;
        this.cards = [];
        this.marked = new Set();
        this.announced = new Set();
        this.container = null;
        this.markerIndex = 0;
        this.frameClass = "gb-frame-classic";
    }

    on(name, callback) { return this.events.on(name, callback); }
    generate() { this.setCards(createRandomBoard()); return this.getCards(); }

    setCards(cards) {
        if (!Array.isArray(cards)) throw new Error("La cartilla debe contener cartas.");
        const unique = [...new Set(cards.map(Number).filter(isValidCardId))];
        if (unique.length !== BOARD_CONFIG.size) throw new Error(`La cartilla debe tener ${BOARD_CONFIG.size} cartas únicas.`);
        this.cards = unique;
        this.marked.clear();
        this.announced.clear();
        this.refresh();
        return this.getCards();
    }

    setMarker(markerIndex = 0) {
        this.markerIndex = Math.max(0, Math.min(MARKET_CONFIG.characters.length - 1, Number(markerIndex) || 0));
        this.refresh();
    }

    setFrameClass(cssClass = "gb-frame-classic") {
        this.frameClass = String(cssClass || "gb-frame-classic");
        if (this.container) this.container.querySelectorAll(".lot-board-card").forEach(card => this.applyFrameClass(card));
    }

    setAnnounced(ids = []) {
        const next = new Set(ids.map(Number).filter(isValidCardId));
        const newlyAnnounced = [...next].filter(id => !this.announced.has(id));
        this.announced = next;
        this.refresh();
        for (const cardId of newlyAnnounced) {
            if (this.cards.includes(cardId)) this.animateCard(cardId, "is-announced-now", FEEDBACK_MS.announced);
        }
    }

    mark(cardId) {
        const value = Number(cardId);
        if (!this.cards.includes(value)) return false;
        if (!this.announced.has(value)) {
            this.animateCard(value, "is-denied", FEEDBACK_MS.blocked);
            this.events.emit("board:blocked", { boardId: this.boardId, cardId: value });
            return false;
        }
        if (this.marked.has(value)) {
            this.animateCard(value, "is-already-marked", 220);
            return true;
        }
        this.marked.add(value);
        this.refreshCard(value);
        this.animateCard(value, "is-marking", FEEDBACK_MS.marked);
        this.emitChange();
        return true;
    }

    clearMarks() {
        if (!this.marked.size) return;
        this.marked.clear();
        this.refresh();
        this.emitChange();
    }

    async render(target) {
        const container = typeof target === "string" ? document.querySelector(target) : target;
        if (!container) throw new Error("No se encontró el contenedor de la cartilla.");
        this.container = container;
        container.dataset.boardId = this.boardId;
        container.innerHTML = "";
        this.cards.forEach((cardId, index) => container.appendChild(this.createCardElement(cardId, index)));
        this.refresh();
        this.animateBoardEntry();
        return container;
    }

    createCardElement(cardId, index = 0) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "lot-board-card";
        button.style.setProperty("--card-order", String(index));
        this.applyFrameClass(button);
        button.dataset.cardId = String(cardId);
        button.setAttribute("aria-label", getCardName(cardId));
        button.setAttribute("aria-pressed", "false");
        button.appendChild(loteriaSprite.createCanvas(cardId, "lot-board-card__image"));

        const reflection = document.createElement("span");
        reflection.className = "lot-card-reflection";
        reflection.setAttribute("aria-hidden", "true");
        button.appendChild(reflection);

        const marker = document.createElement("span");
        marker.className = "lot-card-marker";
        marker.setAttribute("aria-hidden", "true");
        button.appendChild(marker);

        button.addEventListener("click", event => {
            event.preventDefault();
            this.mark(cardId);
        });
        return button;
    }

    applyFrameClass(element) {
        [...element.classList].filter(name => name.startsWith("gb-frame-")).forEach(name => element.classList.remove(name));
        element.classList.add(this.frameClass);
    }

    refresh() {
        if (this.container) for (const cardId of this.cards) this.refreshCard(cardId);
    }

    refreshCard(cardId) {
        if (!this.container) return;
        const element = this.container.querySelector(`[data-card-id="${Number(cardId)}"]`);
        if (!element) return;
        const announced = this.announced.has(Number(cardId));
        const marked = this.marked.has(Number(cardId));
        element.classList.toggle("is-available", announced);
        element.classList.toggle("is-marked", marked);
        element.setAttribute("aria-pressed", marked ? "true" : "false");
        element.setAttribute("aria-label", `${getCardName(cardId)}${announced ? ", anunciada" : ", aún no anunciada"}${marked ? ", marcada" : ""}`);
        const marker = element.querySelector(".lot-card-marker");
        if (marker) {
            marker.classList.toggle("is-visible", marked);
            this.applyMarkerSprite(marker);
        }
    }

    applyMarkerSprite(marker) {
        const config = MARKET_CONFIG.characterSprite;
        const index = Math.max(0, Math.min(Number(config.total || 1) - 1, this.markerIndex));
        const col = index % config.columns;
        const row = Math.floor(index / config.columns);
        const x = config.columns > 1 ? (col / (config.columns - 1)) * 100 : 0;
        const y = config.rows > 1 ? (row / (config.rows - 1)) * 100 : 0;
        marker.style.backgroundImage = `url("${CHARACTER_SPRITE_URL}")`;
        marker.style.backgroundSize = `${config.columns * 100}% ${config.rows * 100}%`;
        marker.style.backgroundPosition = `${x}% ${y}%`;
    }

    animateCard(cardId, className, duration) {
        const element = this.container?.querySelector(`[data-card-id="${Number(cardId)}"]`);
        if (!element) return;
        element.classList.remove(className);
        void element.offsetWidth;
        element.classList.add(className);
        window.setTimeout(() => element.classList.remove(className), duration);
    }

    animateBoardEntry() {
        if (!this.container) return;
        this.container.classList.remove("is-board-entering");
        void this.container.offsetWidth;
        this.container.classList.add("is-board-entering");
        window.setTimeout(() => this.container?.classList.remove("is-board-entering"), 280);
    }

    emitChange() {
        const data = this.getData();
        data.markedCount = this.getMarkedCount();
        data.complete = this.isComplete();
        this.events.emit("board:change", data);
        if (data.complete) this.events.emit("board:complete", data);
    }

    getCards() { return [...this.cards]; }
    getMarked() { return [...this.marked]; }
    getMarkedCount() { return this.marked.size; }
    isComplete() { return this.cards.length === BOARD_CONFIG.size && this.marked.size === BOARD_CONFIG.size; }
    getData() { return { boardId: this.boardId, cards: this.getCards(), marked: this.getMarked(), markerIndex: this.markerIndex, frameClass: this.frameClass }; }

    restore({ cards = [], marked = [], markerIndex = 0, frameClass = "gb-frame-classic" } = {}) {
        this.setCards(cards);
        this.markerIndex = Number(markerIndex) || 0;
        this.frameClass = frameClass;
        for (const cardId of marked.map(Number)) if (this.cards.includes(cardId)) this.marked.add(cardId);
        this.refresh();
        return this.getData();
    }
}

export const loteriaBoard = new LoteriaBoard();
