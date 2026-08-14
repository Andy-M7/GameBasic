/* =========================================================
   GAMESBASIC
   config/backup/BackupService.js
   ========================================================= */

import {
    APP_CONFIG,
    BACKUP_CONFIG,
    DEFAULT_SETTINGS
} from "../app.config.js";

import { eventBus } from "../core/EventBus.js";
import { storage } from "../storage/StorageManager.js";
import { profileService } from "../profile/ProfileService.js";
import { avatarService } from "../profile/AvatarService.js";

const DIRECTORY_KEY = "backup:directory-handle";

export class BackupService {

    constructor() {
        this.lastBackup = null;
    }

    async init() {
        await storage.init();
        return true;
    }

    /* =====================================================
       CREAR RESPALDO
       ===================================================== */

    async buildBackup() {
        await this.init();

        const profile =
            profileService.getProfile();

        const settings =
            await this.getSettings();

        const avatar =
            await this.readAvatar(profile);

        const chats =
            BACKUP_CONFIG.include.chats
                ? await this.readStore(storage.chats)
                : [];

        const games =
            BACKUP_CONFIG.include.games
                ? await this.readStore(storage.games)
                : [];

        const backup = {
            schemaVersion:
                BACKUP_CONFIG.schemaVersion,

            app:
                APP_CONFIG.name,

            appVersion:
                APP_CONFIG.version,

            createdAt:
                Date.now(),

            profile:
                BACKUP_CONFIG.include.profile
                    ? profile
                    : null,

            settings:
                BACKUP_CONFIG.include.settings
                    ? settings
                    : null,

            avatar:
                BACKUP_CONFIG.include.avatar
                    ? avatar
                    : null,

            chats,
            games
        };

        this.lastBackup =
            backup;

        return backup;
    }

    async createBackup() {
        return this.buildBackup();
    }

    /* =====================================================
       DESCARGAR
       ===================================================== */

    async downloadBackup() {
        const backup =
            await this.buildBackup();

        const blob =
            new Blob(
                [
                    JSON.stringify(
                        backup,
                        null,
                        2
                    )
                ],
                {
                    type:
                        "application/json"
                }
            );

        const url =
            URL.createObjectURL(blob);

        const link =
            document.createElement("a");

        link.href =
            url;

        link.download =
            BACKUP_CONFIG.fileName;

        document.body.appendChild(
            link
        );

        link.click();
        link.remove();

        setTimeout(
            () => {
                URL.revokeObjectURL(
                    url
                );
            },
            1000
        );

        return backup;
    }

    async saveBackup() {
        return this.downloadBackup();
    }

    /* =====================================================
       FILE SYSTEM ACCESS
       ===================================================== */

    isFileSystemAccessSupported() {
        return (
            typeof window !== "undefined" &&
            "showDirectoryPicker" in window
        );
    }

    async chooseDirectory() {
        if (
            !this.isFileSystemAccessSupported()
        ) {
            throw new Error(
                "Este navegador no permite seleccionar una carpeta directamente."
            );
        }

        const handle =
            await window.showDirectoryPicker({
                mode: "readwrite"
            });

        await this.ensurePermission(
            handle
        );

        await storage.metadata.set(
            DIRECTORY_KEY,
            handle
        );

        return handle;
    }

    async getStoredDirectory() {
        try {
            return await storage.metadata.get(
                DIRECTORY_KEY
            );
        }
        catch {
            return null;
        }
    }

    async clearStoredDirectory() {
        try {
            await storage.metadata.delete(
                DIRECTORY_KEY
            );
        }
        catch {}
    }

    async saveToDirectory(
        directoryHandle = null
    ) {
        let directory =
            directoryHandle ||
            await this.getStoredDirectory();

        if (!directory) {
            directory =
                await this.chooseDirectory();
        }

        await this.ensurePermission(
            directory
        );

        const backup =
            await this.buildBackup();

        const fileHandle =
            await directory.getFileHandle(
                BACKUP_CONFIG.fileName,
                {
                    create: true
                }
            );

        const writable =
            await fileHandle.createWritable();

        await writable.write(
            JSON.stringify(
                backup,
                null,
                2
            )
        );

        await writable.close();

        if (
            BACKUP_CONFIG.keepNewestOnly
        ) {
            await this.cleanupOldBackups(
                directory
            );
        }

        return backup;
    }

