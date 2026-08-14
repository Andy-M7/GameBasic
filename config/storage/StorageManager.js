import { APP_CONFIG, DATABASE_CONFIG, STORAGE_KEYS, DEFAULT_SETTINGS, STORAGE_LIMITS_CONFIG } from "../app.config.js";
import { createInstallationId, safeJSONParse, mergeObjects } from "../core/Utils.js";
import { appState } from "../core/AppState.js";
import { eventBus } from "../core/EventBus.js";
import { database } from "./Database.js";
import { BaseStore } from "./BaseStore.js";

export class StorageManager {
    constructor() {
        this.initialized = false;
        this.maintenanceScheduled = false;
        this.profile = new BaseStore("profile");
        this.settings = new BaseStore("settings");
        this.avatars = new BaseStore("avatars");
        this.games = new BaseStore("games");
        this.chats = new BaseStore("chats");
        this.assets = new BaseStore("assets");
        this.metadata = new BaseStore("metadata");
        this.pending = new BaseStore("pending");
    }

    async init() {
        if (this.initialized) return true;
        await database.open();
        const installationId = this.getOrCreateInstallationId();
        appState.set("installationId", installationId);
        this.syncVersions();
        await this.loadSettings();
        this.initialized = true;
        this.scheduleMaintenance();
        eventBus.emit("storage:ready", { installationId });
        return true;
    }

    getOrCreateInstallationId() {
        let id = localStorage.getItem(STORAGE_KEYS.installationId);
        if (!id) { id = createInstallationId(); localStorage.setItem(STORAGE_KEYS.installationId, id); }
        return id;
    }

    getInstallationId() { return localStorage.getItem(STORAGE_KEYS.installationId) || null; }
    syncVersions() {
        localStorage.setItem(STORAGE_KEYS.schemaVersion, String(APP_CONFIG.schemaVersion));
        localStorage.setItem(STORAGE_KEYS.appVersion, APP_CONFIG.version);
    }

    async loadSettings() {
        let saved = await this.settings.get("global");
        if (!saved) saved = safeJSONParse(localStorage.getItem(STORAGE_KEYS.settings), null) || {};
        /* V1/V1.1 no tenía uiLayout y usaba system por defecto.
           Migramos ese valor al Clásico V1 para evitar cambios de color inesperados. */
        if (saved && !saved.uiLayout && saved.theme === "system") saved = { ...saved, theme: "dark" };
        const merged = mergeObjects(DEFAULT_SETTINGS, saved || {});
        await this.settings.set("global", merged);
        localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(merged));
        appState.setSettings(merged);
        return merged;
    }

    async saveSettings(settings) {
        const merged = mergeObjects(DEFAULT_SETTINGS, settings || {});
        await this.settings.set("global", merged);
        localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(merged));
        appState.setSettings(merged);
        eventBus.emit("settings:saved", merged);
        return merged;
    }

    setActiveProfileId(profileId) {
        if (!profileId) localStorage.removeItem(STORAGE_KEYS.activeProfile);
        else localStorage.setItem(STORAGE_KEYS.activeProfile, profileId);
    }
    getActiveProfileId() { return localStorage.getItem(STORAGE_KEYS.activeProfile) || null; }
    async setMetadata(key, value) { return this.metadata.set(key, value); }
    async getMetadata(key) { return this.metadata.get(key); }

    scheduleMaintenance() {
        if (this.maintenanceScheduled) return;
        this.maintenanceScheduled = true;
        const run = async () => {
            try {
                await this.compactData();
                await this.updateStorageEstimate();
                await this.requestPersistence();
            } catch (error) {
                console.warn("Mantenimiento de almacenamiento:", error);
            } finally {
                this.maintenanceScheduled = false;
            }
        };
        if ("requestIdleCallback" in window) requestIdleCallback(() => run(), { timeout: 3500 });
        else setTimeout(run, STORAGE_LIMITS_CONFIG.maintenanceDelayMs);
    }

    async compactData() {
        const chatEntries = await this.chats.entries();
        const chatUpdates = [];
        for (const [key, value] of chatEntries) {
            if (String(key).startsWith("personal:thread:") && Array.isArray(value) && value.length > STORAGE_LIMITS_CONFIG.maxPersonalMessagesPerFriend) {
                chatUpdates.push([key, value.slice(-STORAGE_LIMITS_CONFIG.maxPersonalMessagesPerFriend)]);
            }
            if (String(key).startsWith("personal:friends:") && Array.isArray(value) && value.length > STORAGE_LIMITS_CONFIG.maxFriends) {
                chatUpdates.push([key, value.slice(-STORAGE_LIMITS_CONFIG.maxFriends)]);
            }
        }
        if (chatUpdates.length) await this.chats.setMany(chatUpdates);

        const gameEntries = await this.games.entries();
        const receipts = gameEntries
            .filter(([key]) => String(key).startsWith("loteria:reward:"))
            .sort((a, b) => Number(b[1]?.rewardedAt || 0) - Number(a[1]?.rewardedAt || 0));
        const oldKeys = receipts.slice(STORAGE_LIMITS_CONFIG.maxRewardReceipts).map(([key]) => key);
        if (oldKeys.length) await this.games.deleteMany(oldKeys);
        eventBus.emit("storage:compacted", { chats: chatUpdates.length, rewardsRemoved: oldKeys.length });
    }

    async updateStorageEstimate() {
        if (!navigator.storage?.estimate) return { used: 0, quota: 0 };
        try {
            const estimate = await navigator.storage.estimate();
            const used = Number(estimate.usage) || 0;
            const quota = Number(estimate.quota) || 0;
            appState.merge("storage", { used, quota });
            eventBus.emit("storage:estimate", { used, quota });
            return { used, quota };
        } catch { return { used: 0, quota: 0 }; }
    }

    async requestPersistence() {
        if (!navigator.storage) return false;
        try {
            let persistent = navigator.storage.persisted ? await navigator.storage.persisted() : false;
            if (!persistent && navigator.storage.persist) persistent = await navigator.storage.persist();
            appState.set("storage.persistent", persistent);
            return persistent;
        } catch { return false; }
    }

    async clearAssetCache() { await this.assets.clear(); this.scheduleMaintenance(); eventBus.emit("storage:assets-cleared"); return true; }
    async clearPending() { await this.pending.clear(); eventBus.emit("storage:pending-cleared"); return true; }
    async clearTemporaryData() { await this.pending.clear(); this.scheduleMaintenance(); eventBus.emit("storage:temporary-cleared"); return true; }

    async resetAll() {
        database.close();
        await database.deleteDatabase();
        for (const key of Object.values(STORAGE_KEYS)) localStorage.removeItem(key);
        this.initialized = false;
        eventBus.emit("storage:reset");
        return true;
    }

    async getInfo() {
        const estimate = await this.updateStorageEstimate();
        return {
            database: DATABASE_CONFIG.name,
            version: DATABASE_CONFIG.version,
            installationId: this.getInstallationId(),
            activeProfile: this.getActiveProfileId(),
            used: estimate.used,
            quota: estimate.quota,
            persistent: appState.get("storage.persistent")
        };
    }
}

export const storage = new StorageManager();
