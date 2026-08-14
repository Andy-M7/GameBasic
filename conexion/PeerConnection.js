/* =========================================================
   GAMESBASIC
   Archivo: conexion/PeerConnection.js

   Adaptador de PeerJS.
   Los juegos NO deben usar PeerJS directamente.
   ========================================================= */

import { EventBus } from "../config/core/EventBus.js";

export class PeerConnection {

    constructor({
        PeerClass = null,
        peerOptions = {},
        maxConnections = Infinity
    } = {}) {
        this.PeerClass = PeerClass;
        this.peerOptions = peerOptions;
        this.maxConnections = maxConnections;

        this.peer = null;
        this.localId = null;
        this.connections = new Map();
        this.events = new EventBus();
    }

    /* =====================================================
       EVENTOS
       ===================================================== */

    on(eventName, callback) {
        return this.events.on(eventName, callback);
    }

    /* =====================================================
       CONFIGURACIÓN
       ===================================================== */

    setMaxConnections(value) {
        const max = Number(value);

        this.maxConnections =
            Number.isFinite(max) && max >= 0
                ? max
                : Infinity;
    }

    getPeerClass() {
        return this.PeerClass || globalThis.Peer || null;
    }

    /* =====================================================
       INICIAR PEER
       ===================================================== */

    async init(peerId = null) {
        if (this.peer && !this.peer.destroyed) {
            return this.localId;
        }

        const PeerClass = this.getPeerClass();

        if (!PeerClass) {
            throw new Error(
                "PeerJS no está cargado. Debe cargarse antes de iniciar la conexión."
            );
        }

        this.peer = new PeerClass(
            peerId || undefined,
            this.peerOptions
        );

        this.bindPeerEvents();

        return new Promise((resolve, reject) => {
            let settled = false;

            this.peer.on("open", id => {
                this.localId = id;

                this.events.emit("peer:open", {
                    peerId: id
                });

                if (!settled) {
                    settled = true;
                    resolve(id);
                }
            });

            this.peer.on("error", error => {
                this.events.emit("peer:error", error);

                if (!settled && !this.localId) {
                    settled = true;
                    reject(error);
                }
            });
        });
    }

    /* =====================================================
       EVENTOS DEL PEER
       ===================================================== */

    bindPeerEvents() {
        this.peer.on("connection", connection => {
            this.acceptIncoming(connection);
        });

        this.peer.on("disconnected", () => {
            this.events.emit("peer:disconnected", {
                peerId: this.localId
            });
        });

        this.peer.on("close", () => {
            this.localId = null;

            this.events.emit("peer:close");
        });
    }

    /* =====================================================
       CONEXIÓN ENTRANTE
       ===================================================== */

    acceptIncoming(connection) {
        const remotePeerId = connection.peer;

        const alreadyExists =
            this.connections.has(remotePeerId);

        if (
            !alreadyExists &&
            this.connections.size >= this.maxConnections
        ) {
            connection.close();

            this.events.emit("connection:rejected", {
                peerId: remotePeerId,
                reason: "room-full"
            });

            return;
        }

        this.attachConnection(
            connection,
            "incoming"
        );
    }

    /* =====================================================
       CONEXIÓN SALIENTE
       ===================================================== */

    async connect(remotePeerId, metadata = {}) {
        if (!this.peer || this.peer.destroyed) {
            throw new Error(
                "La conexión local todavía no está iniciada."
            );
        }

        if (!remotePeerId) {
            throw new Error(
                "Falta el ID del peer remoto."
            );
        }

        const existing =
            this.connections.get(remotePeerId);

        if (existing?.open) {
            return existing;
        }

        if (existing) {
            try {
                existing.close();
            } catch {}
        }

        const connection =
            this.peer.connect(remotePeerId, {
                metadata,
                serialization: "json",
                reliable: true
            });

        this.attachConnection(
            connection,
            "outgoing"
        );

        await this.waitUntilOpen(connection);

        return connection;
    }

    /* =====================================================
       REGISTRAR CONEXIÓN
       ===================================================== */

