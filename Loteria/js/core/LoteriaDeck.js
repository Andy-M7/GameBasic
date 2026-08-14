/* =========================================================
   GAMESBASIC
   Loteria/js/core/LoteriaDeck.js

   Mazo de las 54 cartas.
   ========================================================= */

   import {
    createDeck,
    getCardName,
    isValidCardId,
    shuffleDeck
} from "../config/loteria.config.js";


export class LoteriaDeck {

    constructor() {

        this.remaining = [];
        this.drawn = [];

        this.reset();
    }


    /* =====================================================
       REINICIAR
       ===================================================== */

    reset(options = true) {

        let shouldShuffle =
            true;


        if (
            typeof options ===
            "boolean"
        ) {

            shouldShuffle =
                options;

        }
        else if (
            options &&
            typeof options ===
            "object"
        ) {

            shouldShuffle =
                options.shuffle !==
                false;
        }


        const deck =
            createDeck();


        this.remaining =
            shouldShuffle
                ? shuffleDeck(deck)
                : deck;


        this.drawn = [];


        return this.getRemaining();
    }


    /* =====================================================
       SACAR SIGUIENTE
       ===================================================== */

    draw() {

        if (
            this.remaining.length ===
            0
        ) {

            return null;
        }


        const cardId =
            this.remaining.shift();


        this.drawn.push(
            cardId
        );


        return cardId;
    }


    /* =====================================================
       SACAR CARTA ESPECÍFICA

       Usado por modo físico.
       ===================================================== */

    take(cardId) {

        const value =
            Number(cardId);


        if (
            !isValidCardId(value)
        ) {

            return null;
        }


        const index =
            this.remaining.indexOf(
                value
            );


        if (
            index === -1
        ) {

            return null;
        }


        this.remaining.splice(
            index,
            1
        );


        this.drawn.push(
            value
        );


        return value;
    }


    /* =====================================================
       INFORMACIÓN DE CARTA
       ===================================================== */

    getCard(cardId) {

        const value =
            Number(cardId);


        if (
            !isValidCardId(value)
        ) {

            return null;
        }


        return {
            id:
                value,

            name:
                getCardName(value),

            drawn:
                this.hasDrawn(value),

            remaining:
                this.remaining.includes(
                    value
                )
        };
    }


    /* =====================================================
       CONSULTAS
       ===================================================== */

    hasDrawn(cardId) {

        return this.drawn.includes(
            Number(cardId)
        );
    }


    hasRemaining(cardId) {

        return this.remaining.includes(
            Number(cardId)
        );
    }


    isEmpty() {

        return (
            this.remaining.length ===
            0
        );
    }


    getRemaining() {

        return [
            ...this.remaining
        ];
    }


    getDrawn() {

        return [
            ...this.drawn
        ];
    }


    getRemainingCount() {

        return this.remaining.length;
    }


    getDrawnCount() {

        return this.drawn.length;
    }


    /* =====================================================
       RESTAURAR

       Preparado para reconexión futura.
       ===================================================== */

    restore({
        remaining = [],
        drawn = []
    } = {}) {

        const cleanRemaining =
            this.cleanCards(
                remaining
            );


        const cleanDrawn =
            this.cleanCards(
                drawn
            );


        const drawnSet =
            new Set(
                cleanDrawn
            );


        this.drawn =
            cleanDrawn;


        this.remaining =
            cleanRemaining.filter(
                cardId =>
                    !drawnSet.has(
                        cardId
                    )
            );


        return {
            remaining:
                this.getRemaining(),

            drawn:
                this.getDrawn()
        };
    }


    /* =====================================================
       LIMPIAR LISTA
       ===================================================== */

    cleanCards(cards) {

        if (
            !Array.isArray(cards)
        ) {

            return [];
        }


        return [
            ...new Set(
                cards
                    .map(Number)
                    .filter(
                        isValidCardId
                    )
            )
        ];
    }

}