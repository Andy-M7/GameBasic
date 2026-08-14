/* =========================================================
   GAMESBASIC
   config/profile/ProfileService.js

   Gestión del perfil local.
   ========================================================= */

import {
    PROFILE_CONFIG,
    COINS_CONFIG
} from "../app.config.js";

import {
    generateId,
    cleanUsername,
    normalizeUsername,
    clamp
} from "../core/Utils.js";

import {
    appState
} from "../core/AppState.js";

import {
    eventBus
} from "../core/EventBus.js";

import {
    storage
} from "../storage/StorageManager.js";

export class ProfileService {

    constructor() {
        this.currentProfile = null;
    }

    /* =====================================================
       INICIAR
       ===================================================== */

    async init() {
        const profile =
            await this.loadActiveProfile();

        this.currentProfile =
            profile;

        if (profile) {
            appState.setProfile(
                profile
            );
        }
        else {
            appState.clearProfile();
        }

        return profile;
    }

    /* =====================================================
       VALIDAR NOMBRE
       ===================================================== */

    validateUsername(username) {
        const clean =
            cleanUsername(
                username
            );

        const config =
            PROFILE_CONFIG.username;

        if (
            clean.length <
            config.minLength
        ) {
            throw new Error(
                `El nombre necesita al menos ${config.minLength} caracteres.`
            );
        }

        if (
            clean.length >
            config.maxLength
        ) {
            throw new Error(
                `El nombre puede tener máximo ${config.maxLength} caracteres.`
            );
        }

        if (
            !config.allowedPattern.test(
                clean
            )
        ) {
            throw new Error(
                "El nombre contiene caracteres no permitidos."
            );
        }

        return clean;
    }

    /* =====================================================
       CREAR PERFIL
       ===================================================== */

    async createProfile({
        username,
        permanent = false,
        coins = null
    }) {
        const clean =
            this.validateUsername(
                username
            );

        const existingId =
            storage.getActiveProfileId();

        if (
            existingId &&
            PROFILE_CONFIG.oneProfilePerBrowser
        ) {
            throw new Error(
                "Ya existe un usuario en este navegador."
            );
        }

        const now =
            Date.now();

        const initialCoins =
            coins === null
                ? COINS_CONFIG.initial
                : clamp(
                    Number(coins) || 0,
                    COINS_CONFIG.min,
                    COINS_CONFIG.max
                );

        const internalId =
            generateId(
                PROFILE_CONFIG.userIdPrefix
            );

        const profile = {
            id:
                internalId,

            shortId:
                this.createShortId(
                    internalId
                ),

            username:
                clean,

            usernameNormalized:
                normalizeUsername(
                    clean
                ),

            coins:
                initialCoins,

            avatarKey:
                null,

            permanentRequested:
                Boolean(permanent),

            registryStatus:
                permanent
                    ? "pending"
                    : "temporary",

            createdAt:
                now,

            updatedAt:
                now
        };

        /*
         * Un solo perfil local.
         */
        await storage.profile.clear();

        await storage.profile.set(
            profile.id,
            profile
        );

        storage.setActiveProfileId(
            profile.id
        );

        this.currentProfile =
            profile;

        appState.setProfile(
            profile
        );

        eventBus.emit(
            "profile:created",
            this.cloneProfile(profile)
        );

        return this.cloneProfile(
            profile
        );
    }

    /* =====================================================
       CARGAR PERFIL ACTIVO
       ===================================================== */

    async loadActiveProfile() {
        let profileId =
            storage.getActiveProfileId();

        let profile =
            profileId
                ? await storage.profile.get(profileId)
                : null;

        /* Recuperación defensiva: si localStorage perdió el puntero
           pero IndexedDB conserva el perfil, usamos el más reciente. */
        if (!profile) {
            const profiles =
                await storage.profile.values();

            if (profiles.length) {
                profile = profiles
                    .filter(Boolean)
                    .sort((a, b) =>
                        Number(b.updatedAt || b.createdAt || 0) -
                        Number(a.updatedAt || a.createdAt || 0)
                    )[0] || null;

                if (profile?.id) {
                    profileId = profile.id;
                    storage.setActiveProfileId(profileId);
                }
            }
        }

        if (!profile) {
            storage.setActiveProfileId(null);
            return null;
        }

        let changed = false;

        if (!profile.shortId) {
            profile.shortId = this.createShortId(profile.id);
            changed = true;
        }

        if (!profile.usernameNormalized && profile.username) {
            profile.usernameNormalized = normalizeUsername(profile.username);
            changed = true;
        }

        if (changed) {
            profile.updatedAt = Date.now();
            await storage.profile.set(profile.id, profile);
        }

        return profile;
    }

    /* =====================================================
       CONSULTAR
       ===================================================== */

    getProfile() {
        return this.currentProfile
            ? this.cloneProfile(
                this.currentProfile
            )
            : null;
    }

