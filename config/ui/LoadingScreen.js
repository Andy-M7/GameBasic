/* =========================================================
   GAMESBASIC
   Archivo: config/ui/LoadingScreen.js

   Control de pantalla de carga.
   ========================================================= */

export class LoadingScreen {

    constructor() {

        this.screen =
            document.getElementById(
                "loadingScreen"
            );


        this.text =
            document.getElementById(
                "loadingText"
            );


        this.bar =
            document.getElementById(
                "loadingProgressBar"
            );


        this.appContent =
            document.getElementById(
                "appContent"
            );


        this.progress =
            0;

    }


    /* =====================================================
       MOSTRAR
       ===================================================== */

    show(
        message = "Preparando GamesBasic..."
    ) {

        if (
            this.text
        ) {

            this.text.textContent =
                message;

        }


        if (
            this.screen
        ) {

            this.screen.classList.remove(
                "hidden"
            );

        }


        if (
            this.appContent
        ) {

            this.appContent.classList.add(
                "hidden"
            );

        }

    }


    /* =====================================================
       TEXTO
       ===================================================== */

    setText(
        message
    ) {

        if (
            this.text
        ) {

            this.text.textContent =
                String(message);

        }

    }


    /* =====================================================
       PROGRESO
       ===================================================== */

    setProgress(
        value
    ) {

        const progress =
            Math.max(
                0,
                Math.min(
                    100,
                    Number(value)
                    ||
                    0
                )
            );


        this.progress =
            progress;


        if (
            this.bar
        ) {

            this.bar.style.width =
                `${progress}%`;

        }


        return progress;

    }


    /* =====================================================
       AUMENTAR
       ===================================================== */

    advance(
        amount = 10,
        message = null
    ) {

        const next =
            this.progress
            +
            Number(amount || 0);


        this.setProgress(
            next
        );


        if (
            message
        ) {

            this.setText(
                message
            );

        }


        return this.progress;

    }


    /* =====================================================
       COMPLETAR
       ===================================================== */

    async complete(
        message = "Listo"
    ) {

        this.setText(
            message
        );


        this.setProgress(
            100
        );


        await new Promise(
            resolve => {

                setTimeout(
                    resolve,
                    180
                );

            }
        );


        this.hide();

    }


    /* =====================================================
       OCULTAR
       ===================================================== */

    hide() {

        if (
            this.screen
        ) {

            this.screen.classList.add(
                "hidden"
            );

        }


        if (
            this.appContent
        ) {

            this.appContent.classList.remove(
                "hidden"
            );

        }

    }


    /* =====================================================
       REINICIAR
       ===================================================== */

    reset() {

        this.progress =
            0;


        this.setProgress(
            0
        );


        this.setText(
            "Preparando GamesBasic..."
        );

    }

}


/* =========================================================
   INSTANCIA GLOBAL
   ========================================================= */

export const loadingScreen =
    new LoadingScreen();