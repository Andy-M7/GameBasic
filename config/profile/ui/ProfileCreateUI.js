/* =========================================================
   GAMESBASIC
   config/profile/ui/ProfileCreateUI.js

   Pantalla para crear el jugador local.
   ========================================================= */

import { eventBus } from "../../core/EventBus.js";
import { profileService } from "../ProfileService.js";
import { PROFILE_CONFIG } from "../../app.config.js";

export class ProfileCreateUI {

    constructor() {
        this.container = null;
        this.form = null;
        this.input = null;
        this.submitButton = null;
        this.message = null;

        this.rendered = false;
        this.busy = false;
    }


    /* =====================================================
       MOSTRAR
       ===================================================== */

    show(container) {
        if (!container) {
            console.error(
                "ProfileCreateUI: no existe profileView."
            );
            return;
        }

        this.container = container;

        this.container.classList.remove(
            "hidden"
        );

        if (!this.rendered) {
            this.render();
        }

        requestAnimationFrame(() => {
            this.input?.focus();
        });
    }


    /* =====================================================
       OCULTAR
       ===================================================== */

    hide() {
        this.container?.classList.add(
            "hidden"
        );
    }


    /* =====================================================
       RENDER
       ===================================================== */

    render() {
        if (!this.container) {
            return;
        }

        this.container.innerHTML = `
            <section class="profile-create">

                <div class="profile-create__card">

                    <div class="profile-create__icon">
                        🎮
                    </div>

                    <h1 class="profile-create__title">
                        Crear jugador
                    </h1>

                    <p class="profile-create__text">
                        Elige el nombre que usarás en GamesBasic.
                    </p>

                    <form
                        id="profileCreateForm"
                        class="profile-create__form"
                        autocomplete="off"
                    >

                        <label
                            class="profile-create__label"
                            for="profileUsername"
                        >
                            Nombre
                        </label>

                        <input
                            id="profileUsername"
                            class="input profile-create__input"
                            type="text"
                            minlength="${PROFILE_CONFIG.username.minLength}"
                            maxlength="${PROFILE_CONFIG.username.maxLength}"
                            placeholder="Tu nombre"
                            autocomplete="off"
                            required
                        >

                        <div
                            id="profileCreateMessage"
                            class="profile-create__message"
                            aria-live="polite"
                        ></div>

                        <button
                            id="profileCreateButton"
                            class="button button--primary"
                            type="submit"
                        >
                            Entrar a GamesBasic
                        </button>

                    </form>

                    <p class="profile-create__note">
                        Tu perfil se guarda en este navegador.
                    </p>

                </div>

            </section>
        `;

        this.form =
            this.container.querySelector(
                "#profileCreateForm"
            );

        this.input =
            this.container.querySelector(
                "#profileUsername"
            );

        this.submitButton =
            this.container.querySelector(
                "#profileCreateButton"
            );

        this.message =
            this.container.querySelector(
                "#profileCreateMessage"
            );

        this.bind();

        this.rendered = true;
    }


    /* =====================================================
       EVENTOS
       ===================================================== */

    bind() {
        this.form?.addEventListener(
            "submit",
            event => {
                event.preventDefault();

                this.create();
            }
        );

        this.input?.addEventListener(
            "input",
            () => {
                this.setMessage("");
            }
        );
    }


    /* =====================================================
       CREAR
       ===================================================== */

    async create() {
        if (this.busy) {
            return;
        }

        const username =
            this.input?.value?.trim() || "";

        if (!username) {
            this.setMessage(
                "Escribe un nombre.",
                "error"
            );

            return;
        }

        this.setBusy(true);
        this.setMessage("");

        try {
            const profile =
                await profileService
                    .createProfile({
                        username,
                        permanent: false
                    });

            this.hide();

            /*
             * profileService ya emite:
             * profile:created
             *
             * Este evento indica al coordinador
             * que puede abrir el menú principal.
             */
            eventBus.emit(
                "profile:ui-ready",
                profile
            );

        }
        catch (error) {
            console.error(
                "Error creando jugador:",
                error
            );

            this.setMessage(
                error?.message ||
                "No se pudo crear el jugador.",
                "error"
            );
        }
        finally {
            this.setBusy(false);
        }
    }


    /* =====================================================
       MENSAJE
       ===================================================== */

    setMessage(
        text,
        type = "info"
    ) {
        if (!this.message) {
            return;
        }

        this.message.textContent =
            text || "";

        this.message.dataset.type =
            type;

        this.message.classList.toggle(
            "hidden",
            !text
        );
    }


    /* =====================================================
       BLOQUEO
       ===================================================== */

    setBusy(busy) {
        this.busy =
            Boolean(busy);

        if (this.input) {
            this.input.disabled =
                this.busy;
        }

        if (this.submitButton) {
            this.submitButton.disabled =
                this.busy;

            this.submitButton.textContent =
                this.busy
                    ? "Creando..."
                    : "Entrar a GamesBasic";
        }
    }

}


/* =========================================================
   INSTANCIA
   ========================================================= */

export const profileCreateUI =
    new ProfileCreateUI();