import { LOTERIA_CONFIG as GLOBAL_CONFIG } from "../../../config/app.config.js";

export const LOTERIA_MODES = Object.freeze({ SYSTEM: "system", PHYSICAL: "physical" });
export const LOTERIA_STATUS = Object.freeze({ WAITING: "waiting", PLAYING: "playing", PAUSED: "paused", FINISHED: "finished" });

export const CARD_NAMES = Object.freeze([
    "El Gallo","El Diablito","La Dama","El Catrín","El Paraguas","La Sirena","La Escalera","La Botella","El Barril",
    "El Árbol","El Melón","El Valiente","El Gorrito","La Muerte","La Pera","La Bandera","El Bandolón","El Violoncello",
    "La Garza","El Pájaro","La Mano","La Bota","La Luna","El Cotorro","El Borracho","El Negrito","El Corazón",
    "La Sandía","El Tambor","El Camarón","Las Jaras","El Músico","La Araña","El Soldado","La Estrella","El Cazo",
    "El Mundo","El Apache","El Nopal","El Alacrán","La Rosa","La Calavera","La Campana","El Cantarito","El Venado",
    "El Sol","La Corona","La Chalupa","El Pino","El Pescado","La Palma","La Maceta","El Arpa","La Rana"
]);

/* Sprite actual: 736×1104, 9×6. Coordenadas medidas sobre la lámina entregada. */
export const SPRITE_CONFIG = Object.freeze({
    version: 7,
    cacheName: "gamesbasic-loteria-assets",
    cacheKey: "loteria:sprite:v7-736x1104",
    url: new URL("../../img/loteria.png", import.meta.url).href,
    width: 736,
    height: 1104,
    columns: 9,
    rows: 6,
    x: Object.freeze([8,84,162,243,325,406,488,570,651]),
    widthByColumn: Object.freeze([72,74,77,77,77,77,77,77,76]),
    y: Object.freeze([49,225,402,574,748,922]),
    heightByRow: Object.freeze([169,168,163,165,162,165])
});

export const BOARD_CONFIG = Object.freeze({
    rows: 4,
    columns: 4,
    size: GLOBAL_CONFIG.boardSize,
    totalCards: GLOBAL_CONFIG.cards,
    maxBoardsPerPlayer: 2
});

export const DRAW_CONFIG = Object.freeze({
    defaultIntervalMs: GLOBAL_CONFIG.defaultDrawInterval,
    intervals: Object.freeze([...GLOBAL_CONFIG.drawIntervals]),
    noRepeat: true
});

export const WIN_CONFIG = Object.freeze({
    markedCardsRequired: GLOBAL_CONFIG.boardSize,
    tieWindowMs: GLOBAL_CONFIG.winnerWindow,
    resetWindowOnNewWinner: true
});

export const LOTERIA_ROOM_CONFIG = Object.freeze({ maxPlayers: GLOBAL_CONFIG.maxPlayers, hostCanPlay: true });

export function createInitialLoteriaState(mode = LOTERIA_MODES.SYSTEM) {
    const validMode = Object.values(LOTERIA_MODES).includes(mode) ? mode : LOTERIA_MODES.SYSTEM;
    return {
        version: 3,
        status: LOTERIA_STATUS.WAITING,
        mode: validMode,
        started: false,
        paused: true,
        finished: false,
        deckExhausted: false,
        currentCardId: null,
        announcedCardIds: [],
        remainingCardIds: [],
        drawIntervalMs: DRAW_CONFIG.defaultIntervalMs,
        winners: [],
        winnerWindow: { active: false, endsAt: null },
        round: 1,
        updatedAt: Date.now()
    };
}

export function isValidCardId(cardId) {
    const value = Number(cardId);
    return Number.isInteger(value) && value >= 1 && value <= BOARD_CONFIG.totalCards;
}

export function getCardName(cardId) {
    return isValidCardId(cardId) ? CARD_NAMES[Number(cardId) - 1] : "";
}

export function getCardSpriteRect(cardId) {
    if (!isValidCardId(cardId)) return null;
    const index = Number(cardId) - 1;
    const row = Math.floor(index / SPRITE_CONFIG.columns);
    const column = index % SPRITE_CONFIG.columns;
    return {
        x: SPRITE_CONFIG.x[column],
        y: SPRITE_CONFIG.y[row],
        width: SPRITE_CONFIG.widthByColumn[column],
        height: SPRITE_CONFIG.heightByRow[row],
        row,
        column
    };
}

export function createDeck() {
    return Array.from({ length: BOARD_CONFIG.totalCards }, (_, index) => index + 1);
}

function randomIndex(max) {
    if (max <= 1) return 0;
    if (globalThis.crypto?.getRandomValues) {
        const values = new Uint32Array(1);
        crypto.getRandomValues(values);
        return values[0] % max;
    }
    return Math.floor(Math.random() * max);
}

export function shuffleDeck(deck = createDeck()) {
    const result = [...deck];
    for (let i = result.length - 1; i > 0; i--) {
        const j = randomIndex(i + 1);
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}

export function createRandomBoard() {
    return shuffleDeck(createDeck()).slice(0, BOARD_CONFIG.size);
}
