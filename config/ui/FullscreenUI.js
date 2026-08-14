import { modal } from "./Modal.js";

export class FullscreenUI {
    constructor() {
        this.buttons = new Set();
        this.boundChange = () => this.render();
        document.addEventListener("fullscreenchange", this.boundChange);
    }

    bind(target, { enterIcon = "⛶", exitIcon = "✕", enterLabel = "Pantalla completa", exitLabel = "Salir de pantalla completa" } = {}) {
        const button = typeof target === "string" ? document.querySelector(target) : target;
        if (!button || this.buttons.has(button)) return button || null;
        button.dataset.fullscreenEnterIcon = enterIcon;
        button.dataset.fullscreenExitIcon = exitIcon;
        button.dataset.fullscreenEnterLabel = enterLabel;
        button.dataset.fullscreenExitLabel = exitLabel;
        button.addEventListener("click", () => this.toggle());
        this.buttons.add(button);
        this.render();
        return button;
    }

    async toggle() {
        try {
            if (document.fullscreenElement) {
                await document.exitFullscreen();
            } else if (document.documentElement.requestFullscreen) {
                await document.documentElement.requestFullscreen({ navigationUI: "hide" });
            } else {
                await modal.alert({ title: "Pantalla completa", icon: "⛶", message: "Este navegador no ofrece pantalla completa para esta página." });
            }
        } catch (error) {
            await modal.alert({ title: "Pantalla completa", icon: "⚠️", type: "warning", message: error?.message || "No se pudo cambiar el modo de pantalla." });
        }
    }

    render() {
        const active = Boolean(document.fullscreenElement);
        for (const button of this.buttons) {
            if (!button.isConnected) { this.buttons.delete(button); continue; }
            const icon = active ? button.dataset.fullscreenExitIcon : button.dataset.fullscreenEnterIcon;
            const label = active ? button.dataset.fullscreenExitLabel : button.dataset.fullscreenEnterLabel;
            button.textContent = icon;
            button.title = label;
            button.setAttribute("aria-label", label);
            button.setAttribute("aria-pressed", String(active));
        }
    }
}

export const fullscreenUI = new FullscreenUI();
