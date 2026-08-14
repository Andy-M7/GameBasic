/* =========================================================
   GAMESBASIC
   Archivo: config/storage/Database.js

   Conexión central a IndexedDB.
   ========================================================= */

import {
    DATABASE_CONFIG
}
from "../app.config.js";


/* =========================================================
   CONVERTIR REQUEST EN PROMESA
   ========================================================= */

export function requestToPromise(
    request
) {

    return new Promise(
        (resolve, reject) => {

            request.onsuccess =
                () => resolve(
                    request.result
                );


            request.onerror =
                () => reject(
                    request.error
                );

        }
    );

}


/* =========================================================
   DATABASE
   ========================================================= */

export class Database {

    constructor() {

        this.db = null;

        this.openingPromise =
            null;

    }


    /* =====================================================
       ABRIR BASE DE DATOS
       ===================================================== */

    async open() {

        if (this.db) {

            return this.db;

        }


        if (this.openingPromise) {

            return this.openingPromise;

        }


        this.openingPromise =
            new Promise(
                (resolve, reject) => {

                    const request =
                        indexedDB.open(
                            DATABASE_CONFIG.name,
                            DATABASE_CONFIG.version
                        );


                    /* =====================================
                       CREAR / ACTUALIZAR STORES
                       ===================================== */

                    request.onupgradeneeded =
                        event => {

                            const db =
                                event.target.result;


                            for (
                                const storeName
                                of DATABASE_CONFIG.stores
                            ) {

                                if (
                                    !db.objectStoreNames
                                        .contains(
                                            storeName
                                        )
                                ) {

                                    db.createObjectStore(
                                        storeName
                                    );

                                }

                            }

                        };


                    /* =====================================
                       ABIERTO
                       ===================================== */

                    request.onsuccess =
                        () => {

                            this.db =
                                request.result;


                            this.db.onversionchange =
                                () => {

                                    this.close();

                                };


                            this.openingPromise =
                                null;


                            resolve(
                                this.db
                            );

                        };


                    /* =====================================
                       ERROR
                       ===================================== */

                    request.onerror =
                        () => {

                            this.openingPromise =
                                null;


                            reject(
                                request.error
                            );

                        };


                    /* =====================================
                       BLOQUEADO
                       ===================================== */

                    request.onblocked =
                        () => {

                            console.warn(
                                "GamesBasicDB está bloqueada por otra pestaña."
                            );

                        };

                }
            );


        return this.openingPromise;

    }


    /* =====================================================
       COMPROBAR CONEXIÓN
       ===================================================== */

    isOpen() {

        return Boolean(
            this.db
        );

    }


    /* =====================================================
       OBTENER STORE
       ===================================================== */

    async getStore(
        storeName,
        mode = "readonly"
    ) {

        const db =
            await this.open();


        if (
            !db.objectStoreNames
                .contains(
                    storeName
                )
        ) {

            throw new Error(
                `Store inexistente: ${storeName}`
            );

        }


        const transaction =
            db.transaction(
                storeName,
                mode
            );


        return {
            transaction,

            store:
                transaction.objectStore(
                    storeName
                )
        };

    }


    /* =====================================================
       EJECUTAR TRANSACCIÓN
       ===================================================== */

    async transaction(
        storeName,
        mode,
        callback
    ) {

        const {
            transaction,
            store
        } =
            await this.getStore(
                storeName,
                mode
            );


        return new Promise(
            (resolve, reject) => {

                let result;


                try {

                    result =
                        callback(
                            store,
                            transaction
                        );

                }
                catch (error) {

                    try {

                        transaction.abort();

                    }
                    catch {}

                    reject(
                        error
                    );

                    return;

                }


                transaction.oncomplete =
                    () => resolve(
                        result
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
                            "Transacción cancelada."
                        )
                    );

            }
        );

    }


    /* =====================================================
       CERRAR
       ===================================================== */

    close() {

        if (!this.db) {

            return;

        }


        this.db.close();

        this.db = null;

    }


    /* =====================================================
       ELIMINAR BASE COMPLETA
       ===================================================== */

    async deleteDatabase() {

        this.close();


        return new Promise(
            (resolve, reject) => {

                const request =
                    indexedDB.deleteDatabase(
                        DATABASE_CONFIG.name
                    );


                request.onsuccess =
                    () => resolve(
                        true
                    );


                request.onerror =
                    () => reject(
                        request.error
                    );


                request.onblocked =
                    () => {

                        console.warn(
                            "No se puede eliminar GamesBasicDB porque otra pestaña la está usando."
                        );

                    };

            }
        );

    }

}


/* =========================================================
   INSTANCIA ÚNICA
   ========================================================= */

export const database =
    new Database();