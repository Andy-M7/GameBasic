/* =========================================================
   GAMESBASIC
   Archivo: config/core/EventBus.js

   Bus de eventos interno.
   ========================================================= */


export class EventBus {

    constructor() {

        this.listeners =
            new Map();

    }


    /* =====================================================
       ESCUCHAR
       ===================================================== */

    on(
        eventName,
        callback
    ) {

        if (
            typeof callback
            !== "function"
        ) {

            throw new TypeError(
                "El listener debe ser una función."
            );

        }


        if (
            !this.listeners.has(
                eventName
            )
        ) {

            this.listeners.set(
                eventName,
                new Set()
            );

        }


        this.listeners
            .get(eventName)
            .add(callback);


        return () => {

            this.off(
                eventName,
                callback
            );

        };

    }


    /* =====================================================
       ESCUCHAR UNA VEZ
       ===================================================== */

    once(
        eventName,
        callback
    ) {

        const unsubscribe =
            this.on(
                eventName,
                data => {

                    unsubscribe();

                    callback(
                        data
                    );

                }
            );


        return unsubscribe;

    }


    /* =====================================================
       DEJAR DE ESCUCHAR
       ===================================================== */

    off(
        eventName,
        callback
    ) {

        const eventListeners =
            this.listeners.get(
                eventName
            );


        if (!eventListeners) {

            return false;

        }


        const removed =
            eventListeners.delete(
                callback
            );


        if (
            eventListeners.size
            === 0
        ) {

            this.listeners.delete(
                eventName
            );

        }


        return removed;

    }


    /* =====================================================
       EMITIR
       ===================================================== */

    emit(
        eventName,
        payload = null
    ) {

        const eventListeners =
            this.listeners.get(
                eventName
            );


        if (!eventListeners) {

            return;

        }


        for (
            const callback
            of [...eventListeners]
        ) {

            try {

                callback(
                    payload
                );

            }
            catch (error) {

                console.error(
                    `Error en evento "${eventName}":`,
                    error
                );

            }

        }

    }


    /* =====================================================
       ELIMINAR EVENTO
       ===================================================== */

    clear(
        eventName = null
    ) {

        if (eventName) {

            this.listeners.delete(
                eventName
            );

            return;

        }


        this.listeners.clear();

    }


    /* =====================================================
       CONTAR LISTENERS
       ===================================================== */

    count(
        eventName
    ) {

        return (
            this.listeners
                .get(eventName)
                ?.size
            ||
            0
        );

    }

}


/* =========================================================
   INSTANCIA GLOBAL
   ========================================================= */

export const eventBus =
    new EventBus();