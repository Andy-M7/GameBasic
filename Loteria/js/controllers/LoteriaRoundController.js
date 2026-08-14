import { LOTERIA_CONFIG } from "../../../config/app.config.js";
import { modal } from "../../../config/ui/Modal.js";
import { toast } from "../../../config/ui/Toast.js";
import { profileService } from "../../../config/profile/ProfileService.js";
import { storage } from "../../../config/storage/StorageManager.js";
import { marketService } from "../../../config/market/MarketService.js";
import { victoryService } from "../../../config/games/VictoryService.js";
import { gameSession } from "../../../conexion/GameSession.js";
import { LOTERIA_STATUS } from "../config/loteria.config.js";
import { loteriaBoards } from "../core/LoteriaBoards.js";
import { loteriaState } from "../core/LoteriaState.js";
import { loteriaWinnerController } from "./LoteriaWinnerController.js";
import { loteriaGameUI } from "../ui/LoteriaGameUI.js";

export class LoteriaRoundController {
    constructor() {
        this.initialized = false;
        this.active = false;
        this.play = true;
        this.currentRound = null;
        this.lastState = null;
        this.resultRound = null;
        this.claimTimer = null;
        this.completeNotified = new Set();
        this.deckNoticeRound = null;
    }

    init() {
        if (this.initialized) return;
        gameSession.on("state:updated", data => this.receiveState(data?.state));
        loteriaBoards.on("boards:change", data => this.handleBoardChange(data));
        // La retroalimentación de carta no anunciada es local a la tarjeta; evitamos avisos que sacudan o cubran la pantalla.
        loteriaBoards.on("boards:blocked", () => {});
        loteriaBoards.on("boards:active", () => this.refreshBoardUI());
        loteriaGameUI.on("game:claim", () => this.claim());
        document.getElementById("boardLayoutToggle")?.addEventListener("click", () => { loteriaBoards.toggleLayout(); this.refreshBoardUI(); });
        this.initialized = true;
    }

    async prepare({ play = true, waitForState = false } = {}) {
        this.active = true;
        this.play = Boolean(play);
        this.currentRound = null;
        this.resultRound = null;
        this.completeNotified.clear();
        this.deckNoticeRound = null;
        this.clearClaimTimer();
        if (!this.play) { this.showBoard(false); return; }
        if (waitForState && !this.lastState) { this.showBoard(false); return; }
        await this.applyState(this.lastState || loteriaState.getState());
    }

    async receiveState(state) {
        if (!state) return;
        this.lastState = state;
        if (!this.active) return;
        if (!gameSession.isHost()) loteriaState.replaceState(state);
        await this.applyState(state);
    }

    async applyState(state) {
        await loteriaGameUI.renderState(state);
        if (!this.play) { this.showBoard(false); return; }

        if (this.currentRound !== state.round) {
            this.completeNotified.clear();
            this.deckNoticeRound = null;
            if (state.status === LOTERIA_STATUS.WAITING && !state.started) await this.prepareBoards(state);
            else {
                this.currentRound = state.round;
                this.showBoard(false);
                loteriaGameUI.setClaimVisible(false);
                toast.info("La ronda ya comenzó. Podrás jugar en la siguiente.");
            }
        }

        if (this.currentRound === state.round && loteriaBoards.boards.length) {
            loteriaBoards.setAnnounced(state.announcedCardIds || []);
            this.showBoard(true);
            this.refreshBoardUI();
        }

        if (state.deckExhausted && !state.finished && this.deckNoticeRound !== state.round) {
            this.deckNoticeRound = state.round;
            toast.info("Ya salieron las 54 cartas. La ronda sigue abierta hasta que alguien reclame LOTERÍA.");
        }

        if (state.finished && this.resultRound !== state.round) {
            this.resultRound = state.round;
            await this.showResults(state.winners || [], state.round);
        }
    }

    async prepareBoards(state) {
        this.currentRound = state.round;
        this.showBoard(true);
        await marketService.init();
        const room = gameSession.getRoom();
        const count = Math.max(1, Math.min(2, Number(room?.settings?.boardsPerPlayer) || 1));
        const cardFrameClass = marketService.getSelectedCardFrame()?.cssClass || "gb-frame-classic";
        loteriaBoards.configure({ count, markerIndex: marketService.getSelectedCharacterIndex(), cardFrameClass });
        loteriaBoards.generate();
        await loteriaBoards.render();
        loteriaBoards.setAnnounced(state.announcedCardIds || []);
        for (const board of loteriaBoards.boards) loteriaWinnerController.registerLocalBoard(board.getData());
        this.refreshBoardUI();
    }

    handleBoardChange(data) {
        if (!this.active) return;
        this.refreshBoardUI();
        if (data?.complete && data.boardId && !this.completeNotified.has(data.boardId)) {
            this.completeNotified.add(data.boardId);
            this.showCompletionModal(data.boardId);
        }
    }

