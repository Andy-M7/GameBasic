import { escapeHTML } from "../core/Utils.js";
import { modal } from "../ui/Modal.js";
import { toast } from "../ui/Toast.js";
import { personalChatService } from "./PersonalChatService.js";

export class FloatingChatUI {
    constructor() {
        this.root = this.bubble = this.panel = null;
        this.roomMessages = this.roomForm = null;
        this.activeTab = "personal";
        this.selectedFriendId = null;
        this.unread = 0;
        this.dragging = false;
        this.holdTimer = null;
        this.offset = { x: 0, y: 0 };
        this.storageKey = "gamesbasic_chat_bubble_position";
        this.initialized = false;
        this.hasRoom = false;
    }

    async init({ messagesId = null, formId = null, startOpen = false } = {}) {
        if (this.initialized) return true;
        await personalChatService.init();
        this.roomMessages = messagesId ? document.getElementById(messagesId) : null;
        this.roomForm = formId ? document.getElementById(formId) : null;
        this.hasRoom = Boolean(this.roomMessages && this.roomForm);
        this.createUI();
        this.bind();
        if (this.hasRoom) this.moveRoomSource();
        this.restorePosition();
        this.bindPersonalEvents();
        await this.renderFriends();
        this.initialized = true;
        if (startOpen) this.openPersonal();
        return true;
    }

    createUI() {
        this.root = document.createElement("div");
        this.root.id = "floatingUserChat";
        this.root.innerHTML = `
            <button id="floatingChatBubble" class="gb-chat-bubble" type="button" aria-label="Abrir chat" aria-expanded="false">
                <span class="gb-line-chat-icon" aria-hidden="true"><i></i><i></i><i></i></span>
                <span id="floatingChatBadge" class="gb-chat-badge hidden">0</span>
            </button>
            <section id="floatingChatPanel" class="gb-chat-panel" aria-hidden="true">
                <header class="gb-chat-panel__header">
                    <div class="gb-chat-tabs">
                        <button class="gb-chat-tab is-active" data-chat-tab="personal" type="button">👤 Personal</button>
                        ${this.hasRoom ? `<button class="gb-chat-tab" data-chat-tab="room" type="button">👥 Sala</button>` : ""}
                    </div>
                    <button id="floatingChatClose" class="gb-chat-close" type="button" aria-label="Cerrar">✕</button>
                </header>
                <div class="gb-chat-views">
                    <section id="personalChatView" class="gb-chat-view is-active">
                        <div id="personalFriendsView" class="gb-personal-friends">
                            <div class="gb-chat-own-code"><span>Tu usuario</span><button id="copyFriendCode" type="button">@${escapeHTML(personalChatService.getOwnUsername())} · ${escapeHTML(personalChatService.getOwnCode())}</button></div>
                            <div class="gb-chat-list-head"><strong>Amigos</strong><button id="addFriendButton" class="gb-mini-action" type="button" aria-label="Buscar amigo" title="Buscar amigo">⌕</button></div>
                            <div id="personalFriendsList" class="gb-friends-list"></div>
                        </div>
                        <div id="personalThreadView" class="gb-personal-thread hidden">
                            <div class="gb-thread-head"><button id="personalBackButton" type="button" aria-label="Volver">←</button><strong id="personalThreadName">Amigo</strong><span id="personalThreadStatus" class="gb-presence-dot"></span><button id="deleteFriendButton" class="gb-thread-delete" type="button" aria-label="Eliminar amigo" title="Eliminar amigo">🗑</button></div>
                            <div id="personalMessages" class="gb-personal-messages"></div>
                            <form id="personalChatForm" class="gb-personal-form">
                                <input id="personalChatInput" class="form-input" maxlength="240" placeholder="Mensaje..." autocomplete="off">
                                <button class="button button--primary" type="submit" aria-label="Enviar">➤</button>
                            </form>
                        </div>
                    </section>
                    ${this.hasRoom ? `<section id="roomChatView" class="gb-chat-view"><div id="floatingRoomBody" class="gb-room-body"></div><div id="floatingRoomComposer" class="gb-room-composer"></div></section>` : ""}
                </div>
            </section>`;
        document.body.appendChild(this.root);
        this.bubble = this.root.querySelector("#floatingChatBubble");
        this.panel = this.root.querySelector("#floatingChatPanel");
    }

