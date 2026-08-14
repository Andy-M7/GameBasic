/* =========================================================
   GAMESBASIC
   Loteria/js/controllers/LoteriaHostController.js

   Controles exclusivos del anfitrión.
   ========================================================= */

   import {
    EventBus
} from "../../../config/core/EventBus.js";

import {
    gameSession
} from "../../../conexion/GameSession.js";

import {
    LOTERIA_MODES
} from "../config/loteria.config.js";

import {
    loteriaState
} from "../core/LoteriaState.js";

/*
 * TEMPORAL DURANTE LA MIGRACIÓN:
 *
 * LoteriaGameUI todavía está en:
 * Loteria/js/LoteriaGameUI.js
 *
 * Cuando movamos las UI a js/ui/
 * cambiaremos esta única ruta.
 */
import {
    loteriaGameUI
} from "../ui/LoteriaGameUI.js";

export class LoteriaHostController {

    constructor() {
        this.events =
            new EventBus();

        this.initialized =
            false;

        this.timer =
            null;
    }

    /* =====================================================
       EVENTOS
       ===================================================== */

    on(eventName, callback) {
        return this.events.on(
            eventName,
            callback
        );
    }

    /* =====================================================
       INICIAR
       ===================================================== */

    init() {
        if (
            this.initialized
        ) {
            return;
        }

        loteriaGameUI.on(
            "host:start",
            () => {
                this.start();
            }
        );

        loteriaGameUI.on(
            "host:toggle-pause",
            () => {
                this.togglePause();
            }
        );

        loteriaGameUI.on(
            "host:next",
            () => {
                this.next();
            }
        );

        loteriaGameUI.on(
            "host:speed",
            data => {
                this.setSpeed(
                    data?.intervalMs ??
                    data
                );
            }
        );

        loteriaGameUI.on(
            "host:open-physical",
            () => {
                this.openPhysicalPicker();
            }
        );

        loteriaGameUI.on(
            "host:physical-card",
            data => {
                this.announcePhysical(
                    data?.cardId ??
                    data
                );
            }
        );

        gameSession.on(
            "state:updated",
            data => {
                if (
                    data?.state?.finished
                ) {
                    this.stopTimer();
                }
            }
        );

        this.initialized =
            true;
    }

    /* =====================================================
       VALIDAR HOST
       ===================================================== */

    canControl() {
        return (
            gameSession.active &&
            gameSession.isHost()
        );
    }

    /* =====================================================
       INICIAR RONDA
       ===================================================== */

    start() {
        if (
            !this.canControl()
        ) {
            return false;
        }

        const started =
            loteriaState.start();

        if (!started) {
            return false;
        }

        this.publish();

        const state =
            loteriaState.getState();

        this.events.emit(
            "host:started",
            state
        );

        /*
         * En automático mostramos
         * inmediatamente la primera carta.
         */
        if (
            state.mode ===
            LOTERIA_MODES.SYSTEM
        ) {
            this.drawAutomatic();
            this.schedule();
        }

        return true;
    }

    /* =====================================================
       PAUSA
       ===================================================== */

    togglePause() {
        if (
            !this.canControl()
        ) {
            return false;
        }

        const state =
            loteriaState.getState();

        if (
            !state.started ||
            state.finished
        ) {
            return false;
        }

        if (state.paused) {

            loteriaState.resume();

            this.publish();

            if (
                state.mode ===
                LOTERIA_MODES.SYSTEM
            ) {
                this.schedule();
            }

        }
        else {

            loteriaState.pause();

            this.stopTimer();

            this.publish();
        }

        return true;
    }

    /* =====================================================
       SIGUIENTE CARTA MANUAL
       ===================================================== */

