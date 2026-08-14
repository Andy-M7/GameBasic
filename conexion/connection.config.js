/* =========================================================
   GAMESBASIC
   Archivo: conexion/connection.config.js
   ========================================================= */

import {
    CONNECTION_CONFIG
} from "../config/app.config.js";


/* =========================================================
   PEERJS
   ========================================================= */

export const PEER_CONFIG =
    Object.freeze({

        transport:
            "peerjs",

        /*
         * No definimos servidor todavía.
         * PeerJS utilizará la configuración
         * indicada al iniciar el juego.
         */

        options: {},

        connectionTimeoutMs:
            12000

    });


/* =========================================================
   SALAS
   ========================================================= */

export const ROOM_CONFIG =
    Object.freeze({

        prefix:
            "gb-room-",

        codeLength:
            6,

        alphabet:
            "ABCDEFGHJKLMNPQRSTUVWXYZ23456789",

        maxPlayers:
            CONNECTION_CONFIG.maxPlayers,

        joinTimeoutMs:
            10000

    });


/* =========================================================
   SINCRONIZACIÓN
   ========================================================= */

export const SYNC_CONFIG =
    Object.freeze({

        defaultNamespace:
            "game",

        snapshotRequestDelayMs:
            500,

        revisionStart:
            0

    });


/* =========================================================
   SESIÓN DE JUEGO
   ========================================================= */

export const SESSION_CONFIG =
    Object.freeze({

        handoffKey:
            "gamesbasic_game_handoff",

        handoffVersion:
            1,

        handoffLifetimeMs:
            5 * 60 * 1000

    });


/* =========================================================
   PROTOCOLO
   ========================================================= */

export const PROTOCOL_CONFIG =
    Object.freeze({

        version:
            1,

        channels:
            Object.freeze({

                room:
                    "room",

                sync:
                    "sync",

                chat:
                    "chat",

                game:
                    "game"

            })

    });