    bind() {
        this.bubble.addEventListener("click", event => {
            if (this.dragging || this.bubble.dataset.justDragged === "1") { event.preventDefault(); this.bubble.dataset.justDragged = "0"; return; }
            this.toggle();
        });
        this.root.querySelector("#floatingChatClose")?.addEventListener("click", () => this.close());
        this.root.querySelectorAll("[data-chat-tab]").forEach(button => button.addEventListener("click", () => this.setTab(button.dataset.chatTab)));
        this.root.querySelector("#copyFriendCode")?.addEventListener("click", () => this.copyOwnCode());
        this.root.querySelector("#addFriendButton")?.addEventListener("click", () => this.addFriendDialog());
        this.root.querySelector("#personalBackButton")?.addEventListener("click", () => this.showFriends());
        this.root.querySelector("#deleteFriendButton")?.addEventListener("click", () => this.deleteSelectedFriend());
        this.root.querySelector("#personalChatForm")?.addEventListener("submit", event => { event.preventDefault(); this.sendPersonal(); });
        this.bindDrag();
        window.addEventListener("resize", () => this.keepInBounds());
    }

    bindPersonalEvents() {
        personalChatService.on("personal:friends", () => this.renderFriends());
        personalChatService.on("personal:presence", data => {
            this.updatePresence(data.friendId, data.online);
            this.renderFriends();
        });
        personalChatService.on("personal:message", data => {
            if (data.friendId === this.selectedFriendId) this.renderThread(data.friendId);
            if (!data.message?.mine && (!this.isOpen() || this.activeTab !== "personal")) { this.unread = Math.min(99, this.unread + 1); this.renderBadge(); }
        });
    }

    moveRoomSource() {
        this.root.querySelector("#floatingRoomBody")?.appendChild(this.roomMessages);
        this.root.querySelector("#floatingRoomComposer")?.appendChild(this.roomForm);
        document.querySelector("#roomChatSource")?.classList.add("lot-source-hidden");
        new MutationObserver(records => {
            if (this.isOpen() && this.activeTab === "room") return;
            const added = records.reduce((n, record) => n + record.addedNodes.length, 0);
            if (added) { this.unread = Math.min(99, this.unread + added); this.renderBadge(); }
        }).observe(this.roomMessages, { childList: true });
    }

    setTab(tab) {
        if (tab === "room" && !this.hasRoom) tab = "personal";
        this.activeTab = tab;
        this.root.querySelectorAll("[data-chat-tab]").forEach(button => button.classList.toggle("is-active", button.dataset.chatTab === tab));
        this.root.querySelector("#personalChatView")?.classList.toggle("is-active", tab === "personal");
        this.root.querySelector("#roomChatView")?.classList.toggle("is-active", tab === "room");
        this.unread = 0; this.renderBadge();
    }

    openPersonal() { this.open(); this.setTab("personal"); }
    openRoom() { if (this.hasRoom) { this.open(); this.setTab("room"); } }
    open() { this.panel.classList.add("is-open"); this.panel.setAttribute("aria-hidden", "false"); this.bubble.setAttribute("aria-expanded", "true"); this.unread = 0; this.renderBadge(); }
    close() { this.panel.classList.remove("is-open"); this.panel.setAttribute("aria-hidden", "true"); this.bubble.setAttribute("aria-expanded", "false"); }
    toggle() { this.isOpen() ? this.close() : this.openPersonal(); }
    isOpen() { return this.panel?.classList.contains("is-open"); }

