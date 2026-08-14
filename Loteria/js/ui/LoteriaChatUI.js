import { EventBus } from "../../../config/core/EventBus.js";
import { CHAT_CONFIG } from "../../../config/app.config.js";
import { modal } from "../../../config/ui/Modal.js";
import { gameSession } from "../../../conexion/GameSession.js";

export class LoteriaChatUI {
    constructor() {
        this.events = new EventBus();
        this.messages = this.form = this.input = this.privacyButton = null;
        this.initialized = false;
        this.enabled = false;
        this.visibility = "public";
        this.recipientIds = [];
    }

    on(eventName, callback) { return this.events.on(eventName, callback); }

    init() {
        if (this.initialized) return;
        this.messages = document.getElementById("chatMessages");
        this.form = document.getElementById("chatForm");
        this.input = document.getElementById("chatInput");
        if (this.messages) this.messages.classList.add("lot-room-chat");
        if (this.input) { this.input.maxLength = CHAT_CONFIG.maxMessageLength; this.input.placeholder = "Mensaje para la sala..."; }
        this.createPrivacyButton();
        this.form?.addEventListener("submit", event => { event.preventDefault(); this.submit(); });
        this.initialized = true;
    }

    createPrivacyButton() {
        if (!this.form || this.form.querySelector("#roomPrivacyButton")) return;
        this.privacyButton = document.createElement("button");
        this.privacyButton.id = "roomPrivacyButton";
        this.privacyButton.className = "gb-room-privacy";
        this.privacyButton.type = "button";
        this.privacyButton.textContent = "🌐";
        this.privacyButton.title = "Mensaje público";
        this.privacyButton.addEventListener("click", () => this.chooseVisibility());
        this.form.insertBefore(this.privacyButton, this.input);
    }

    async chooseVisibility() {
        const profile = gameSession.getProfile();
        const players = (gameSession.getPlayers() || []).filter(player => player.id && player.id !== profile?.id && player.connected !== false);
        modal.open({
            id: "room-chat-privacy",
            icon: "🔒",
            title: "Destino del mensaje",
            body: `<div class="gb-room-targets"><button data-room-target="public" type="button">🌐 Toda la sala</button>${players.map(player => `<button data-room-target="${this.escape(player.id)}" data-room-name="${this.escape(player.username || "Jugador")}" type="button">🔒 ${this.escape(player.username || "Jugador")}</button>`).join("")}</div>`
        });
        modal.getElement()?.querySelectorAll("[data-room-target]").forEach(button => button.addEventListener("click", () => {
            const target = button.dataset.roomTarget;
            if (target === "public") { this.visibility = "public"; this.recipientIds = []; }
            else { this.visibility = "private"; this.recipientIds = [target]; }
            this.renderPrivacy(button.dataset.roomName);
            modal.close();
        }));
    }

    renderPrivacy(name = "") {
        if (!this.privacyButton) return;
        const privateMode = this.visibility === "private";
        this.privacyButton.textContent = privateMode ? "🔒" : "🌐";
        this.privacyButton.title = privateMode ? `Privado${name ? ` para ${name}` : ""}` : "Mensaje público";
        if (this.input) this.input.placeholder = privateMode ? `Privado${name ? ` · ${name}` : ""}...` : "Mensaje para la sala...";
    }

    submit() {
        if (!this.enabled || !this.input) return;
        const text = this.input.value.trim().slice(0, CHAT_CONFIG.maxMessageLength);
        if (!text) return;
        this.events.emit("chat:send", { text, visibility: this.visibility, recipientIds: [...this.recipientIds] });
        this.input.value = "";
    }

    setEnabled(enabled) {
        this.enabled = Boolean(enabled);
        if (this.input) this.input.disabled = !this.enabled;
        if (this.privacyButton) this.privacyButton.disabled = !this.enabled;
        const button = this.form?.querySelector('button[type="submit"]:not(#roomPrivacyButton)');
        if (button) button.disabled = !this.enabled;
    }

    senderName(message) { return String(message?.senderName || message?.username || message?.name || message?.player?.username || "Jugador"); }
    isMine(message) {
        const profile = gameSession.getProfile?.();
        const senderId = message?.senderId || message?.profileId || message?.peerId || null;
        if (message?.mine === true) return true;
        if (senderId && profile?.id && String(senderId) === String(profile.id)) return true;
        return !senderId && profile?.username && this.senderName(message) === profile.username;
    }
    isPrivate(message) { return message?.private === true || message?.visibility === "private"; }
    time(message) {
        const timestamp = Number(message?.createdAt || message?.timestamp || message?.ts);
        if (!timestamp) return "";
        try { return new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); } catch { return ""; }
    }

    render(messages = []) {
        if (!this.messages) this.init();
        if (!this.messages) return;
        this.messages.innerHTML = "";
        for (const message of (Array.isArray(messages) ? messages : []).slice(-CHAT_CONFIG.maxMessagesPerRoom)) this.append(message, false);
        this.scrollBottom();
    }

    append(message, autoScroll = true) {
        if (!this.messages || !message) return;
        const mine = this.isMine(message);
        const privateMessage = this.isPrivate(message);
        const article = document.createElement("article");
        article.className = `lot-chat-row ${mine ? "is-mine" : "is-other"}${privateMessage ? " is-private" : ""}`;
        article.dataset.messageId = String(message.id || "");
        article.innerHTML = `<div class="lot-chat-bubble"><div class="lot-chat-bubble__meta"><strong class="lot-chat-bubble__name">${mine ? "Tú" : this.escape(this.senderName(message))}</strong>${privateMessage ? '<span class="lot-chat-bubble__private">🔒 Privado</span>' : ""}</div><p class="lot-chat-bubble__text">${this.escape(String(message.text || ""))}</p>${this.time(message) ? `<time class="lot-chat-bubble__time">${this.escape(this.time(message))}</time>` : ""}</div>`;
        this.messages.appendChild(article);
        while (this.messages.children.length > CHAT_CONFIG.maxMessagesPerRoom) this.messages.firstElementChild?.remove();
        if (autoScroll) this.scrollBottom();
    }

    scrollBottom() { if (this.messages) requestAnimationFrame(() => { this.messages.scrollTop = this.messages.scrollHeight; }); }
    clear() { if (this.messages) this.messages.innerHTML = ""; if (this.input) this.input.value = ""; this.visibility = "public"; this.recipientIds = []; this.renderPrivacy(); }
    escape(value) { return String(value).replace(/[&<>'"]/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", "'":"&#39;", '"':"&quot;" }[char])); }
}

export const loteriaChatUI = new LoteriaChatUI();
