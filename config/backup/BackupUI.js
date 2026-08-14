/* =========================================================
   GAMESBASIC
   Archivo: config/backup/BackupUI.js

   Interfaz principal de backup.
   ========================================================= */

import {
    BACKUP_CONFIG
}
from "../app.config.js";

import {
    formatDate,
    escapeHTML
}
from "../core/Utils.js";

import {
    eventBus
}
from "../core/EventBus.js";

import {
    modal
}
from "../ui/Modal.js";

import {
    toast
}
from "../ui/Toast.js";

import {
    profileService
}
from "../profile/ProfileService.js";

import {
    backupService
}
from "./BackupService.js";


export class BackupUI {

    constructor() {

        this.initialized =
            false;

        this.pendingRestore =
            null;

    }


    /* =====================================================
       INICIAR
       ===================================================== */

    init() {

        if (
            this.initialized
        ) {

            return;

        }


        eventBus.on(
            "ui:open-backup",
            () => {

                this.open();

            }
        );


        eventBus.on(
            "ui:open-backup-restore",
            () => {

                this.openRestore();

            }
        );


        this.initialized =
            true;

    }


    /* =====================================================
       MENÚ BACKUP
       ===================================================== */

    open() {

        if (
            !profileService.getProfile()
        ) {

            this.openRestore();

            return;

        }


        const meta =
            backupService
                .getLastBackupMeta();


        const lastBackup =
            meta?.savedAt

                ? formatDate(
                    meta.savedAt
                )

                : "Sin copia";


        const folderSupport =
            backupService
                .supportsDirectoryAccess();


        modal.open({

            id:
                "backup-menu",

            title:
                "Copia de seguridad",

            body: `

                <div class="backup-info">

                    ${this.infoRow(
                        "Carpeta",
                        BACKUP_CONFIG.folderName
                    )}

                    ${this.infoRow(
                        "Archivo",
                        BACKUP_CONFIG.fileName
                    )}

                    ${this.infoRow(
                        "Última copia",
                        lastBackup
                    )}

                </div>


                <div
                    id="backupStatus"
                    class="status-message hidden"
                    style="margin-bottom:10px"
                ></div>


                ${
                    folderSupport

                        ? `

                            <button
                                id="backupSaveFolder"
                                class="
                                    button
                                    button--primary
                                    button--large
                                "
                                type="button"
                            >
                                💾 Guardar en carpeta
                            </button>

                        `

                        : ""
                }


                <button
                    id="backupDownload"
                    class="
                        button
                        button--secondary
                        button--large
                    "
                    type="button"
                >
                    ⬇ Descargar save.json
                </button>


                <button
                    id="backupRestore"
                    class="
                        button
                        button--secondary
                        button--large
                    "
                    type="button"
                >
                    ♻ Restaurar copia
                </button>

            `

        });


        document
            .getElementById(
                "backupSaveFolder"
            )
            ?.addEventListener(
                "click",
                () => this.saveFolder()
            );


        document
            .getElementById(
                "backupDownload"
            )
            ?.addEventListener(
                "click",
                () => this.download()
            );


        document
            .getElementById(
                "backupRestore"
            )
            ?.addEventListener(
                "click",
                () => this.openRestore()
            );

    }


    /* =====================================================
       RESTAURAR
       ===================================================== */

    openRestore() {

        const folderSupport =
            backupService
                .supportsDirectoryAccess();


        modal.open({

            id:
                "backup-restore",

            title:
                "Recuperar copia",

            body: `

                <p class="modal__text">

                    Selecciona una copia de GamesBasic.

                </p>


                ${
                    folderSupport

                        ? `

                            <button
                                id="restoreFromFolder"
                                class="
                                    button
                                    button--primary
                                    button--large
                                "
                                type="button"
                            >
                                📁 Buscar carpeta GamesBasic
                            </button>

                        `

                        : ""
                }


                <button
                    id="restoreFromFile"
                    class="
                        button
                        button--secondary
                        button--large
                    "
                    type="button"
                >
                    📄 Seleccionar save.json
                </button>


                <input
                    id="restoreFileInput"
                    type="file"
                    accept=".json,application/json"
                    hidden
                >


                <div
                    id="backupStatus"
                    class="status-message hidden"
                    style="margin-top:10px"
                ></div>

            `

        });


        document
            .getElementById(
                "restoreFromFolder"
            )
            ?.addEventListener(
                "click",
                () => this.restoreFolder()
            );


        const input =
            document.getElementById(
                "restoreFileInput"
            );


        document
            .getElementById(
                "restoreFromFile"
            )
            ?.addEventListener(
                "click",
                () => input?.click()
            );


        if (input) {

            input.onchange =
                async () => {

                    const file =
                        input.files?.[0];


                    if (file) {

                        await this.restoreFile(
                            file
                        );

                    }

                };

        }

    }


    /* =====================================================
       GUARDAR
       ===================================================== */

    async saveFolder() {

        this.status(
            "Guardando..."
        );


        try {

            await backupService
                .saveToDirectory();


            this.status(
                "Copia guardada correctamente.",
                "success"
            );


            toast.success(
                "Copia guardada."
            );

        }
        catch (error) {

            this.status(
                error.message,
                "error"
            );

        }

    }


