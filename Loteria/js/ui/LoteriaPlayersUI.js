import { escapeHTML } from "../../../config/core/Utils.js";
import { toast } from "../../../config/ui/Toast.js";
import { personalChatService } from "../../../config/chat/PersonalChatService.js";

export class LoteriaPlayersUI {
    constructor() { this.container = null; this.localPeerId = null; this.initialized = false; }
    init() { if (this.initialized) return; this.container = document.getElementById("playersList"); this.initialized = true; }
    setLocalPeerId(peerId) { this.localPeerId = peerId || null; }

    render(players = []) {
        if (!this.container) this.init();
        if (!this.container) return;
        const list = Array.isArray(players) ? [...players] : [];
        list.sort((a, b) => Number(Boolean(b.host || b.isHost)) - Number(Boolean(a.host || a.isHost)) || String(a.username || "").localeCompare(String(b.username || ""), "es"));
        this.container.innerHTML = list.map(player => this.createHTML(player)).join("");
        this.container.querySelectorAll("[data-add-friend]").forEach(button => button.addEventListener("click", () => this.addFriend(button.dataset.addFriend, button.dataset.friendName)));
    }

    createHTML(player) {
        const username = String(player?.username || "Jugador");
        const initial = username.trim().charAt(0).toUpperCase() || "?";
        const peerId = player?.peerId || player?.connectionId || "";
        const profileId = player?.id || player?.profileId || "";
        const isLocal = Boolean(this.localPeerId && peerId === this.localPeerId);
        const isHost = Boolean(player?.host || player?.isHost);
        const offline = player?.connected === false;
        const classes = ["lot-player", isHost ? "is-host" : "", isLocal ? "is-local" : "", offline ? "is-offline" : ""].filter(Boolean).join(" ");
        const tags = [isHost ? "Host" : "", isLocal ? "Tú" : "", offline ? "Sin conexión" : ""].filter(Boolean).map(tag => `<span class="lot-player__tag">${tag}</span>`).join("");
        const friendButton = !isLocal && profileId ? `<button class="lot-player__friend" data-add-friend="${escapeHTML(profileId)}" data-friend-name="${escapeHTML(username)}" type="button" title="Agregar a amigos" aria-label="Agregar ${escapeHTML(username)} a amigos">＋</button>` : "";
        return `<article class="${classes}" data-peer-id="${escapeHTML(peerId)}">
            <div class="lot-player__avatar" aria-hidden="true">${escapeHTML(initial)}</div>
            <div class="lot-player__info"><strong class="lot-player__name">${escapeHTML(username)}</strong><div class="lot-player__tags">${tags}</div></div>
            ${friendButton}
        </article>`;
    }

    async addFriend(id, username) {
        try { await personalChatService.addFriend({ id, username }); try { await personalChatService.connect(id); } catch {} toast.success(`${username || "Jugador"} agregado a amigos.`); }
        catch (error) { toast.warning(error?.message || "No se pudo agregar el amigo."); }
    }

    clear() { if (this.container) this.container.innerHTML = ""; this.localPeerId = null; }
}

export const loteriaPlayersUI = new LoteriaPlayersUI();
