import { EventBus } from "../../../config/core/EventBus.js";
import { LoteriaBoard } from "./LoteriaBoard.js";

export class LoteriaBoards {
    constructor() {
        this.events = new EventBus();
        this.boards = [];
        this.count = 1;
        this.activeIndex = 0;
        this.layout = "stacked";
        this.markerIndex = 0;
        this.cardFrameClass = "gb-frame-classic";
    }

    on(name, callback) { return this.events.on(name, callback); }

    configure({ count = 1, markerIndex = 0, cardFrameClass = "gb-frame-classic" } = {}) {
        this.count = Math.max(1, Math.min(2, Number(count) || 1));
        this.markerIndex = Number(markerIndex) || 0;
        this.cardFrameClass = String(cardFrameClass || "gb-frame-classic");
        this.boards = Array.from({ length: this.count }, (_, index) => {
            const board = new LoteriaBoard({ boardId: `board-${index + 1}` });
            board.setMarker(this.markerIndex);
            board.setFrameClass(this.cardFrameClass);
            board.on("board:change", data => this.events.emit("boards:change", data));
            board.on("board:blocked", data => this.events.emit("boards:blocked", data));
            return board;
        });
        this.activeIndex = 0;
        const savedLayout = localStorage.getItem("gamesbasic_loteria_board_layout");
        this.layout = this.count > 1 && savedLayout === "parallel" ? "parallel" : this.count > 1 ? "stacked" : "single";
        this.renderTabs();
        this.applyVisibility();
        return this.boards;
    }

    generate() { for (const board of this.boards) board.generate(); }

    async render() {
        const targets = ["#loteriaBoard", "#loteriaBoard2"];
        for (let i = 0; i < this.boards.length; i++) await this.boards[i].render(targets[i]);
        const second = document.querySelector(targets[1]);
        if (this.count < 2 && second) second.innerHTML = "";
        this.applyVisibility();
    }

    setAnnounced(ids) { for (const board of this.boards) board.setAnnounced(ids); }
    setMarker(index) { this.markerIndex = Number(index) || 0; for (const board of this.boards) board.setMarker(this.markerIndex); }
    setFrameClass(cssClass) { this.cardFrameClass = cssClass || "gb-frame-classic"; for (const board of this.boards) board.setFrameClass(this.cardFrameClass); }
    clearMarks() { for (const board of this.boards) board.clearMarks(); }
    getBoard(boardId) { return this.boards.find(board => board.boardId === boardId) || null; }
    getActiveBoard() { return this.boards[this.activeIndex] || this.boards[0] || null; }
    getData() { return this.boards.map(board => board.getData()); }
    getCompleteBoards() { return this.boards.filter(board => board.isComplete()); }

    setActive(index) {
        this.activeIndex = Math.max(0, Math.min(this.boards.length - 1, Number(index) || 0));
        this.applyVisibility();
        this.events.emit("boards:active", { index: this.activeIndex, board: this.getActiveBoard() });
    }

    toggleLayout() {
        if (this.count < 2) return "single";
        this.layout = this.layout === "parallel" ? "stacked" : "parallel";
        localStorage.setItem("gamesbasic_loteria_board_layout", this.layout);
        this.applyVisibility();
        return this.layout;
    }

    renderTabs() {
        const tools = document.getElementById("boardViewTools");
        const tabs = document.getElementById("boardTabs");
        tools?.classList.toggle("hidden", this.count < 2);
        if (!tabs) return;
        tabs.innerHTML = this.boards.map((board, index) => `<button class="lot-board-tab ${index === this.activeIndex ? "is-active" : ""}" type="button" data-board-index="${index}" aria-label="Cartilla ${index + 1}">${index + 1}</button>`).join("");
        tabs.querySelectorAll("[data-board-index]").forEach(button => button.addEventListener("click", () => this.setActive(Number(button.dataset.boardIndex))));
    }

    applyVisibility() {
        const wrapper = document.getElementById("loteriaBoards");
        if (wrapper) wrapper.dataset.layout = this.layout;
        for (let i = 0; i < 2; i++) {
            const element = document.getElementById(i === 0 ? "loteriaBoard" : "loteriaBoard2");
            if (!element) continue;
            const hidden = i >= this.count || (this.count > 1 && this.layout !== "parallel" && i !== this.activeIndex);
            const wasHidden = element.classList.contains("hidden");
            element.classList.toggle("hidden", hidden);
            element.classList.toggle("is-active-board", i === this.activeIndex);
            if (!hidden && wasHidden) {
                element.classList.remove("is-board-entering");
                void element.offsetWidth;
                element.classList.add("is-board-entering");
                window.setTimeout(() => element.classList.remove("is-board-entering"), 280);
            }
        }
        document.querySelectorAll(".lot-board-tab").forEach((button, index) => button.classList.toggle("is-active", index === this.activeIndex));
        const toggle = document.getElementById("boardLayoutToggle");
        if (toggle) {
            toggle.textContent = this.layout === "parallel" ? "▣" : "▦";
            toggle.title = this.layout === "parallel" ? "Superponer cartillas" : "Ver ambas cartillas";
        }
    }
}

export const loteriaBoards = new LoteriaBoards();