    async cleanupOldBackups(
        directory
    ) {
        if (!directory?.entries) {
            return;
        }

        try {
            for await (
                const [name, handle]
                of directory.entries()
            ) {
                if (
                    handle.kind !== "file"
                ) {
                    continue;
                }

                if (
                    name ===
                    BACKUP_CONFIG.fileName
                ) {
                    continue;
                }

                const lower =
                    name.toLowerCase();

                if (
                    lower.startsWith("save") &&
                    lower.endsWith(".json")
                ) {
                    await directory
                        .removeEntry(name)
                        .catch(() => {});
                }
            }
        }
        catch {}
    }

    /* =====================================================
       LEER RESPALDO
       ===================================================== */

    async readBackupFile(file) {
        if (!file) {
            throw new Error(
                "Selecciona un archivo de respaldo."
            );
        }

        const text =
            await file.text();

        let data;

        try {
            data =
                JSON.parse(text);
        }
        catch {
            throw new Error(
                "El respaldo no contiene JSON válido."
            );
        }

        this.validateBackup(
            data
        );

        return data;
    }

    validateBackup(data) {
        if (
            !data ||
            typeof data !== "object"
        ) {
            throw new Error(
                "Respaldo inválido."
            );
        }

        if (
            Number(data.schemaVersion) !==
            Number(
                BACKUP_CONFIG.schemaVersion
            )
        ) {
            throw new Error(
                "La versión del respaldo no es compatible."
            );
        }

        if (
            !data.profile ||
            !data.profile.id
        ) {
            throw new Error(
                "El respaldo no contiene un perfil válido."
            );
        }

        return true;
    }

    /* =====================================================
       RESTAURAR
       ===================================================== */

    async restore(input) {
        await this.init();

        const backup =
            input instanceof Blob
                ? await this.readBackupFile(
                    input
                )
                : input;

        this.validateBackup(
            backup
        );

        await storage.profile.clear();
        await storage.avatars.clear();
        await storage.games.clear();
        await storage.chats.clear();
        await storage.pending.clear();

        await this.restoreSettings(
            backup.settings ||
            DEFAULT_SETTINGS
        );

        await storage.profile.set(
            backup.profile.id,
            backup.profile
        );

        storage.setActiveProfileId(
            backup.profile.id
        );

        await profileService.init();

        if (
            backup.avatar?.dataUrl
        ) {
            await this.restoreAvatar(
                backup.avatar
            );
        }

        await this.restoreStore(
            storage.chats,
            backup.chats
        );

        await this.restoreStore(
            storage.games,
            backup.games
        );

        await profileService.init();

        eventBus.emit(
            "backup:restored",
            {
                profile:
                    profileService
                        .getProfile(),

                createdAt:
                    backup.createdAt ||
                    null
            }
        );

        return profileService
            .getProfile();
    }

    async restoreBackup(input) {
        return this.restore(input);
    }

    async restoreFromFile(file) {
        return this.restore(file);
    }

    async importBackup(file) {
        return this.restore(file);
    }

    /* =====================================================
       SETTINGS
       ===================================================== */

    async getSettings() {
        if (
            typeof storage.getSettings ===
            "function"
        ) {
            return storage.getSettings();
        }

        try {
            return await storage.settings.get(
                "settings"
            );
        }
        catch {
            return {
                ...DEFAULT_SETTINGS
            };
        }
    }

    async restoreSettings(settings) {
        const value = {
            ...DEFAULT_SETTINGS,
            ...(settings || {})
        };

        if (
            typeof storage.saveSettings ===
            "function"
        ) {
            return storage.saveSettings(
                value
            );
        }

        if (
            typeof storage.setSettings ===
            "function"
        ) {
            return storage.setSettings(
                value
            );
        }

        await storage.settings.set(
            "settings",
            value
        );

        return value;
    }

