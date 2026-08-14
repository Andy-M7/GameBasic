/* GamesBasic - configuración global */
export const APP_CONFIG = {
    name: "GamesBasic",
    version: "0.6.0-beta.1",
    schemaVersion: 2,
    locale: "es-PE",
    debug: true
};

export const PATHS = {
    home: "./",
    assets: "./Assets/",
    games: { loteria: "./Loteria/index.html" }
};

export const PROFILE_CONFIG = {
    userIdPrefix: "gb_usr_",
    shortIdPrefix: "GB",
    username: {
        minLength: 3,
        maxLength: 20,
        caseInsensitive: true,
        allowedPattern: /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü0-9 _-]+$/
    },
    initialCoins: 0,
    oneProfilePerBrowser: true,
    replaceUser: {
        keepCoins: true,
        keepSettings: true,
        keepAvatar: false,
        keepChats: false
    }
};

export const AVATAR_CONFIG = {
    allowedTypes: ["image/jpeg", "image/png", "image/webp"],
    maxInputBytes: 8 * 1024 * 1024,
    outputType: "image/webp",
    width: 256,
    height: 256,
    quality: 0.8
};

export const COINS_CONFIG = {
    initial: PROFILE_CONFIG.initialCoins,
    min: 0,
    max: 999999999,
    symbol: "🪙"
};

/* Clásico = apariencia base de V1. */
export const DEFAULT_SETTINGS = {
    theme: "dark",
    uiLayout: "classic",
    sound: true,
    vibration: true,
    passiveDownload: true
};

export const DATABASE_CONFIG = {
    name: "GamesBasicDB",
    version: 1,
    stores: ["profile", "settings", "avatars", "games", "chats", "assets", "metadata", "pending"]
};

export const STORAGE_KEYS = {
    installationId: "gamesbasic_installation_id",
    activeProfile: "gamesbasic_active_profile",
    settings: "gamesbasic_settings",
    backupMeta: "gamesbasic_backup_meta",
    schemaVersion: "gamesbasic_schema_version",
    appVersion: "gamesbasic_app_version"
};

export const STORAGE_LIMITS_CONFIG = {
    maxPersonalMessagesPerFriend: 250,
    maxFriends: 80,
    maxRecentWins: 30,
    maxRewardReceipts: 50,
    maintenanceDelayMs: 1200
};

export const BACKUP_CONFIG = {
    schemaVersion: 1,
    folderName: "GamesBasic",
    fileName: "save.json",
    overwrite: true,
    keepNewestOnly: true,
    include: { profile: true, avatar: true, settings: true, chats: true, games: true },
    includeCachedAssets: false
};

export const CHAT_CONFIG = {
    maxMessageLength: 240,
    maxMessagesPerRoom: 100,
    maxPendingMessages: 30,
    minimumSendIntervalMs: 400,
    personal: {
        peerPrefix: "gb-user-",
        codePeerPrefix: "gb-user-code-",
        legacyPeerPrefix: "gb-user-id-",
        connectTimeoutMs: 2200,
        ackTimeoutMs: 1800,
        maxMessagesPerFriend: STORAGE_LIMITS_CONFIG.maxPersonalMessagesPerFriend
    }
};

export const CONNECTION_CONFIG = {
    maxPlayers: 15,
    redundantRoutes: 2,
    reconnectDelayMs: 2200,
    heartbeatIntervalMs: 5000,
    heartbeatTimeoutMs: 15000
};

export const LOTERIA_CONFIG = {
    id: "loteria",
    cards: 54,
    boardSize: 16,
    maxBoardsPerPlayer: 2,
    defaultBoardsPerPlayer: 1,
    markerCount: 30,
    maxPlayers: 15,
    defaultDrawInterval: 3000,
    drawIntervals: [2000, 3000, 4000, 5000, 6000, 8000, 10000, 15000],
    winnerWindow: 5000,
    winnerRewardCoins: 25
};