    async renderFriends() {
        if (!this.root) return;
        const list = this.root.querySelector("#personalFriendsList");
        if (!list) return;
        const friends = personalChatService.getFriends();
        list.innerHTML = friends.length ? friends.map(friend => `
            <button class="gb-friend-row" data-friend-id="${escapeHTML(friend.key || friend.id)}" type="button">
                <span class="gb-friend-avatar">${escapeHTML((friend.username || "A").charAt(0).toUpperCase())}</span>
                <span class="gb-friend-info"><strong>${escapeHTML(friend.username || "Amigo")}</strong><small>${escapeHTML(friend.shortId || (friend.handle ? `@${friend.handle}` : ""))}</small></span>
                <span class="gb-presence-dot ${friend.online ? "is-online" : ""}" title="${friend.online ? "Conectado" : "Sin conexión confirmada"}"></span>
            </button>`).join("") : `<div class="gb-chat-empty">Aún no agregaste amigos.<br><small>Usa ⌕ y busca su nombre de usuario.</small></div>`;
        list.querySelectorAll("[data-friend-id]").forEach(button => button.addEventListener("click", () => this.openFriend(button.dataset.friendId)));
    }

    async openFriend(friendId) {
        this.selectedFriendId = friendId;
        const friend = personalChatService.getFriend(friendId);
        this.root.querySelector("#personalFriendsView")?.classList.add("hidden");
        this.root.querySelector("#personalThreadView")?.classList.remove("hidden");
        const name = this.root.querySelector("#personalThreadName");
        if (name) name.textContent = friend?.username || "Amigo";
        this.updatePresence(friendId, Boolean(friend?.online));
        await this.renderThread(friendId);
    }

    showFriends() {
        this.selectedFriendId = null;
        this.root.querySelector("#personalThreadView")?.classList.add("hidden");
        this.root.querySelector("#personalFriendsView")?.classList.remove("hidden");
        this.renderFriends();
    }

    async renderThread(friendId) {
        const box = this.root.querySelector("#personalMessages");
        if (!box || friendId !== this.selectedFriendId) return;
        const messages = await personalChatService.getMessages(friendId);
        box.innerHTML = messages.map(message => `
            <div class="gb-personal-row ${message.mine ? "is-mine" : "is-other"}">
                <div class="gb-personal-bubble"><p>${escapeHTML(message.text)}</p><time>${this.time(message.createdAt)}</time></div>
            </div>`).join("") || `<div class="gb-chat-empty">Inicia la conversación.</div>`;
        requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
    }

    async sendPersonal() {
        if (!this.selectedFriendId) return;
        const input = this.root.querySelector("#personalChatInput");
        const text = input?.value?.trim();
        if (!text) return;
        const result = await personalChatService.sendMessage(this.selectedFriendId, text);
        if (!result.sent) {
            const friend = personalChatService.getFriend(this.selectedFriendId);
            await modal.alert({ title: "Amigo desconectado", icon: "💬", type: "warning", message: `${friend?.username || "Tu amigo"} no está conectado. El mensaje no fue enviado.` });
            return;
        }
        input.value = "";
        await this.renderThread(this.selectedFriendId);
    }

    async addFriendDialog() {
        const reference = await modal.prompt({
            title: "Agregar amigo",
            icon: "➕",
            message: "Escribe su nombre de usuario o su ID GamesBasic (por ejemplo GB-ABC123). Se guardará en este dispositivo y en tus respaldos.",
            placeholder: "@usuario o GB-ABC123",
            confirmText: "Agregar"
        });
        if (!reference?.trim()) return;
        try {
            const friend = await personalChatService.addFriend({ reference });
            await this.renderFriends();
            await this.openFriend(friend.key);
            toast.success("Amigo agregado.");
        } catch (error) {
            await modal.alert({ title: "No se pudo agregar", icon: "⚠️", type: "warning", message: error?.message || "Usuario o ID inválido." });
        }
    }