    async showCompletionModal(boardId) {
        const board = loteriaBoards.getBoard(boardId);
        if (!board?.isComplete()) return;
        const label = boardId === "board-2" ? "Cartilla 2" : "Cartilla 1";
        modal.open({
            id: "loteria-complete",
            title: "Cartilla completa",
            className: "lot-loteria-modal",
            closeOnOverlay: false,
            body: `<div class="lot-loteria-callout"><div class="lot-loteria-gold">¡LOTERÍA!</div><p>${label} está completa. Reclama antes de que finalice la ventana de ganadores.</p></div>`,
            footer: `<button id="lotContinueMarking" class="button button--secondary" type="button">Cerrar</button><button id="lotClaimNow" class="button button--success" type="button">🏆 Reclamar</button>`
        });
        modal.query("#lotContinueMarking")?.addEventListener("click", () => modal.close());
        modal.query("#lotClaimNow")?.addEventListener("click", () => { modal.close(); this.claimBoard(board); });
    }

    refreshBoardUI() {
        const boards = loteriaBoards.boards;
        if (!boards.length) return;
        const active = loteriaBoards.getActiveBoard();
        const complete = loteriaBoards.getCompleteBoards();
        const state = this.lastState || loteriaState.getState();
        const counter = loteriaBoards.layout === "parallel" && boards.length > 1
            ? boards.map((board, index) => `${index + 1}:${board.getMarkedCount()}/16`).join(" · ")
            : `${active?.getMarkedCount() || 0}/16`;
        loteriaGameUI.updateMarkedCount(counter, true);
        loteriaGameUI.setClaimVisible(Boolean(complete.length));
        loteriaGameUI.setClaimEnabled(Boolean(complete.length) && state.started && !state.finished);
    }

    claim() {
        if (!this.active || !this.play) return false;
        const active = loteriaBoards.getActiveBoard();
        const board = active?.isComplete() ? active : loteriaBoards.getCompleteBoards()[0];
        if (!board) { toast.warning("Ninguna cartilla está completa todavía."); return false; }
        return this.claimBoard(board);
    }

    claimBoard(board) {
        if (!board?.isComplete()) return false;
        loteriaGameUI.setClaimEnabled(false);
        const sent = loteriaWinnerController.claimLocal(board.getData());
        if (!sent) { loteriaGameUI.setClaimEnabled(true); return false; }
        toast.info(`Comprobando ${board.boardId === "board-2" ? "cartilla 2" : "cartilla 1"}...`);
        this.clearClaimTimer();
        this.claimTimer = setTimeout(() => {
            const state = this.lastState || loteriaState.getState();
            const profile = gameSession.getProfile();
            const winner = state.winners?.some(item => item.profileId === profile?.id && item.boardId === board.boardId);
            if (!winner && !state.finished) loteriaGameUI.setClaimEnabled(true);
        }, 2200);
        return true;
    }

    async showResults(winners, round) {
        const profile = gameSession.getProfile();
        const myWins = winners.filter(winner => winner.profileId === profile?.id);
        const room = gameSession.getRoom();
        const rewardKey = `loteria:reward:${room?.sessionId || room?.code || "room"}:${round}:${profile?.id || "player"}`;
        const alreadyRewarded = await storage.games.get(rewardKey);

        if (myWins.length) {
            if (!alreadyRewarded) {
                await profileService.addCoins(LOTERIA_CONFIG.winnerRewardCoins);
                await storage.games.set(rewardKey, { rewardedAt: Date.now(), coins: LOTERIA_CONFIG.winnerRewardCoins });
                loteriaGameUI.renderProfile(profileService.getProfile());
            }
            await victoryService.recordWin({
                id: rewardKey,
                gameId: "loteria",
                gameName: "Lotería",
                roomCode: room?.code || "",
                round,
                boardId: myWins[0]?.boardId,
                coins: LOTERIA_CONFIG.winnerRewardCoins,
                wonAt: myWins[0]?.wonAt || Date.now()
            });
        }

        await modal.alert({
            title: myWins.length ? "¡Ganaste!" : "Ronda finalizada",
            icon: myWins.length ? "🏆" : "🎴",
            message: myWins.length
                ? `Ganaste ${LOTERIA_CONFIG.winnerRewardCoins} monedas.${winners.length > 1 ? " Hubo empate." : ""}`
                : `Ganador${winners.length > 1 ? "es" : ""}: ${winners.map(w => w.username || "Jugador").join(", ")}`
        });
    }

    showBoard(visible) { document.getElementById("boardSection")?.classList.toggle("hidden", !visible); }
    clearClaimTimer() { if (this.claimTimer) clearTimeout(this.claimTimer); this.claimTimer = null; }

    reset() {
        this.active = false;
        this.play = true;
        this.currentRound = null;
        this.lastState = null;
        this.resultRound = null;
        this.completeNotified.clear();
        this.deckNoticeRound = null;
        this.clearClaimTimer();
        loteriaBoards.clearMarks();
        loteriaBoards.configure({ count: 1, markerIndex: marketService.getSelectedCharacterIndex(), cardFrameClass: marketService.getSelectedCardFrame()?.cssClass || "gb-frame-classic" });
        for (const id of ["loteriaBoard", "loteriaBoard2"]) { const element = document.getElementById(id); if (element) element.innerHTML = ""; }
        loteriaGameUI.setClaimVisible(false);
        loteriaGameUI.updateMarkedCount(0);
    }
}

export const loteriaRoundController = new LoteriaRoundController();