const CHARACTER_NAMES = [
    "Piedra clásica", "Piedra bosque", "Piedra cristal", "Piedra magma", "Piedra hielo",
    "Piedra dorada", "Piedra prisma", "Piedra ancestral", "Piedra jardín", "Piedra desierto",
    "Piedra acero", "Piedra galaxia", "Piedra sombra", "Piedra dulce", "Piedra rey",
    "Frijol clásico", "Frijol pinto", "Frijol rojo", "Frijol negro", "Frijol verde",
    "Frijol blanco", "Frijol morado", "Frijol dorado", "Frijol zafiro", "Frijol rosa",
    "Frijol corazón", "Frijol lava", "Frijol hielo", "Frijol esmeralda", "Frijol arcoíris"
];

const CARD_FRAMES = [
    ["card-frame-base", "Clásico", "gb-frame-classic", 0],
    ["card-frame-gold", "Oro real", "gb-frame-gold", 120],
    ["card-frame-silver", "Plata espejo", "gb-frame-silver", 130],
    ["card-frame-blue", "Neón azul", "gb-frame-neon-blue", 160],
    ["card-frame-pink", "Neón rosa", "gb-frame-neon-pink", 160],
    ["card-frame-rainbow", "Arcoíris", "gb-frame-rainbow", 220],
    ["card-frame-crystal", "Cristal", "gb-frame-crystal", 240],
    ["card-frame-fire", "Fuego", "gb-frame-fire", 260],
    ["card-frame-ice", "Hielo", "gb-frame-ice", 260],
    ["card-frame-galaxy", "Galaxia", "gb-frame-galaxy", 300],
    ["card-frame-emerald", "Esmeralda", "gb-frame-emerald", 280],
    ["card-frame-carbon", "Carbono", "gb-frame-carbon", 200]
].map(([id, name, cssClass, price]) => ({ id, name, cssClass, price }));

export const MARKET_CONFIG = {
    characterSprite: {
        url: "./Assets/img/characters.webp",
        sourcePng: "./Assets/img/characters.png",
        cellWidth: 462,
        cellHeight: 581,
        columns: 5,
        rows: 6,
        total: 30
    },
    profileFrameSprite: {
        url: "./Assets/img/profile-frames.png",
        cellWidth: 256,
        cellHeight: 256,
        columns: 4,
        rows: 2,
        total: 8
    },
    characters: CHARACTER_NAMES.map((name, index) => ({
        id: `character-${index + 1}`,
        name,
        spriteIndex: index,
        price: index === 0 ? 0 : 70 + index * 20
    })),
    cardFrames: CARD_FRAMES,
    profileFrames: [
        { id: "profile-frame-none", name: "Sin marco", spriteIndex: -1, price: 0 },
        { id: "profile-frame-1", name: "Dorado", spriteIndex: 0, price: 100 },
        { id: "profile-frame-2", name: "Plata", spriteIndex: 1, price: 125 },
        { id: "profile-frame-3", name: "Neón azul", spriteIndex: 2, price: 150 },
        { id: "profile-frame-4", name: "Rosa brillante", spriteIndex: 3, price: 175 },
        { id: "profile-frame-5", name: "Esmeralda", spriteIndex: 4, price: 200 },
        { id: "profile-frame-6", name: "Galaxia", spriteIndex: 5, price: 225 },
        { id: "profile-frame-7", name: "Fuego", spriteIndex: 6, price: 250 },
        { id: "profile-frame-8", name: "Arcoíris", spriteIndex: 7, price: 300 }
    ]
};

export const USER_REGISTRY_CONFIG = {
    enabled: false,
    permanentOnly: true,
    conflictPolicy: "oldest-wins",
    useServerTimestamp: true
};

export const GamesBasicConfig = {
    APP_CONFIG, PATHS, PROFILE_CONFIG, AVATAR_CONFIG, COINS_CONFIG,
    DEFAULT_SETTINGS, DATABASE_CONFIG, STORAGE_KEYS, STORAGE_LIMITS_CONFIG,
    BACKUP_CONFIG, CHAT_CONFIG, CONNECTION_CONFIG, LOTERIA_CONFIG,
    MARKET_CONFIG, USER_REGISTRY_CONFIG
};

if (APP_CONFIG.debug && typeof console !== "undefined") {
    console.info(`${APP_CONFIG.name} ${APP_CONFIG.version}`);
}