    async deleteSelectedFriend() {
        if (!this.selectedFriendId) return;
        const friend = personalChatService.getFriend(this.selectedFriendId);
        if (!friend) return;
        const confirmed = await modal.confirm({
            title: "Eliminar amigo",
            icon: "🗑",
            type: "warning",
            danger: true,
            confirmText: "Eliminar",
            cancelText: "Cancelar",
            message: `¿Eliminar a ${friend.username || friend.shortId || "este amigo"}? También se borrará la conversación guardada en este dispositivo.`
        });
        if (!confirmed) return;
        const removed = await personalChatService.removeFriend(this.selectedFriendId);
        if (!removed) return;
        this.showFriends();
        toast.success("Amigo eliminado.");
    }

    async copyOwnCode() {
        const text = `@${personalChatService.getOwnUsername()} · ${personalChatService.getOwnCode()}`;
        try { await navigator.clipboard.writeText(text); toast.success("Usuario copiado."); }
        catch { await modal.alert({ title: "Tu usuario", icon: "📋", message: text }); }
    }

    updatePresence(friendId, online) {
        if (friendId !== this.selectedFriendId) return;
        this.root.querySelector("#personalThreadStatus")?.classList.toggle("is-online", Boolean(online));
    }

    renderBadge() {
        const badge = this.root?.querySelector("#floatingChatBadge");
        if (!badge) return;
        badge.textContent = String(this.unread);
        badge.classList.toggle("hidden", !this.unread);
    }

    time(timestamp) {
        if (!timestamp) return "";
        try { return new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); } catch { return ""; }
    }

    bindDrag() {
        let pointerId = null;
        this.bubble.addEventListener("pointerdown", event => {
            pointerId = event.pointerId;
            const rect = this.bubble.getBoundingClientRect();
            this.offset = { x: event.clientX - rect.left, y: event.clientY - rect.top };
            this.holdTimer = setTimeout(() => { this.dragging = true; this.bubble.classList.add("is-dragging"); this.bubble.setPointerCapture?.(pointerId); }, 320);
        });
        this.bubble.addEventListener("pointermove", event => { if (!this.dragging) return; event.preventDefault(); this.moveBubble(event.clientX - this.offset.x, event.clientY - this.offset.y); });
        const finish = () => { clearTimeout(this.holdTimer); if (this.dragging) { this.savePosition(); this.bubble.dataset.justDragged = "1"; } this.dragging = false; this.bubble.classList.remove("is-dragging"); };
        this.bubble.addEventListener("pointerup", finish); this.bubble.addEventListener("pointercancel", finish);
    }

    moveBubble(left, top) {
        const rect = this.bubble.getBoundingClientRect();
        const margin = 10;
        const x = Math.max(margin, Math.min(window.innerWidth - rect.width - margin, left));
        const y = Math.max(margin, Math.min(window.innerHeight - rect.height - margin, top));
        Object.assign(this.bubble.style, { left: `${x}px`, top: `${y}px`, right: "auto", bottom: "auto" });
    }

    savePosition() {
        const rect = this.bubble.getBoundingClientRect();
        localStorage.setItem(this.storageKey, JSON.stringify({ left: rect.left, top: rect.top }));
    }

    restorePosition() {
        try {
            const pos = JSON.parse(localStorage.getItem(this.storageKey));
            if (Number.isFinite(pos?.left) && Number.isFinite(pos?.top)) { this.moveBubble(pos.left, pos.top); return; }
        } catch {}
        requestAnimationFrame(() => { const rect = this.bubble.getBoundingClientRect(); this.moveBubble(window.innerWidth - rect.width - 14, window.innerHeight - rect.height - 76); });
    }

    keepInBounds() { if (!this.bubble) return; const rect = this.bubble.getBoundingClientRect(); this.moveBubble(rect.left, rect.top); }
}

export const floatingChatUI = new FloatingChatUI();
