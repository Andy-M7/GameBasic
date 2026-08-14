/* =========================================================
   GAMESBASIC
   Archivo: config/storage/BaseStore.js

   Clase general para cualquier ObjectStore.
   ========================================================= */

import {
    database,
    requestToPromise
}
from "./Database.js";


export class BaseStore {

    constructor(
        storeName
    ) {

        if (!storeName) {

            throw new Error(
                "BaseStore necesita un nombre."
            );

        }


        this.storeName =
            storeName;

    }


    /* =====================================================
       OBTENER
       ===================================================== */

    async get(
        key
    ) {

        const {
            store
        } =
            await database.getStore(
                this.storeName,
                "readonly"
            );


        return requestToPromise(
            store.get(
                key
            )
        );

    }


    /* =====================================================
       GUARDAR / SOBRESCRIBIR
       ===================================================== */

    async set(
        key,
        value
    ) {

        const {
            store
        } =
            await database.getStore(
                this.storeName,
                "readwrite"
            );


        await requestToPromise(
            store.put(
                value,
                key
            )
        );


        return value;

    }


    /* =====================================================
       EXISTE
       ===================================================== */

    async has(
        key
    ) {

        const result =
            await this.get(
                key
            );


        return (
            result !== undefined
        );

    }


    /* =====================================================
       ELIMINAR
       ===================================================== */

    async delete(
        key
    ) {

        const {
            store
        } =
            await database.getStore(
                this.storeName,
                "readwrite"
            );


        await requestToPromise(
            store.delete(
                key
            )
        );


        return true;

    }


    /* =====================================================
       LIMPIAR STORE
       ===================================================== */

    async clear() {

        const {
            store
        } =
            await database.getStore(
                this.storeName,
                "readwrite"
            );


        await requestToPromise(
            store.clear()
        );


        return true;

    }


    /* =====================================================
       CONTAR
       ===================================================== */

    async count() {

        const {
            store
        } =
            await database.getStore(
                this.storeName,
                "readonly"
            );


        return requestToPromise(
            store.count()
        );

    }


    /* =====================================================
       OBTENER TODAS LAS CLAVES
       ===================================================== */

    async keys() {

        const {
            store
        } =
            await database.getStore(
                this.storeName,
                "readonly"
            );


        return requestToPromise(
            store.getAllKeys()
        );

    }


    /* =====================================================
       OBTENER TODOS LOS VALORES
       ===================================================== */

    async values() {

        const {
            store
        } =
            await database.getStore(
                this.storeName,
                "readonly"
            );


        return requestToPromise(
            store.getAll()
        );

    }


    /* =====================================================
       OBTENER CLAVES Y VALORES
       ===================================================== */

    async entries() {

        const keys =
            await this.keys();


        const values =
            await this.values();


        return keys.map(
            (key, index) => {

                return [
                    key,
                    values[index]
                ];

            }
        );

    }


    /* =====================================================
       GUARDAR VARIOS
       ===================================================== */

    async setMany(
        entries = []
    ) {

        if (
            !Array.isArray(
                entries
            )
        ) {

            throw new TypeError(
                "setMany necesita un array."
            );

        }


        const {
            transaction,
            store
        } =
            await database.getStore(
                this.storeName,
                "readwrite"
            );


        return new Promise(
            (resolve, reject) => {

                try {

                    for (
                        const entry
                        of entries
                    ) {

                        if (
                            !Array.isArray(entry)
                            ||
                            entry.length < 2
                        ) {

                            continue;

                        }


                        const [
                            key,
                            value
                        ] =
                            entry;


                        store.put(
                            value,
                            key
                        );

                    }

                }
                catch (error) {

                    reject(
                        error
                    );

                    return;

                }


                transaction.oncomplete =
                    () => resolve(
                        true
                    );


                transaction.onerror =
                    () => reject(
                        transaction.error
                    );


                transaction.onabort =
                    () => reject(
                        transaction.error
                        ||
                        new Error(
                            "Guardado múltiple cancelado."
                        )
                    );

            }
        );

    }


    /* =====================================================
       ELIMINAR VARIOS
       ===================================================== */

    async deleteMany(
        keys = []
    ) {

        if (
            !Array.isArray(
                keys
            )
        ) {

            return false;

        }


        const {
            transaction,
            store
        } =
            await database.getStore(
                this.storeName,
                "readwrite"
            );


        return new Promise(
            (resolve, reject) => {

                try {

                    for (
                        const key
                        of keys
                    ) {

                        store.delete(
                            key
                        );

                    }

                }
                catch (error) {

                    reject(
                        error
                    );

                    return;

                }


                transaction.oncomplete =
                    () => resolve(
                        true
                    );


                transaction.onerror =
                    () => reject(
                        transaction.error
                    );

            }
        );

    }

}