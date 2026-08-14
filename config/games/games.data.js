/* =========================================================
   GAMESBASIC
   Archivo: config/games/games.data.js

   Registro central de juegos disponibles.
   ========================================================= */

import {
    PATHS
}
from "../app.config.js";


/* =========================================================
   ESTADOS
   ========================================================= */

export const GAME_STATUS = {

    AVAILABLE:
        "available",

    COMING_SOON:
        "coming-soon",

    DISABLED:
        "disabled"

};


/* =========================================================
   JUEGOS
   ========================================================= */

export const GAMES = [

    {

        /* ===============================================
           IDENTIDAD
           =============================================== */

        id:
            "loteria",

        name:
            "Lotería",

        description:
            "Lotería mexicana para jugar con amigos o familia, presencialmente o por Internet.",


        /* ===============================================
           RUTA
           =============================================== */

        route:
            PATHS.games.loteria,


        /* ===============================================
           PRESENTACIÓN
           =============================================== */

        icon:
            "🎴",

        cover:
            null,

        featured:
            true,


        /* ===============================================
           ESTADO
           =============================================== */

        status:
            GAME_STATUS.AVAILABLE,


        /* ===============================================
           CARACTERÍSTICAS
           =============================================== */

        online:
            true,

        local:
            true,

        maxPlayers:
            15,


        /* ===============================================
           ETIQUETAS
           =============================================== */

        tags: [

            "Familia",

            "Amigos"

        ],


        /* ===============================================
           ORDEN
           =============================================== */

        order:
            1

    }

];


/* =========================================================
   OBTENER JUEGO
   ========================================================= */

export function getGameById(
    gameId
) {

    return (
        GAMES.find(
            game =>
                game.id
                ===
                gameId
        )
        ||
        null
    );

}


/* =========================================================
   OBTENER DISPONIBLES
   ========================================================= */

export function getAvailableGames() {

    return GAMES

        .filter(
            game =>
                game.status
                ===
                GAME_STATUS.AVAILABLE
        )

        .sort(
            (
                a,
                b
            ) =>
                (
                    a.order
                    ||
                    999
                )
                -
                (
                    b.order
                    ||
                    999
                )
        );

}


/* =========================================================
   OBTENER TODOS ORDENADOS
   ========================================================= */

export function getAllGames() {

    return [

        ...GAMES

    ]
    .sort(
        (
            a,
            b
        ) =>
            (
                a.order
                ||
                999
            )
            -
            (
                b.order
                ||
                999
            )
    );

}