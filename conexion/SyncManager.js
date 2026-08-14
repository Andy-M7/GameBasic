/* =========================================================
   GAMESBASIC
   Archivo: conexion/SyncManager.js

   Sincronización genérica de estado.
   El host actúa como autoridad.
   ========================================================= */

import {
    EventBus
} from "../config/core/EventBus.js";

import {
    deepClone,
    mergeObjects
} from "../config/core/Utils.js";

import {
    connectionManager
} from "./ConnectionManager.js";

import {
    roomManager
} from "./RoomManager.js";


export class SyncManager {

    constructor() {
        this.events =
            new EventBus();

        this.state = {};

        this.revision =
            0;

        this.namespace =
            "game";

        this.initialized =
            false;

        this.bindConnection();
    }


    /* =====================================================
       EVENTOS
       ===================================================== */

    on(eventName, callback) {
        return this.events.on(
            eventName,
            callback
        );
    }


    /* =====================================================
       CONFIGURAR
       ===================================================== */

    configure({
        namespace = "game",
        initialState = {}
    } = {}) {
        this.namespace =
            String(namespace);

        this.state =
            deepClone(
                initialState
            );

        this.revision =
            0;

        this.initialized =
            true;

        return this.getState();
    }


    /* =====================================================
       CONEXIÓN
       ===================================================== */

    bindConnection() {
        connectionManager.on(
            "data",
            payload => {
                this.handleMessage(
                    payload.peerId,
                    payload.data
                );
            }
        );

        roomManager.on(
            "room:joined",
            () => {
                this.requestSnapshot();
            }
        );
    }


    /* =====================================================
       MENSAJE
       ===================================================== */

    handleMessage(
        peerId,
        message
    ) {
        if (
            !message ||
            message.channel !== "sync" ||
            message.namespace !== this.namespace
        ) {
            return;
        }

        switch (message.type) {
            case "sync:request":
                this.handleRequest(
                    peerId
                );
                break;

            case "sync:snapshot":
                this.handleSnapshot(
                    message
                );
                break;

            case "sync:action":
                this.handleAction(
                    peerId,
                    message
                );
                break;
        }
    }


    /* =====================================================
       ESTADO
       ===================================================== */

    getState() {
        return deepClone(
            this.state
        );
    }


    getRevision() {
        return this.revision;
    }


    /* =====================================================
       REEMPLAZAR ESTADO
       SOLO HOST
       ===================================================== */

    setState(
        newState,
        {
            broadcast = true
        } = {}
    ) {
        if (
            !roomManager.isHost()
        ) {
            return false;
        }

        this.state =
            deepClone(
                newState
            );

        this.revision++;

        this.events.emit(
            "sync:state",
            {
                state:
                    this.getState(),

                revision:
                    this.revision
            }
        );

        if (broadcast) {
            this.broadcastSnapshot();
        }

        return true;
    }


    /* =====================================================
       PATCH
       SOLO HOST
       ===================================================== */

    patch(
        values,
        options = {}
    ) {
        if (
            !roomManager.isHost()
        ) {
            return false;
        }

        const next =
            mergeObjects(
                this.state,
                values || {}
            );

        return this.setState(
            next,
            options
        );
    }


    /* =====================================================
       SNAPSHOT
       ===================================================== */

    createSnapshot() {
        return {
            channel:
                "sync",

            type:
                "sync:snapshot",

            namespace:
                this.namespace,

            revision:
                this.revision,

            state:
                this.getState(),

            createdAt:
                Date.now()
        };
    }


    broadcastSnapshot() {
        if (
            !roomManager.isHost()
        ) {
            return false;
        }

        connectionManager.broadcast(
            this.createSnapshot()
        );

        return true;
    }


    sendSnapshot(peerId) {
        if (
            !roomManager.isHost()
        ) {
            return false;
        }

        return connectionManager.send(
            peerId,
            this.createSnapshot()
        );
    }


    /* =====================================================
       SOLICITAR SNAPSHOT
       ===================================================== */

    requestSnapshot() {
        if (
            roomManager.isHost()
        ) {
            return false;
        }

        const hostPeerId =
            roomManager.getHostPeerId();

        if (!hostPeerId) {
            return false;
        }

        return connectionManager.send(
            hostPeerId,
            {
                channel:
                    "sync",

                type:
                    "sync:request",

                namespace:
                    this.namespace
            }
        );
    }


    handleRequest(peerId) {
        if (
            roomManager.isHost()
        ) {
            this.sendSnapshot(
                peerId
            );
        }
    }


    /* =====================================================
       RECIBIR SNAPSHOT
       ===================================================== */

    handleSnapshot(message) {
        if (
            roomManager.isHost()
        ) {
            return;
        }

        const incomingRevision =
            Number(
                message.revision
            ) || 0;

        if (
            incomingRevision <
            this.revision
        ) {
            return;
        }

        this.revision =
            incomingRevision;

        this.state =
            deepClone(
                message.state || {}
            );

        this.events.emit(
            "sync:state",
            {
                state:
                    this.getState(),

                revision:
                    this.revision
            }
        );
    }


    /* =====================================================
       ACCIONES DEL JUGADOR
       ===================================================== */

    sendAction(
        action,
        payload = null
    ) {
        if (!action) {
            return false;
        }

        if (
            roomManager.isHost()
        ) {
            this.events.emit(
                "sync:action",
                {
                    peerId:
                        connectionManager
                            .getLocalPeerId(),

                    action,

                    payload
                }
            );

            return true;
        }

        const hostPeerId =
            roomManager.getHostPeerId();

        if (!hostPeerId) {
            return false;
        }

        return connectionManager.send(
            hostPeerId,
            {
                channel:
                    "sync",

                type:
                    "sync:action",

                namespace:
                    this.namespace,

                action,

                payload,

                createdAt:
                    Date.now()
            }
        );
    }


    /* =====================================================
       HOST RECIBE ACCIÓN
       ===================================================== */

    handleAction(
        peerId,
        message
    ) {
        if (
            !roomManager.isHost()
        ) {
            return;
        }

        this.events.emit(
            "sync:action",
            {
                peerId,

                action:
                    message.action,

                payload:
                    message.payload
            }
        );
    }


    /* =====================================================
       RESET
       ===================================================== */

    reset(
        initialState = {}
    ) {
        this.state =
            deepClone(
                initialState
            );

        this.revision =
            0;

        this.events.emit(
            "sync:reset"
        );
    }
}


export const syncManager =
    new SyncManager();