    attachConnection(connection, direction) {
        if (!connection?.peer) {
            return;
        }

        const remotePeerId =
            connection.peer;

        const previous =
            this.connections.get(remotePeerId);

        if (
            previous &&
            previous !== connection &&
            previous.open
        ) {
            try {
                connection.close();
            } catch {}

            return;
        }

        this.connections.set(
            remotePeerId,
            connection
        );

        connection.on("open", () => {
            this.connections.set(
                remotePeerId,
                connection
            );

            this.events.emit("connection:open", {
                peerId: remotePeerId,
                direction,
                metadata: connection.metadata || {}
            });
        });

        connection.on("data", data => {
            this.events.emit("connection:data", {
                peerId: remotePeerId,
                direction,
                data
            });
        });

        connection.on("close", () => {
            if (
                this.connections.get(remotePeerId) ===
                connection
            ) {
                this.connections.delete(
                    remotePeerId
                );
            }

            this.events.emit("connection:close", {
                peerId: remotePeerId,
                direction
            });
        });

        connection.on("error", error => {
            this.events.emit("connection:error", {
                peerId: remotePeerId,
                direction,
                error
            });
        });
    }

    /* =====================================================
       ESPERAR APERTURA
       ===================================================== */

    waitUntilOpen(
        connection,
        timeoutMs = 12000
    ) {
        if (connection.open) {
            return Promise.resolve(connection);
        }

        return new Promise((resolve, reject) => {
            let finished = false;

            const timeout =
                setTimeout(() => {
                    if (finished) {
                        return;
                    }

                    finished = true;

                    try {
                        connection.close();
                    } catch {}

                    reject(
                        new Error(
                            "La conexión tardó demasiado en responder."
                        )
                    );
                }, timeoutMs);

            connection.on("open", () => {
                if (finished) {
                    return;
                }

                finished = true;
                clearTimeout(timeout);
                resolve(connection);
            });

            connection.on("error", error => {
                if (finished) {
                    return;
                }

                finished = true;
                clearTimeout(timeout);
                reject(error);
            });
        });
    }

    /* =====================================================
       ENVIAR
       ===================================================== */

    send(remotePeerId, data) {
        const connection =
            this.connections.get(remotePeerId);

        if (!connection?.open) {
            return false;
        }

        try {
            connection.send(data);
            return true;
        } catch (error) {
            this.events.emit("connection:error", {
                peerId: remotePeerId,
                error
            });

            return false;
        }
    }

    /* =====================================================
       BROADCAST
       ===================================================== */

    broadcast(data, exceptPeerId = null) {
        let sent = 0;

        for (const [peerId, connection] of this.connections) {
            if (
                peerId === exceptPeerId ||
                !connection.open
            ) {
                continue;
            }

            try {
                connection.send(data);
                sent++;
            } catch {}
        }

        return sent;
    }

    /* =====================================================
       ESTADO
       ===================================================== */

    isConnected(remotePeerId) {
        return Boolean(
            this.connections.get(remotePeerId)?.open
        );
    }

    getConnectedPeerIds() {
        return [...this.connections.entries()]
            .filter(([, connection]) => connection.open)
            .map(([peerId]) => peerId);
    }

    getConnectionCount() {
        return this.getConnectedPeerIds().length;
    }

    /* =====================================================
       RECONECTAR SERVIDOR DE SEÑALIZACIÓN
       ===================================================== */

    reconnectSignaling() {
        if (!this.peer || this.peer.destroyed) {
            return false;
        }

        if (!this.peer.disconnected) {
            return true;
        }

        try {
            this.peer.reconnect();
            return true;
        } catch {
            return false;
        }
    }

    /* =====================================================
       DESCONECTAR PEER
       ===================================================== */

    closeConnection(remotePeerId) {
        const connection =
            this.connections.get(remotePeerId);

        if (!connection) {
            return false;
        }

        try {
            connection.close();
        } catch {}

        this.connections.delete(remotePeerId);

        return true;
    }

    /* =====================================================
       DESTRUIR
       ===================================================== */

    destroy() {
        for (const connection of this.connections.values()) {
            try {
                connection.close();
            } catch {}
        }

        this.connections.clear();

        if (this.peer && !this.peer.destroyed) {
            try {
                this.peer.destroy();
            } catch {}
        }

        this.peer = null;
        this.localId = null;
    }
}