    /* =====================================================
       DESCARGAR
       ===================================================== */

    async download() {

        this.status(
            "Preparando save.json..."
        );


        try {

            await backupService
                .downloadBackup();


            this.status(
                "Archivo preparado.",
                "success"
            );


            toast.success(
                "save.json preparado."
            );

        }
        catch (error) {

            this.status(
                error.message,
                "error"
            );

        }

    }


    /* =====================================================
       RESTAURAR CARPETA
       ===================================================== */

    async restoreFolder() {

        this.status(
            "Buscando copia..."
        );


        try {

            const data =
                await backupService
                    .readFromDirectory();


            this.confirm(
                data
            );

        }
        catch (error) {

            this.status(
                error.message,
                "error"
            );

        }

    }


    /* =====================================================
       RESTAURAR ARCHIVO
       ===================================================== */

    async restoreFile(
        file
    ) {

        this.status(
            "Leyendo copia..."
        );


        try {

            const data =
                await backupService
                    .readBackupFile(
                        file
                    );


            this.confirm(
                data
            );

        }
        catch (error) {

            this.status(
                error.message,
                "error"
            );

        }

    }


    /* =====================================================
       CONFIRMAR
       ===================================================== */

    confirm(
        data
    ) {

        this.pendingRestore =
            data;


        modal.open({

            id:
                "backup-confirm",

            title:
                "Confirmar restauración",

            body: `

                <div class="confirmation">

                    <div class="confirmation__icon">
                        ♻️
                    </div>


                    <h3 class="confirmation__title">
                        Restaurar jugador
                    </h3>


                    <p class="confirmation__text">

                        El usuario actual de este navegador
                        será reemplazado.

                    </p>

                </div>


                <div class="restore-preview">

                    ${this.restoreRow(
                        "Usuario",
                        data.profile.username
                    )}

                    ${this.restoreRow(
                        "Monedas",
                        data.profile.coins || 0
                    )}

                    ${this.restoreRow(
                        "Fecha",
                        formatDate(
                            data.savedAt
                        )
                    )}

                </div>


                <div
                    id="restoreStatus"
                    class="status-message hidden"
                    style="margin-top:10px"
                ></div>

            `,

            footer: `

                <button
                    id="cancelRestore"
                    class="button button--secondary"
                    type="button"
                >
                    Cancelar
                </button>


                <button
                    id="confirmRestore"
                    class="button button--danger"
                    type="button"
                >
                    Restaurar
                </button>

            `

        });


        document
            .getElementById(
                "cancelRestore"
            )
            .onclick =
            () => {

                this.pendingRestore =
                    null;

                modal.close();

            };


        document
            .getElementById(
                "confirmRestore"
            )
            .onclick =
            () => this.executeRestore();

    }


    /* =====================================================
       EJECUTAR
       ===================================================== */

    async executeRestore() {

        if (
            !this.pendingRestore
        ) {

            return;

        }


        const button =
            document.getElementById(
                "confirmRestore"
            );


        if (button) {

            button.disabled =
                true;

        }


        this.restoreStatus(
            "Restaurando..."
        );


        try {

            await backupService
                .restore(
                    this.pendingRestore
                );


            this.pendingRestore =
                null;


            this.restoreStatus(
                "Copia restaurada.",
                "success"
            );


            toast.success(
                "Jugador recuperado."
            );


            setTimeout(
                () => {

                    window.location.reload();

                },
                700
            );

        }
        catch (error) {

            if (button) {

                button.disabled =
                    false;

            }


            this.restoreStatus(
                error.message,
                "error"
            );

        }

    }


    /* =====================================================
       COMPONENTES PEQUEÑOS
       ===================================================== */

    infoRow(
        label,
        value
    ) {

        return `

            <div class="backup-info__row">

                <span class="backup-info__label">
                    ${escapeHTML(label)}
                </span>

                <strong class="backup-info__value">
                    ${escapeHTML(value)}
                </strong>

            </div>

        `;

    }


    restoreRow(
        label,
        value
    ) {

        return `

            <div class="restore-preview__row">

                <span class="restore-preview__label">
                    ${escapeHTML(label)}
                </span>

                <strong class="restore-preview__value">
                    ${escapeHTML(value)}
                </strong>

            </div>

        `;

    }


    /* =====================================================
       MENSAJES
       ===================================================== */

    status(
        message,
        type = ""
    ) {

        this.applyStatus(
            "backupStatus",
            message,
            type
        );

    }


    restoreStatus(
        message,
        type = ""
    ) {

        this.applyStatus(
            "restoreStatus",
            message,
            type
        );

    }


    applyStatus(
        id,
        message,
        type
    ) {

        const element =
            document.getElementById(
                id
            );


        if (!element) {

            return;

        }


        element.textContent =
            String(message);


        element.className =
            "status-message";


        if (type) {

            element.classList.add(
                `status-message--${type}`
            );

        }


        element.classList.remove(
            "hidden"
        );

    }

}


/* =========================================================
   INSTANCIA
   ========================================================= */

export const backupUI =
    new BackupUI();