/* =========================================================
   GAMESBASIC
   Archivo: config/ui/Toast.js

   Notificaciones rápidas globales.
   ========================================================= */

import {
    eventBus
}
from "../core/EventBus.js";


export class Toast {

    constructor({
        rootId = "toastRoot",
        defaultDuration = 3200,
        maxVisible = 4
    } = {}) {

        this.root =
            document.getElementById(
                rootId
            );


        this.defaultDuration =
            defaultDuration;


        this.maxVisible =
            maxVisible;

    }


    /* =====================================================
       MOSTRAR
       ===================================================== */

    show(
        message,
        type = "info",
        duration = this.defaultDuration
    ) {

        if (
            !this.root
            ||
            !message
        ) {

            return null;

        }


        const element =
            document.createElement(
                "div"
            );


        element.className =
            "toast";


        if (
            type
            &&
            type !== "info"
        ) {

            element.classList.add(
                `toast--${type}`
            );

        }


        element.textContent =
            String(message);


        this.root.appendChild(
            element
        );


        this.trim();


        const timer =
            setTimeout(
                () => {

                    this.remove(
                        element
                    );

                },
                Math.max(
                    800,
                    Number(duration)
                    ||
                    this.defaultDuration
                )
            );


        element.onclick =
            () => {

                clearTimeout(
                    timer
                );


                this.remove(
                    element
                );

            };


        return element;

    }


    /* =====================================================
       ATAJOS
       ===================================================== */

    success(
        message,
        duration
    ) {

        return this.show(
            message,
            "success",
            duration
        );

    }


    warning(
        message,
        duration
    ) {

        return this.show(
            message,
            "warning",
            duration
        );

    }


    error(
        message,
        duration
    ) {

        return this.show(
            message,
            "error",
            duration
        );

    }


    info(
        message,
        duration
    ) {

        return this.show(
            message,
            "info",
            duration
        );

    }


    /* =====================================================
       ELIMINAR
       ===================================================== */

    remove(
        element
    ) {

        if (
            !element
            ||
            !element.parentNode
        ) {

            return;

        }


        element.remove();

    }


    /* =====================================================
       LIMITAR CANTIDAD
       ===================================================== */

    trim() {

        if (!this.root) {

            return;

        }


        const items =
            [
                ...this.root.children
            ];


        while (
            items.length
            >
            this.maxVisible
        ) {

            const oldest =
                items.shift();


            oldest?.remove();

        }

    }


    /* =====================================================
       LIMPIAR TODO
       ===================================================== */

    clear() {

        if (this.root) {

            this.root.innerHTML =
                "";

        }

    }

}


/* =========================================================
   INSTANCIA GLOBAL
   ========================================================= */

export const toast =
    new Toast();


/* =========================================================
   EVENTO GLOBAL

   Cualquier módulo puede hacer:

   eventBus.emit(
       "ui:toast",
       {
           type: "success",
           message: "Guardado"
       }
   );
   ========================================================= */

eventBus.on(
    "ui:toast",
    payload => {

        if (!payload) {

            return;

        }


        toast.show(
            payload.message,
            payload.type || "info",
            payload.duration
        );

    }
);