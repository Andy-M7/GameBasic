import { CONNECTION_CONFIG } from "../config/app.config.js";
import { EventBus } from "../config/core/EventBus.js";
import { PeerConnection } from "./PeerConnection.js";
import { ReconnectManager } from "./ReconnectManager.js";

export class ConnectionManager {
    constructor({ PeerClass = null, peerOptions = {} } = {}) {
        this.events = new EventBus();
        this.transport = new PeerConnection({ PeerClass, peerOptions });
        this.reconnect = new ReconnectManager();
        this.started = false;
        this.localMetadata = {};
        this.desiredPeers = new Map();
        this.bindTransportEvents();
        this.bindReconnectEvents();
        this.bindBrowserEvents();
    }

    on(eventName, callback) { return this.events.on(eventName, callback); }

    async start({ peerId = null, metadata = {}, maxPeers = CONNECTION_CONFIG.maxPlayers - 1 } = {}) {
        if (this.started) return this.transport.localId;
        this.enableReconnect();
        this.localMetadata = { ...metadata };
        this.transport.setMaxConnections(maxPeers);
        const localPeerId = await this.transport.init(peerId);
        this.started = true;
        this.events.emit("ready", { peerId: localPeerId });
        return localPeerId;
    }

    async connect(remotePeerId, metadata = {}) {
        if (!this.started) throw new Error("ConnectionManager todavía no está iniciado.");
        if (!remotePeerId) throw new Error("Falta el ID remoto.");
        const finalMetadata = { ...this.localMetadata, ...metadata };
        this.desiredPeers.set(remotePeerId, finalMetadata);
        try {
            const connection = await this.transport.connect(remotePeerId, finalMetadata);
            this.reconnect.reset(this.peerKey(remotePeerId));
            return connection;
        } catch (error) {
            this.schedulePeerReconnect(remotePeerId);
            throw error;
        }
    }

    send(remotePeerId, data) { return this.transport.send(remotePeerId, data); }
    broadcast(data, exceptPeerId = null) { return this.transport.broadcast(data, exceptPeerId); }

    bindTransportEvents() {
        this.transport.on("peer:open", payload => {
            this.reconnect.reset("signaling");
            this.events.emit("signaling-ready", payload);
        });
        this.transport.on("peer:disconnected", payload => {
            this.events.emit("signaling-disconnected", payload);
            this.scheduleSignalingReconnect();
        });
        this.transport.on("peer:error", error => this.events.emit("error", { source: "peer", error }));
        this.transport.on("connection:open", payload => {
            this.reconnect.reset(this.peerKey(payload.peerId));
            this.events.emit("peer-connected", payload);
        });
        this.transport.on("connection:data", payload => this.events.emit("data", payload));
        this.transport.on("connection:close", payload => {
            this.events.emit("peer-disconnected", payload);
            if (this.started && this.desiredPeers.has(payload.peerId)) this.schedulePeerReconnect(payload.peerId);
        });
        this.transport.on("connection:error", payload => this.events.emit("error", { source: "connection", ...payload }));
        this.transport.on("connection:rejected", payload => this.events.emit("peer-rejected", payload));
    }

    bindReconnectEvents() {
        this.reconnect.on("scheduled", payload => this.events.emit("reconnect-scheduled", payload));
        this.reconnect.on("attempt", payload => this.events.emit("reconnect-attempt", payload));
        this.reconnect.on("success", payload => this.events.emit("reconnect-success", payload));
        this.reconnect.on("give-up", payload => this.events.emit("reconnect-failed", payload));
    }

    bindBrowserEvents() {
        window.addEventListener("online", () => {
            if (!this.started) return;
            this.events.emit("network:online");
            this.recoverConnections();
        });
        window.addEventListener("offline", () => {
            if (this.started) this.events.emit("network:offline");
        });
    }

    schedulePeerReconnect(remotePeerId) {
        if (!this.started || !navigator.onLine) return false;
        const metadata = this.desiredPeers.get(remotePeerId);
        if (!metadata) return false;
        return this.reconnect.schedule(this.peerKey(remotePeerId), async () => {
            if (!this.started || !navigator.onLine) return false;
            if (this.transport.isConnected(remotePeerId)) return true;
            try {
                await this.transport.connect(remotePeerId, metadata);
                return true;
            } catch {
                return false;
            }
        });
    }

    scheduleSignalingReconnect() {
        if (!this.started || !navigator.onLine) return false;
        return this.reconnect.schedule("signaling", async () => {
            if (!this.started || !navigator.onLine) return false;
            return this.transport.reconnectSignaling();
        });
    }

    recoverConnections() {
        this.enableReconnect();
        this.scheduleSignalingReconnect();
        for (const remotePeerId of this.desiredPeers.keys()) {
            if (this.transport.isConnected(remotePeerId)) continue;
            this.reconnect.reset(this.peerKey(remotePeerId));
            this.schedulePeerReconnect(remotePeerId);
        }
    }

    enableReconnect() { this.reconnect.enable(); }
    disableReconnect() { this.reconnect.disable(); }

    disconnect(remotePeerId) {
        this.desiredPeers.delete(remotePeerId);
        this.reconnect.reset(this.peerKey(remotePeerId));
        return this.transport.closeConnection(remotePeerId);
    }

    isConnected(remotePeerId) { return this.transport.isConnected(remotePeerId); }
    getConnectedPeerIds() { return this.transport.getConnectedPeerIds(); }
    getConnectionCount() { return this.transport.getConnectionCount(); }
    getLocalPeerId() { return this.transport.localId || null; }
    peerKey(remotePeerId) { return `peer:${remotePeerId}`; }

    stop() {
        this.started = false;
        this.disableReconnect();
        this.desiredPeers.clear();
        this.transport.destroy();
        this.localMetadata = {};
        this.events.emit("stopped");
    }
}

export const connectionManager = new ConnectionManager();
