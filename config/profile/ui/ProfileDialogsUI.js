/* =========================================================
   GAMESBASIC
   Archivo: config/profile/ui/ProfileDialogsUI.js
   ========================================================= */

import {
    escapeHTML
}
from "../../core/Utils.js";

import {
    eventBus
}
from "../../core/EventBus.js";

import {
    modal
}
from "../../ui/Modal.js";

import {
    toast
}
from "../../ui/Toast.js";

import {
    profileService
}
from "../ProfileService.js";


export class ProfileDialogsUI {

    constructor() {

        this.initialized =
            false;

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
            "profile:open-username-dialog",
            () => {

                this.openUsername();

            }
        );


        eventBus.on(
            "profile:open-replace-dialog",
            () => {

                this.openReplace();

            }
        );


        this.initialized =
            true;

    }


    /* =====================================================
       CAMBIAR NOMBRE
       ===================================================== */

    openUsername() {

        const profile =
            profileService.getProfile();


        if (!profile) {

            return;

        }


        modal.open({

            id:
                "change-username",

            title:
                "Cambiar nombre",

            body: `

                <div class="form-group">

                    <label
                        for="newUsernameInput"
                        class="form-label"
                    >
                        Nuevo nombre
                    </label>


                    <input
                        id="newUsernameInput"
                        class="form-input"
                        maxlength="20"
                        autocomplete="off"
                        value="${escapeHTML(
                            profile.username
                        )}"
                    >

                </div>


                <div
                    id="usernameDialogMessage"
                    class="status-message hidden"
                ></div>

            `,

            footer: `

                <button
                    id="cancelUsername"
                    class="
                        button
                        button--secondary
                    "
                    type="button"
                >
                    Cancelar
                </button>


                <button
                    id="saveUsername"
                    class="
                        button
                        button--primary
                    "
                    type="button"
                >
                    Guardar
                </button>

            `

        });


        document
            .getElementById(
                "cancelUsername"
            )
            .onclick =
            () => modal.close();


        document
            .getElementById(
                "saveUsername"
            )
            .onclick =
            () => this.saveUsername();

    }


    /* =====================================================
       GUARDAR NOMBRE
       ===================================================== */

    async saveUsername() {

        const button =
            document.getElementById(
                "saveUsername"
            );


        button.disabled =
            true;


        try {

            await profileService
                .changeUsername(

                    document
                        .getElementById(
                            "newUsernameInput"
                        )
                        .value

                );


            modal.close();


            eventBus.emit(
                "profile:panel-open"
            );


            toast.success(
                "Nombre actualizado."
            );

        }
        catch (error) {

            button.disabled =
                false;


            this.showMessage(
                "usernameDialogMessage",
                error.message
            );

        }

    }


    /* =====================================================
       REEMPLAZAR
       ===================================================== */

    openReplace() {

        modal.open({

            id:
                "replace-user",

            title:
                "Reemplazar usuario",

            body: `

                <div class="warning-box">

                    <strong class="warning-box__title">
                        Se reemplazará el usuario actual
                    </strong>


                    <p>
                        Se eliminarán el avatar,
                        conversaciones y datos
                        de las partidas actuales.
                    </p>


                    <p>
                        Las monedas y configuración
                        se conservarán.
                    </p>

                </div>


                <div class="form-group">

                    <label
                        for="replaceUsername"
                        class="form-label"
                    >
                        Nuevo usuario
                    </label>


                    <input
                        id="replaceUsername"
                        class="form-input"
                        maxlength="20"
                        autocomplete="off"
                        placeholder="Nuevo nombre"
                    >

                </div>


                <label class="option-row">

                    <input
                        id="replacePermanent"
                        class="option-row__input"
                        type="checkbox"
                    >


                    <span class="option-row__content">

                        <strong class="option-row__title">
                            Guardar permanentemente
                        </strong>

                    </span>

                </label>


                <div
                    id="replaceDialogMessage"
                    class="status-message hidden"
                ></div>

            `,

            footer: `

                <button
                    id="cancelReplace"
                    class="
                        button
                        button--secondary
                    "
                    type="button"
                >
                    Cancelar
                </button>


                <button
                    id="confirmReplace"
                    class="
                        button
                        button--danger
                    "
                    type="button"
                >
                    Reemplazar
                </button>

            `

        });


        document
            .getElementById(
                "cancelReplace"
            )
            .onclick =
            () => modal.close();


        document
            .getElementById(
                "confirmReplace"
            )
            .onclick =
            () => this.replaceUser();

    }


    /* =====================================================
       EJECUTAR REEMPLAZO
       ===================================================== */

    async replaceUser() {

        const button =
            document.getElementById(
                "confirmReplace"
            );


        button.disabled =
            true;


        try {

            await profileService
                .replaceUser({

                    username:

                        document
                            .getElementById(
                                "replaceUsername"
                            )
                            .value,

                    permanent:

                        document
                            .getElementById(
                                "replacePermanent"
                            )
                            .checked

                });


            modal.close();


            toast.success(
                "Usuario reemplazado."
            );


            eventBus.emit(
                "profile:ui-ready"
            );

        }
        catch (error) {

            button.disabled =
                false;


            this.showMessage(
                "replaceDialogMessage",
                error.message
            );

        }

    }


    /* =====================================================
       MENSAJE
       ===================================================== */

    showMessage(
        elementId,
        message
    ) {

        const element =
            document.getElementById(
                elementId
            );


        if (!element) {

            return;

        }


        element.textContent =
            String(message);


        element.className =
            "status-message status-message--error";


        element.classList.remove(
            "hidden"
        );

    }

}


export const profileDialogsUI =
    new ProfileDialogsUI();