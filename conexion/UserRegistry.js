/* =========================================================
   GAMESBASIC
   Archivo: conexion/UserRegistry.js

   Registro global de nombres de usuario.

   IMPORTANTE:
   El backend todavía no está conectado.
   ========================================================= */

import {
    USER_REGISTRY_CONFIG
} from "../config/app.config.js";

import {
    normalizeUsername
} from "../config/core/Utils.js";

import {
    EventBus
} from "../config/core/EventBus.js";


export class UserRegistry {

    constructor() {
        this.events =
            new EventBus();

        this.provider =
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
       PROVEEDOR
       ===================================================== */

    setProvider(provider) {
        this.provider =
            provider || null;

        this.events.emit(
            "registry:provider",
            {
                ready:
                    Boolean(provider)
            }
        );
    }


    getProvider() {
        return this.provider;
    }


    /* =====================================================
       DISPONIBILIDAD
       ===================================================== */

    isEnabled() {
        return Boolean(
            USER_REGISTRY_CONFIG.enabled &&
            this.provider
        );
    }


    /* =====================================================
       NORMALIZAR
       ===================================================== */

    normalize(username) {
        return normalizeUsername(
            username
        );
    }


    /* =====================================================
       CONSULTAR NOMBRE
       ===================================================== */

    async checkUsername(username) {
        const normalized =
            this.normalize(
                username
            );

        if (!normalized) {
            return {
                available: false,
                status: "invalid"
            };
        }

        if (!this.isEnabled()) {
            return {
                available: null,
                status: "disabled",
                usernameNormalized:
                    normalized
            };
        }

        if (
            typeof this.provider
                .checkUsername !==
            "function"
        ) {
            throw new Error(
                "El proveedor no implementa checkUsername()."
            );
        }

        const result =
            await this.provider
                .checkUsername(
                    normalized
                );

        return {
            ...result,
            usernameNormalized:
                normalized
        };
    }


    /* =====================================================
       RESERVAR NOMBRE
       ===================================================== */

    async reserveUsername({
        profileId,
        username
    }) {
        if (
            !profileId ||
            !username
        ) {
            throw new Error(
                "Datos de registro incompletos."
            );
        }

        const normalized =
            this.normalize(
                username
            );

        if (!this.isEnabled()) {
            const result = {
                ok: false,
                status: "pending",
                reason: "registry-disabled",
                usernameNormalized:
                    normalized
            };

            this.events.emit(
                "registry:pending",
                result
            );

            return result;
        }

        if (
            typeof this.provider
                .reserveUsername !==
            "function"
        ) {
            throw new Error(
                "El proveedor no implementa reserveUsername()."
            );
        }

        /*
         * La decisión de quién fue primero
         * NO se realiza en el navegador.
         *
         * El backend debe resolver la reserva
         * mediante una operación atómica y
         * timestamp del servidor.
         */

        const result =
            await this.provider
                .reserveUsername({
                    profileId,
                    username,
                    usernameNormalized:
                        normalized
                });

        this.events.emit(
            "registry:result",
            result
        );

        return result;
    }


    /* =====================================================
       CAMBIAR NOMBRE REGISTRADO
       ===================================================== */

    async renameUsername({
        profileId,
        oldUsername,
        newUsername
    }) {
        if (!this.isEnabled()) {
            return {
                ok: false,
                status: "pending",
                reason: "registry-disabled"
            };
        }

        if (
            typeof this.provider
                .renameUsername !==
            "function"
        ) {
            throw new Error(
                "El proveedor no implementa renameUsername()."
            );
        }

        return this.provider
            .renameUsername({
                profileId,

                oldUsernameNormalized:
                    this.normalize(
                        oldUsername
                    ),

                newUsername,

                newUsernameNormalized:
                    this.normalize(
                        newUsername
                    )
            });
    }


    /* =====================================================
       LIBERAR

       Por seguridad, tampoco decidimos esto
       directamente en el cliente.
       ===================================================== */

    async releaseUsername({
        profileId,
        username
    }) {
        if (!this.isEnabled()) {
            return false;
        }

        if (
            typeof this.provider
                .releaseUsername !==
            "function"
        ) {
            return false;
        }

        return this.provider
            .releaseUsername({
                profileId,

                usernameNormalized:
                    this.normalize(
                        username
                    )
            });
    }

}


export const userRegistry =
    new UserRegistry();