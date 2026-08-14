import { deepClone } from "../../../config/core/Utils.js";
import { DRAW_CONFIG, LOTERIA_MODES, LOTERIA_STATUS, createInitialLoteriaState, isValidCardId } from "../config/loteria.config.js";
import { LoteriaDeck } from "./LoteriaDeck.js";

export class LoteriaState {
    constructor() {
        this.deck = new LoteriaDeck();
        this.state = createInitialLoteriaState();
    }

    getState() { return deepClone(this.state); }

    setMode(mode) {
        if (this.state.started || !Object.values(LOTERIA_MODES).includes(mode)) return false;
        this.state.mode = mode; this.touch(); return true;
    }

    setDrawInterval(intervalMs) {
        const value = Number(intervalMs);
        if (!DRAW_CONFIG.intervals.includes(value)) return false;
        this.state.drawIntervalMs = value; this.touch(); return true;
    }

    start() {
        if (this.state.started && !this.state.finished) return false;
        this.deck.reset({ shuffle: this.state.mode === LOTERIA_MODES.SYSTEM });
        Object.assign(this.state, {
            started: true,
            paused: false,
            finished: false,
            deckExhausted: false,
            status: LOTERIA_STATUS.PLAYING,
            currentCardId: null,
            announcedCardIds: [],
            remainingCardIds: this.deck.getRemaining(),
            winners: [],
            winnerWindow: { active: false, endsAt: null }
        });
        this.touch();
        return true;
    }

    pause() {
        if (!this.state.started || this.state.finished) return false;
        this.state.paused = true;
        this.state.status = LOTERIA_STATUS.PAUSED;
        this.touch(); return true;
    }

    resume() {
        if (!this.state.started || this.state.finished || this.state.deckExhausted) return false;
        this.state.paused = false;
        this.state.status = LOTERIA_STATUS.PLAYING;
        this.touch(); return true;
    }

    canDraw() {
        return this.state.started && !this.state.paused && !this.state.finished && !this.state.deckExhausted;
    }

    drawNext() {
        if (this.state.mode !== LOTERIA_MODES.SYSTEM || !this.canDraw()) return null;
        const cardId = this.deck.draw();
        if (!cardId) { this.markDeckExhausted(); return null; }
        this.applyCard(cardId);
        return cardId;
    }

    announcePhysical(cardId) {
        if (this.state.mode !== LOTERIA_MODES.PHYSICAL || !this.canDraw()) return null;
        const value = Number(cardId);
        if (!isValidCardId(value)) return null;
        const card = this.deck.take(value);
        if (!card) return null;
        this.applyCard(card);
        return card;
    }

    applyCard(cardId) {
        const value = Number(cardId);
        if (!isValidCardId(value)) return false;
        this.state.currentCardId = value;
        if (!this.state.announcedCardIds.includes(value)) this.state.announcedCardIds.push(value);
        this.state.remainingCardIds = this.deck.getRemaining();
        if (this.deck.isEmpty()) this.markDeckExhausted(false);
        this.touch();
        return true;
    }

    /* Todas las cartas salieron, pero la ronda sigue abierta para marcar/reclamar. */
    markDeckExhausted(touch = true) {
        this.state.deckExhausted = true;
        this.state.paused = true;
        this.state.status = LOTERIA_STATUS.PAUSED;
        this.state.remainingCardIds = [];
        if (touch) this.touch();
        return true;
    }

    addWinner(winner) {
        if (!winner?.profileId) return false;
        const exists = this.state.winners.some(item => item.profileId === winner.profileId);
        if (exists) return false;
        this.state.winners.push({ ...winner, wonAt: winner.wonAt || Date.now() });
        this.touch(); return true;
    }

    openWinnerWindow(durationMs) {
        const duration = Math.max(0, Number(durationMs) || 0);
        this.state.winnerWindow = { active: true, endsAt: Date.now() + duration };
        this.touch();
    }

    closeWinnerWindow() { this.state.winnerWindow = { active: false, endsAt: null }; this.touch(); }

    finish() {
        if (this.state.finished || !this.state.winners.length) return false;
        this.state.finished = true;
        this.state.paused = true;
        this.state.status = LOTERIA_STATUS.FINISHED;
        this.state.winnerWindow = { active: false, endsAt: null };
        this.touch(); return true;
    }

    reset(mode = this.state.mode) {
        const nextRound = Number(this.state.round || 0) + 1;
        this.state = createInitialLoteriaState(mode);
        this.state.round = nextRound;
        this.deck.reset({ shuffle: mode === LOTERIA_MODES.SYSTEM });
        this.touch(); return this.getState();
    }

    replaceState(state) {
        if (!state || typeof state !== "object") return false;
        this.state = { ...createInitialLoteriaState(state.mode), ...deepClone(state) };
        this.deck.restore({ remaining: this.state.remainingCardIds || [], drawn: this.state.announcedCardIds || [] });
        if (!this.state.remainingCardIds?.length && this.state.announcedCardIds?.length >= 54 && !this.state.finished) this.state.deckExhausted = true;
        this.touch(); return true;
    }

    touch() { this.state.updatedAt = Date.now(); }
}

export const loteriaState = new LoteriaState();
