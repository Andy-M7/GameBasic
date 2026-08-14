/* =========================================================
   GAMESBASIC
   Archivo: conexion/ReconnectManager.js

   Reconexiones con espera progresiva.
   ========================================================= */

import { CONNECTION_CONFIG } from "../config/app.config.js";
import { EventBus } from "../config/core/EventBus.js";

export class ReconnectManager {

    constructor({
        baseDelay = CONNECTION_CONFIG.reconnectDelayMs,
        maxDelay = 15000,
        maxAttempts = 8
    } = {}) {
        this.baseDelay = baseDelay;
        this.maxDelay = maxDelay;
        this.maxAttempts = maxAttempts;

        this.timers = new Map();
        this.attempts = new Map();
        this.events = new EventBus();

        this.enabled = true;
    }

    /* =====================================================
       EVENTOS
       ===================================================== */

    on(eventName, callback) {
        return this.events.on(eventName, callback);
    }

    /* =====================================================
       CALCULAR ESPERA
       ===================================================== */

    getDelay(key) {
        const attempt =
            this.attempts.get(key) || 0;

        return Math.min(
            this.baseDelay * Math.pow(1.6, attempt),
            this.maxDelay
        );
    }

    /* =====================================================
       PROGRAMAR
       ===================================================== */

    schedule(key, task) {
        if (
            !this.enabled ||
            !key ||
            typeof task !== "function"
        ) {
            return false;
        }

        if (this.timers.has(key)) {
            return false;
        }

        const attempt =
            this.attempts.get(key) || 0;

        if (attempt >= this.maxAttempts) {
            this.events.emit("give-up", {
                key,
                attempts: attempt
            });

            return false;
        }

        const delay =
            this.getDelay(key);

        this.events.emit("scheduled", {
            key,
            attempt: attempt + 1,
            delay
        });

        const timer =
            setTimeout(
                () => this.execute(key, task),
                delay
            );

        this.timers.set(
            key,
            timer
        );

        return true;
    }

    /* =====================================================
       EJECUTAR
       ===================================================== */

    async execute(key, task) {
        this.timers.delete(key);

        const attempt =
            (this.attempts.get(key) || 0) + 1;

        this.attempts.set(
            key,
            attempt
        );

        this.events.emit("attempt", {
            key,
            attempt
        });

        let success = false;

        try {
            success =
                await task() !== false;
        } catch {
            success = false;
        }

        if (success) {
            this.reset(key);

            this.events.emit("success", {
                key,
                attempt
            });

            return;
        }

        if (
            this.enabled &&
            attempt < this.maxAttempts
        ) {
            this.schedule(
                key,
                task
            );

            return;
        }

        this.events.emit("give-up", {
            key,
            attempts: attempt
        });
    }

    /* =====================================================
       CANCELAR
       ===================================================== */

    cancel(key) {
        const timer =
            this.timers.get(key);

        if (timer) {
            clearTimeout(timer);
        }

        this.timers.delete(key);

        return true;
    }

    /* =====================================================
       REINICIAR CONTADOR
       ===================================================== */

    reset(key) {
        this.cancel(key);
        this.attempts.delete(key);
    }

    /* =====================================================
       CANCELAR TODO
       ===================================================== */

    cancelAll() {
        for (const timer of this.timers.values()) {
            clearTimeout(timer);
        }

        this.timers.clear();
        this.attempts.clear();
    }

    /* =====================================================
       ACTIVAR / DESACTIVAR
       ===================================================== */

    enable() {
        this.enabled = true;
    }

    disable() {
        this.enabled = false;
        this.cancelAll();
    }

    /* =====================================================
       INFORMACIÓN
       ===================================================== */

    getAttempts(key) {
        return this.attempts.get(key) || 0;
    }

    isScheduled(key) {
        return this.timers.has(key);
    }
}