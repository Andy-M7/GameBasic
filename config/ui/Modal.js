import { escapeHTML } from "../core/Utils.js";

export class Modal {
    constructor({ rootId = "modalRoot" } = {}) {
        this.rootId = rootId;
        this.currentId = null;
        this.escapeHandler = event => {
            if (event.key === "Escape" && this.currentId) this.close();
        };
    }

    get root() {
        return document.getElementById(this.rootId);
    }

    open({
        id = "generic-modal",
        title = "",
        icon = "",
        body = "",
        footer = "",
        closeOnOverlay = true,
        closeOnEscape = true,
        className = ""
    } = {}) {
        if (!this.root) throw new Error("No existe el contenedor de modales.");
        this.close();
        this.currentId = id;
        this.root.innerHTML = `
            <div class="modal ${escapeHTML(className)}" data-modal-id="${escapeHTML(id)}">
                <div class="modal__overlay" data-modal-overlay></div>
                <div class="modal__container" role="dialog" aria-modal="true" aria-labelledby="${escapeHTML(id)}-title">
                    <header class="modal__header">
                        <div class="modal__heading">
                            ${icon ? `<span class="modal__icon" aria-hidden="true">${escapeHTML(icon)}</span>` : ""}
                            <h2 id="${escapeHTML(id)}-title" class="modal__title">${escapeHTML(title)}</h2>
                        </div>
                        <button class="modal__close" type="button" data-modal-close aria-label="Cerrar">✕</button>
                    </header>
                    <div class="modal__body">${body}</div>
                    ${footer ? `<footer class="modal__footer">${footer}</footer>` : ""}
                </div>
            </div>`;

        document.body.classList.add("no-scroll");
        this.bindCloseButtons();
        if (closeOnOverlay) this.root.querySelector("[data-modal-overlay]")?.addEventListener("click", () => this.close());
        if (closeOnEscape) document.addEventListener("keydown", this.escapeHandler);
        return this.getElement();
    }

    bindCloseButtons() {
        this.root?.querySelectorAll("[data-modal-close]").forEach(button => {
            button.onclick = () => this.close();
        });
    }

    getElement() {
        if (!this.root || !this.currentId) return null;
        return this.root.querySelector(`[data-modal-id="${this.currentId}"]`);
    }

    query(selector) {
        return this.getElement()?.querySelector(selector) || null;
    }

    close() {
        if (!this.root) return;
        this.root.innerHTML = "";
        this.currentId = null;
        document.body.classList.remove("no-scroll");
        document.removeEventListener("keydown", this.escapeHandler);
    }

    isOpen() {
        return Boolean(this.currentId);
    }

    alert({ title = "Aviso", message = "", icon = "ℹ️", type = "info", buttonText = "Aceptar" } = {}) {
        return new Promise(resolve => {
            this.open({
                id: `alert-${Date.now()}`,
                title,
                icon,
                className: `modal--${type}`,
                closeOnOverlay: false,
                body: `<p class="modal__text">${escapeHTML(String(message))}</p>`,
                footer: `<button id="modalAlertOk" class="button button--primary" type="button">${escapeHTML(buttonText)}</button>`
            });
            const finish = () => { this.close(); resolve(true); };
            this.query("#modalAlertOk")?.addEventListener("click", finish);
            this.query("[data-modal-close]")?.addEventListener("click", () => resolve(true), { once: true });
        });
    }

    confirm({
        title = "Confirmar",
        message = "",
        icon = "❔",
        type = "warning",
        confirmText = "Confirmar",
        cancelText = "Cancelar",
        danger = false
    } = {}) {
        return new Promise(resolve => {
            this.open({
                id: `confirm-${Date.now()}`,
                title,
                icon,
                className: `modal--${type}`,
                closeOnOverlay: false,
                body: `<p class="modal__text">${escapeHTML(String(message))}</p>`,
                footer: `
                    <button id="modalConfirmCancel" class="button button--secondary" type="button">${escapeHTML(cancelText)}</button>
                    <button id="modalConfirmOk" class="button ${danger ? "button--danger" : "button--primary"}" type="button">${escapeHTML(confirmText)}</button>`
            });
            let settled = false;
            const finish = value => {
                if (settled) return;
                settled = true;
                this.close();
                resolve(value);
            };
            this.query("#modalConfirmCancel")?.addEventListener("click", () => finish(false));
            this.query("#modalConfirmOk")?.addEventListener("click", () => finish(true));
            this.query("[data-modal-close]")?.addEventListener("click", () => finish(false), { once: true });
        });
    }

    prompt({ title = "Ingresar dato", message = "", value = "", placeholder = "", icon = "✏️", confirmText = "Aceptar", cancelText = "Cancelar" } = {}) {
        return new Promise(resolve => {
            this.open({
                id: `prompt-${Date.now()}`,
                title,
                icon,
                closeOnOverlay: false,
                body: `
                    ${message ? `<p class="modal__text">${escapeHTML(String(message))}</p>` : ""}
                    <input id="modalPromptInput" class="form-input" type="text" value="${escapeHTML(String(value))}" placeholder="${escapeHTML(String(placeholder))}">`,
                footer: `
                    <button id="modalPromptCancel" class="button button--secondary" type="button">${escapeHTML(cancelText)}</button>
                    <button id="modalPromptOk" class="button button--primary" type="button">${escapeHTML(confirmText)}</button>`
            });
            let settled = false;
            const finish = result => {
                if (settled) return;
                settled = true;
                this.close();
                resolve(result);
            };
            const input = this.query("#modalPromptInput");
            input?.focus();
            input?.select();
            input?.addEventListener("keydown", event => {
                if (event.key === "Enter") finish(input.value);
            });
            this.query("#modalPromptCancel")?.addEventListener("click", () => finish(null));
            this.query("#modalPromptOk")?.addEventListener("click", () => finish(input?.value ?? ""));
            this.query("[data-modal-close]")?.addEventListener("click", () => finish(null), { once: true });
        });
    }
}

export const modal = new Modal();