    /* =====================================================
       AVATAR
       ===================================================== */

    async readAvatar(profile) {
        if (!profile) {
            return null;
        }

        try {
            const value =
                await avatarService
                    .getAvatar(profile);

            const blob =
                value instanceof Blob
                    ? value
                    : value?.blob;

            if (
                !(blob instanceof Blob)
            ) {
                return null;
            }

            return {
                type:
                    blob.type ||
                    value?.mimeType ||
                    "image/webp",

                dataUrl:
                    await this
                        .blobToDataURL(
                            blob
                        )
            };
        }
        catch {
            return null;
        }
    }

    async restoreAvatar(avatar) {
        const blob =
            this.dataURLToBlob(
                avatar.dataUrl
            );

        const type =
            avatar.type ||
            blob.type ||
            "image/webp";

        const file =
            new File(
                [blob],
                "avatar.webp",
                {
                    type
                }
            );

        await avatarService.saveAvatar(
            file
        );
    }

    /* =====================================================
       STORES
       ===================================================== */

    async readStore(store) {
        if (!store) {
            return [];
        }

        if (
            typeof store.entries ===
            "function"
        ) {
            return await store.entries();
        }

        if (
            typeof store.getAll ===
            "function"
        ) {
            return await store.getAll();
        }

        if (
            typeof store.values ===
            "function"
        ) {
            return await store.values();
        }

        return [];
    }

    async restoreStore(
        store,
        data
    ) {
        if (
            !store ||
            !Array.isArray(data)
        ) {
            return;
        }

        for (
            const item of data
        ) {
            if (
                Array.isArray(item) &&
                item.length >= 2
            ) {
                await store.set(
                    item[0],
                    item[1]
                );
            }
            else if (
                item &&
                typeof item === "object" &&
                "key" in item
            ) {
                await store.set(
                    item.key,
                    item.value
                );
            }
        }
    }

    /* =====================================================
       PERMISOS
       ===================================================== */

    async ensurePermission(handle) {
        if (!handle) {
            throw new Error(
                "Carpeta de respaldo no disponible."
            );
        }

        const options = {
            mode: "readwrite"
        };

        if (
            typeof handle.queryPermission ===
            "function"
        ) {
            const state =
                await handle
                    .queryPermission(
                        options
                    );

            if (
                state === "granted"
            ) {
                return true;
            }
        }

        if (
            typeof handle.requestPermission ===
            "function"
        ) {
            const state =
                await handle
                    .requestPermission(
                        options
                    );

            if (
                state === "granted"
            ) {
                return true;
            }
        }

        throw new Error(
            "No se concedió permiso para usar la carpeta de respaldo."
        );
    }

    /* =====================================================
       CONVERSIÓN
       ===================================================== */

    blobToDataURL(blob) {
        return new Promise(
            (
                resolve,
                reject
            ) => {
                const reader =
                    new FileReader();

                reader.onload =
                    () => {
                        resolve(
                            reader.result
                        );
                    };

                reader.onerror =
                    () => {
                        reject(
                            reader.error ||
                            new Error(
                                "No se pudo leer el avatar."
                            )
                        );
                    };

                reader.readAsDataURL(
                    blob
                );
            }
        );
    }

    dataURLToBlob(dataUrl) {
        const [
            header,
            body
        ] =
            String(dataUrl)
                .split(",");

        if (
            !header ||
            body === undefined
        ) {
            throw new Error(
                "Avatar del respaldo inválido."
            );
        }

        const type =
            header.match(
                /data:([^;]+)/
            )?.[1] ||
            "application/octet-stream";

        const binary =
            header.includes(
                ";base64"
            )
                ? atob(body)
                : decodeURIComponent(
                    body
                );

        const bytes =
            new Uint8Array(
                binary.length
            );

        for (
            let i = 0;
            i < binary.length;
            i++
        ) {
            bytes[i] =
                binary.charCodeAt(i);
        }

        return new Blob(
            [bytes],
            {
                type
            }
        );
    }

}

export const backupService =
    new BackupService();