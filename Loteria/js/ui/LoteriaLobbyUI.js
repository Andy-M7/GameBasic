/* =========================================================
   GAMESBASIC
   Loteria/js/ui/LoteriaLobbyUI.js

   Interfaz del lobby.
   ========================================================= */

   import {
    EventBus
} from "../../../config/core/EventBus.js";

import {
    ROOM_CONFIG
} from "../../../conexion/connection.config.js";

import {
    LOTERIA_MODES
} from "../config/loteria.config.js";


export class LoteriaLobbyUI {

    constructor() {
        this.events =
            new EventBus();

        this.initialized =
            false;

        this.busy =
            false;
    }


    /* =====================================================
       ELEMENTOS
       ===================================================== */

    get view() {
        return document.getElementById(
            "lobbyView"
        );
    }


    get gameView() {
        return document.getElementById(
            "gameView"
        );
    }


    get createButton() {
        return document.getElementById(
            "createRoomButton"
        );
    }


    get joinButton() {
        return document.getElementById(
            "joinRoomButton"
        );
    }


    get roomInput() {
        return document.getElementById(
            "roomCodeInput"
        );
    }


    get message() {
        return document.getElementById(
            "lobbyMessage"
        );
    }


    get hostWillPlay() {
        return document.getElementById(
            "hostWillPlay"
        );
    }

    get boardsPerPlayer() {
        return Math.max(1, Math.min(2, Number(document.getElementById("boardsPerPlayerSelect")?.value) || 1));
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


        this.createButton
            ?.addEventListener(
                "click",
                () => {
                    this.handleCreate();
                }
            );


        this.joinButton
            ?.addEventListener(
                "click",
                () => {
                    this.handleJoin();
                }
            );


        this.roomInput
            ?.addEventListener(
                "input",
                () => {
                    const value =
                        this.normalizeCode(
                            this.roomInput
                                .value
                        );

                    this.roomInput.value =
                        value;

                    this.clearMessage();
                }
            );


        this.roomInput
            ?.addEventListener(
                "keydown",
                event => {
                    if (
                        event.key ===
                        "Enter"
                    ) {
                        event.preventDefault();

                        this.handleJoin();
                    }
                }
            );


        this.initialized =
            true;
    }


    /* =====================================================
       CREAR
       ===================================================== */

    handleCreate() {
        if (this.busy) {
            return;
        }


        this.clearMessage();


        const mode =
            this.getSelectedMode();


        this.events.emit(
            "lobby:create",
            {
                mode,

                hostWillPlay:
                    Boolean(
                        this.hostWillPlay
                            ?.checked
                    ),

                boardsPerPlayer:
                    this.boardsPerPlayer
            }
        );
    }


    /* =====================================================
       UNIRSE
       ===================================================== */

    handleJoin() {
        if (this.busy) {
            return;
        }


        const code =
            this.normalizeCode(
                this.roomInput
                    ?.value
            );


        if (
            code.length !==
            ROOM_CONFIG.codeLength
        ) {
            this.showMessage(
                `El código debe tener ${ROOM_CONFIG.codeLength} caracteres.`,
                "error"
            );

            return;
        }


        this.roomInput.value =
            code;


        this.clearMessage();


        this.events.emit(
            "lobby:join",
            {
                code
            }
        );
    }


    /* =====================================================
       MODO
       ===================================================== */

    getSelectedMode() {
        const selected =
            document.querySelector(
                'input[name="loteriaMode"]:checked'
            );


        const value =
            selected?.value;


        return value ===
            LOTERIA_MODES.PHYSICAL

            ? LOTERIA_MODES.PHYSICAL
            : LOTERIA_MODES.SYSTEM;
    }


    /* =====================================================
       CÓDIGO
       ===================================================== */

    normalizeCode(value) {
        const alphabet =
            ROOM_CONFIG.alphabet;


        return String(
            value || ""
        )
            .toUpperCase()
            .replace(
                /[^A-Z0-9]/g,
                ""
            )
            .split("")
            .filter(
                character =>
                    alphabet.includes(
                        character
                    )
            )
            .join("")
            .slice(
                0,
                ROOM_CONFIG.codeLength
            );
    }


    /* =====================================================
       BLOQUEAR
       ===================================================== */

    setBusy(busy) {
        this.busy =
            Boolean(busy);


        if (
            this.createButton
        ) {
            this.createButton.disabled =
                this.busy;
        }


        if (
            this.joinButton
        ) {
            this.joinButton.disabled =
                this.busy;
        }


        if (
            this.roomInput
        ) {
            this.roomInput.disabled =
                this.busy;
        }
    }


    /* =====================================================
       MENSAJES
       ===================================================== */

    showMessage(
        text,
        type = "info"
    ) {
        if (!this.message) {
            return;
        }


        this.message.textContent =
            text || "";


        this.message.dataset.type =
            type;


        this.message.classList.toggle(
            "hidden",
            !text
        );
    }


    clearMessage() {
        this.showMessage("");
    }


    /* =====================================================
       MOSTRAR / OCULTAR
       ===================================================== */

    show() {
        this.gameView
            ?.classList.add(
                "hidden"
            );


        this.view
            ?.classList.remove(
                "hidden"
            );


        this.setBusy(false);
        this.clearMessage();
    }


    hide() {
        this.view
            ?.classList.add(
                "hidden"
            );


        this.gameView
            ?.classList.remove(
                "hidden"
            );
    }

}


export const loteriaLobbyUI =
    new LoteriaLobbyUI();