/* =========================================================
   GAMESBASIC
   Archivo: config/core/AppState.js

   Estado central temporal de la aplicación.
   ========================================================= */

import {
    DEFAULT_SETTINGS
}
from "../app.config.js";


import {
    deepClone,
    mergeObjects
}
from "./Utils.js";


import {
    eventBus
}
from "./EventBus.js";


/* =========================================================
   ESTADO INICIAL
   ========================================================= */

const INITIAL_STATE = {

    initialized:
        false,

    loading:
        true,

    online:
        navigator.onLine,

    installationId:
        null,

    profile:
        null,

    settings:
        deepClone(
            DEFAULT_SETTINGS
        ),

    storage: {

        used:
            0,

        quota:
            0,

        persistent:
            false

    },

    currentGame:
        null

};


/* =========================================================
   APP STATE
   ========================================================= */

export class AppState {

    constructor() {

        this.state =
            deepClone(
                INITIAL_STATE
            );

    }


    /* =====================================================
       OBTENER ESTADO COMPLETO
       ===================================================== */

    getState() {

        return deepClone(
            this.state
        );

    }


    /* =====================================================
       OBTENER VALOR
       ===================================================== */

    get(
        path
    ) {

        if (!path) {

            return this.getState();

        }


        const keys =
            String(path)
                .split(".");


        let current =
            this.state;


        for (
            const key
            of keys
        ) {

            if (
                current === null
                ||
                current === undefined
            ) {

                return undefined;

            }


            current =
                current[key];

        }


        return deepClone(
            current
        );

    }


    /* =====================================================
       CAMBIAR VALOR
       ===================================================== */

    set(
        path,
        value
    ) {

        if (!path) {

            throw new Error(
                "AppState.set necesita una ruta."
            );

        }


        const keys =
            String(path)
                .split(".");


        const finalKey =
            keys.pop();


        let current =
            this.state;


        for (
            const key
            of keys
        ) {

            if (
                !current[key]
                ||
                typeof current[key]
                !== "object"
            ) {

                current[key] = {};

            }


            current =
                current[key];

        }


        current[finalKey] =
            deepClone(
                value
            );


        this.notify(
            path
        );


        return this.get(
            path
        );

    }


    /* =====================================================
       MEZCLAR OBJETO
       ===================================================== */

    merge(
        path,
        values
    ) {

        const current =
            this.get(path)
            ||
            {};


        const merged =
            mergeObjects(
                current,
                values
            );


        return this.set(
            path,
            merged
        );

    }


    /* =====================================================
       PERFIL
       ===================================================== */

    setProfile(
        profile
    ) {

        return this.set(
            "profile",
            profile
        );

    }


    getProfile() {

        return this.get(
            "profile"
        );

    }


    clearProfile() {

        return this.set(
            "profile",
            null
        );

    }


    /* =====================================================
       AJUSTES
       ===================================================== */

    setSettings(
        settings
    ) {

        const merged =
            mergeObjects(
                DEFAULT_SETTINGS,
                settings || {}
            );


        return this.set(
            "settings",
            merged
        );

    }


    getSettings() {

        return this.get(
            "settings"
        );

    }


    /* =====================================================
       ESTADO ONLINE
       ===================================================== */

    setOnline(
        online
    ) {

        return this.set(
            "online",
            Boolean(
                online
            )
        );

    }


    /* =====================================================
       INICIALIZACIÓN
       ===================================================== */

    setInitialized(
        value = true
    ) {

        this.set(
            "initialized",
            Boolean(value)
        );


        this.set(
            "loading",
            !value
        );

    }


    /* =====================================================
       RESTABLECER
       ===================================================== */

    reset() {

        this.state =
            deepClone(
                INITIAL_STATE
            );


        this.notify(
            "*"
        );

    }


    /* =====================================================
       NOTIFICAR CAMBIO
       ===================================================== */

    notify(
        path
    ) {

        const payload = {

            path,

            value:
                path === "*"
                    ? this.getState()
                    : this.get(path),

            state:
                this.getState()

        };


        eventBus.emit(
            "state:change",
            payload
        );


        eventBus.emit(
            `state:${path}`,
            payload
        );

    }

}


/* =========================================================
   INSTANCIA CENTRAL
   ========================================================= */

export const appState =
    new AppState();


/* =========================================================
   INTERNET
   ========================================================= */

window.addEventListener(
    "online",
    () => {

        appState.setOnline(
            true
        );

    }
);


window.addEventListener(
    "offline",
    () => {

        appState.setOnline(
            false
        );

    }
);