    /* =====================================================
       GUARDAR
       ===================================================== */

    async saveProfile(profile) {
        if (!profile?.id) {
            throw new Error(
                "Perfil inválido."
            );
        }

        const updated = {
            ...profile,
            shortId:
                profile.shortId ||
                this.createShortId(profile.id),
            updatedAt:
                Date.now()
        };

        await storage.profile.set(
            updated.id,
            updated
        );

        storage.setActiveProfileId(
            updated.id
        );

        this.currentProfile =
            updated;

        appState.setProfile(
            updated
        );

        eventBus.emit(
            "profile:updated",
            this.cloneProfile(updated)
        );

        return this.cloneProfile(
            updated
        );
    }

    /* =====================================================
       CAMBIAR NOMBRE
       ===================================================== */

    async changeUsername(username) {
        const profile =
            this.requireProfile();

        const clean =
            this.validateUsername(
                username
            );

        profile.username =
            clean;

        profile.usernameNormalized =
            normalizeUsername(
                clean
            );

        if (
            profile.permanentRequested
        ) {
            profile.registryStatus =
                "pending";
        }

        return this.saveProfile(
            profile
        );
    }

    /* =====================================================
       SOLICITAR PERFIL PERMANENTE
       ===================================================== */

    async requestPermanent() {
        const profile =
            this.requireProfile();

        profile.permanentRequested =
            true;

        profile.registryStatus =
            "pending";

        return this.saveProfile(
            profile
        );
    }

    /* =====================================================
       ESTADO DEL REGISTRO
       ===================================================== */

    async setRegistryStatus(status) {
        const profile =
            this.requireProfile();

        profile.registryStatus =
            String(status || "temporary");

        return this.saveProfile(
            profile
        );
    }

    /* =====================================================
       MONEDAS
       ===================================================== */

    async setCoins(value) {
        const profile =
            this.requireProfile();

        profile.coins =
            clamp(
                Number(value) || 0,
                COINS_CONFIG.min,
                COINS_CONFIG.max
            );

        const saved =
            await this.saveProfile(
                profile
            );

        eventBus.emit(
            "coins:updated",
            {
                coins:
                    saved.coins
            }
        );

        return saved.coins;
    }

    async addCoins(amount) {
        const profile =
            this.requireProfile();

        return this.setCoins(
            Number(profile.coins || 0) +
            Number(amount || 0)
        );
    }

    /* =====================================================
       AVATAR
       ===================================================== */

    async setAvatarKey(avatarKey) {
        const profile =
            this.requireProfile();

        profile.avatarKey =
            avatarKey || null;

        return this.saveProfile(
            profile
        );
    }

    /* =====================================================
       REEMPLAZAR USUARIO
       ===================================================== */

    async replaceUser({
        username,
        permanent = false
    }) {
        const current =
            this.currentProfile;

        const retainedCoins =
            PROFILE_CONFIG
                .replaceUser
                .keepCoins

                ? Number(
                    current?.coins || 0
                )

                : COINS_CONFIG.initial;

        /*
         * Eliminamos identidad anterior.
         */
        await storage.profile.clear();

        if (
            !PROFILE_CONFIG
                .replaceUser
                .keepAvatar
        ) {
            await storage.avatars.clear();
        }

        if (
            !PROFILE_CONFIG
                .replaceUser
                .keepChats
        ) {
            await storage.chats.clear();
        }

        /*
         * Datos de partidas y pendientes
         * pertenecen al usuario anterior.
         */
        await storage.games.clear();
        await storage.pending.clear();

        storage.setActiveProfileId(
            null
        );

        this.currentProfile =
            null;

        appState.clearProfile();

        const profile =
            await this.createProfile({
                username,
                permanent,
                coins:
                    retainedCoins
            });

        eventBus.emit(
            "profile:replaced",
            this.cloneProfile(profile)
        );

        return profile;
    }

    /* =====================================================
       ID CORTO VISIBLE
       El ID largo sigue siendo la identidad interna.
       ===================================================== */

    createShortId(internalId) {
        const source = String(internalId || "")
            .replace(/[^A-Za-z0-9]/g, "")
            .toUpperCase();

        const tail =
            source.slice(-6).padStart(6, "0");

        return `${PROFILE_CONFIG.shortIdPrefix || "GB"}-${tail}`;
    }

    /* =====================================================
       PERFIL OBLIGATORIO
       ===================================================== */

    requireProfile() {
        if (!this.currentProfile) {
            throw new Error(
                "No existe un usuario activo."
            );
        }

        return {
            ...this.currentProfile
        };
    }

    /* =====================================================
       COPIA
       ===================================================== */

    cloneProfile(profile) {
        return profile
            ? { ...profile }
            : null;
    }

}

/* =========================================================
   INSTANCIA GLOBAL
   ========================================================= */

export const profileService =
    new ProfileService();