    next() {
        if (
            !this.canControl()
        ) {
            return null;
        }

        const state =
            loteriaState.getState();

        if (
            state.mode !==
            LOTERIA_MODES.SYSTEM
        ) {
            return null;
        }

        this.stopTimer();

        const cardId =
            this.drawAutomatic();

        const updated =
            loteriaState.getState();

        if (
            !updated.paused &&
            !updated.finished
        ) {
            this.schedule();
        }

        return cardId;
    }

    /* =====================================================
       SACAR CARTA AUTOMÁTICA
       ===================================================== */

    drawAutomatic() {
        if (
            !this.canControl()
        ) {
            return null;
        }

        const cardId =
            loteriaState.drawNext();

        /*
         * Si no queda carta,
         * drawNext() puede finalizar
         * automáticamente la ronda.
         */
        this.publish();

        if (!cardId) {
            const state = loteriaState.getState();
            if (state.deckExhausted) {
                this.stopTimer();
                this.events.emit("host:deck-exhausted", state);
            }
            return null;
        }

        this.events.emit(
            "host:card",
            {
                cardId,
                state:
                    loteriaState
                        .getState()
            }
        );

        return cardId;
    }

    /* =====================================================
       TEMPORIZADOR
       ===================================================== */

    schedule() {
        this.stopTimer();

        if (
            !this.canControl()
        ) {
            return;
        }

        const state =
            loteriaState.getState();

        if (
            state.mode !==
                LOTERIA_MODES.SYSTEM ||
            state.paused ||
            state.finished ||
            state.deckExhausted
        ) {
            return;
        }

        this.timer =
            setTimeout(
                () => {

                    this.timer =
                        null;

                    this.drawAutomatic();

                    const current =
                        loteriaState
                            .getState();

                    if (
                        !current.paused &&
                        !current.finished &&
                        !current.deckExhausted
                    ) {
                        this.schedule();
                    }

                },
                state.drawIntervalMs
            );
    }

    stopTimer() {
        if (!this.timer) {
            return;
        }

        clearTimeout(
            this.timer
        );

        this.timer =
            null;
    }

    /* =====================================================
       VELOCIDAD
       ===================================================== */

    setSpeed(intervalMs) {
        if (
            !this.canControl()
        ) {
            return false;
        }

        const changed =
            loteriaState
                .setDrawInterval(
                    Number(intervalMs)
                );

        if (!changed) {
            return false;
        }

        this.publish();

        const state =
            loteriaState.getState();

        if (
            state.mode ===
                LOTERIA_MODES.SYSTEM &&
            state.started &&
            !state.paused &&
            !state.finished &&
            !state.deckExhausted
        ) {
            this.schedule();
        }

        return true;
    }

    /* =====================================================
       SELECTOR FÍSICO
       ===================================================== */

    openPhysicalPicker() {
        if (
            !this.canControl()
        ) {
            return false;
        }

        const state =
            loteriaState.getState();

        if (
            state.mode !==
            LOTERIA_MODES.PHYSICAL
        ) {
            return false;
        }

        loteriaGameUI
            .openPhysicalPicker(
                state.remainingCardIds ||
                []
            );

        return true;
    }

    /* =====================================================
       ANUNCIAR CARTA FÍSICA
       ===================================================== */

    announcePhysical(cardId) {
        if (
            !this.canControl()
        ) {
            return null;
        }

        const card =
            loteriaState
                .announcePhysical(
                    Number(cardId)
                );

        if (!card) {
            return null;
        }

        this.publish();

        this.events.emit(
            "host:card",
            {
                cardId:
                    card,

                state:
                    loteriaState
                        .getState()
            }
        );

        return card;
    }

    /* =====================================================
       PUBLICAR ESTADO
       ===================================================== */

    publish() {
        if (
            !gameSession.active ||
            !gameSession.isHost()
        ) {
            return false;
        }

        gameSession.setState(
            loteriaState.getState()
        );

        return true;
    }

    /* =====================================================
       RESET
       ===================================================== */

    reset() {
        this.stopTimer();
    }

}

export const loteriaHostController =
    new LoteriaHostController();
