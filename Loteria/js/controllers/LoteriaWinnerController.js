import { EventBus } from "../../../config/core/EventBus.js";
import { gameSession } from "../../../conexion/GameSession.js";
import { WIN_CONFIG } from "../config/loteria.config.js";
import { loteriaState } from "../core/LoteriaState.js";

const ACTION_REGISTER = "loteria:register-board";
const ACTION_CLAIM = "loteria:claim";

export class LoteriaWinnerController {
    constructor() {
        this.events = new EventBus();
        this.boards = new Map();
        this.round = null;
        this.finishTimer = null;
        this.initialized = false;
    }

    on(name, callback) { return this.events.on(name, callback); }

    init() {
        if (this.initialized) return;
        gameSession.on("game:action", data => this.handleAction(data));
        gameSession.on("session:left", () => this.reset());
        gameSession.on("session:room-closed", () => this.reset());
        this.initialized = true;
    }

    registerLocalBoard(boardData) {
        if (!this.validateBoard(boardData?.cards) || !boardData?.boardId) return false;
        return gameSession.sendAction(ACTION_REGISTER, { boardId: boardData.boardId, cards: [...boardData.cards] });
    }

    claimLocal(boardData) {
        if (!this.validateBoard(boardData?.cards) || !Array.isArray(boardData?.marked) || !boardData?.boardId) return false;
        return gameSession.sendAction(ACTION_CLAIM, { boardId: boardData.boardId, cards: [...boardData.cards], marked: [...boardData.marked] });
    }

    handleAction(data) {
        if (!gameSession.isHost()) return;
        const action = data?.action ?? data?.type;
        const payload = data?.payload ?? data?.data ?? {};
        const peerId = data?.peerId ?? data?.senderId ?? null;
        if (action === ACTION_REGISTER) this.handleRegister(peerId, payload);
        else if (action === ACTION_CLAIM) this.handleClaim(peerId, payload);
    }

    getPlayer(peerId) {
        return (gameSession.getPlayers() || []).find(player => player.peerId === peerId || player.connectionId === peerId || player.id === peerId) || null;
    }

    resolveProfile(peerId) {
        return this.getPlayer(peerId) || gameSession.getProfile();
    }

    key(profileId, boardId) { return `${profileId}:${boardId}`; }

    handleRegister(peerId, payload) {
        const state = loteriaState.getState();
        if (state.started || state.finished || !payload?.boardId || !this.validateBoard(payload?.cards)) return false;
        this.ensureRound(state.round);
        const profile = this.resolveProfile(peerId);
        const profileId = profile?.profileId || profile?.id;
        if (!profileId) return false;
        const key = this.key(profileId, payload.boardId);
        this.boards.set(key, { profileId, peerId, boardId: payload.boardId, round: state.round, cards: payload.cards.map(Number) });
        this.events.emit("winner:board-registered", { profileId, peerId, boardId: payload.boardId });
        return true;
    }

    handleClaim(peerId, payload) {
        const state = loteriaState.getState();
        if (!state.started || state.finished || !payload?.boardId) return false;
        this.ensureRound(state.round);
        const profile = this.resolveProfile(peerId);
        const profileId = profile?.profileId || profile?.id;
        if (!profileId) return false;
        const registered = this.boards.get(this.key(profileId, payload.boardId));
        if (!registered || !this.validateClaim(registered, payload, state)) {
            this.events.emit("winner:rejected", { profileId, peerId, boardId: payload.boardId });
            return false;
        }
        const alreadyWonWithBoard = state.winners.some(winner => winner.profileId === profileId && winner.boardId === payload.boardId);
        if (alreadyWonWithBoard) return false;
        const added = loteriaState.addWinner({
            profileId,
            username: profile.username || "Jugador",
            peerId,
            boardId: payload.boardId,
            wonAt: Date.now()
        });
        if (!added) {
            /* LoteriaState antiguo evita doble ganador por perfil. Permitimos la segunda cartilla solo como reclamación, no doble premio. */
            const existsProfile = loteriaState.getState().winners.some(winner => winner.profileId === profileId);
            if (existsProfile) return false;
            return false;
        }
        loteriaState.openWinnerWindow(WIN_CONFIG.tieWindowMs);
        this.publish();
        this.scheduleFinish();
        this.events.emit("winner:accepted", { profileId, peerId, boardId: payload.boardId });
        return true;
    }

    validateClaim(registered, payload, state) {
        if (!this.validateBoard(payload?.cards) || registered.boardId !== payload.boardId || !this.sameBoard(registered.cards, payload.cards)) return false;
        if (!Array.isArray(payload?.marked)) return false;
        const marked = [...new Set(payload.marked.map(Number))];
        if (marked.length !== WIN_CONFIG.markedCardsRequired) return false;
        const markedSet = new Set(marked);
        if (!registered.cards.every(cardId => markedSet.has(cardId))) return false;
        const announced = new Set(state.announcedCardIds || []);
        return registered.cards.every(cardId => announced.has(cardId));
    }

    scheduleFinish() {
        this.clearFinishTimer();
        this.finishTimer = setTimeout(() => this.finishRound(), WIN_CONFIG.tieWindowMs);
    }

    finishRound() {
        if (!gameSession.isHost()) return;
        const state = loteriaState.getState();
        if (state.finished || !state.winners.length) return;
        loteriaState.finish();
        this.publish();
        this.clearFinishTimer();
        this.events.emit("winner:round-finished", loteriaState.getState());
    }

    validateBoard(cards) {
        if (!Array.isArray(cards) || cards.length !== WIN_CONFIG.markedCardsRequired) return false;
        const normalized = cards.map(Number);
        if (new Set(normalized).size !== WIN_CONFIG.markedCardsRequired) return false;
        return normalized.every(cardId => Number.isInteger(cardId) && cardId >= 1 && cardId <= 54);
    }

    sameBoard(a, b) { return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((cardId, index) => Number(cardId) === Number(b[index])); }

    ensureRound(round) {
        if (this.round === round) return;
        this.round = round;
        this.boards.clear();
        this.clearFinishTimer();
    }

    publish() {
        if (!gameSession.active || !gameSession.isHost()) return false;
        gameSession.setState(loteriaState.getState());
        return true;
    }

    clearFinishTimer() { if (this.finishTimer) clearTimeout(this.finishTimer); this.finishTimer = null; }
    reset() { this.boards.clear(); this.round = null; this.clearFinishTimer(); }
}

export const loteriaWinnerController = new LoteriaWinnerController();
