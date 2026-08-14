import { escapeHTML } from "../core/Utils.js";
import { GAME_STATUS } from "./games.data.js";

export class BaseGameCard {
    constructor(game) {
        if (!game?.id) throw new Error("BaseGameCard necesita un juego válido.");
        this.game = game;
    }

    isAvailable() { return this.game.status === GAME_STATUS.AVAILABLE; }

    getStatusData() {
        if (this.game.status === GAME_STATUS.AVAILABLE) return { text: "Disponible", css: "game-card__status--available" };
        if (this.game.status === GAME_STATUS.COMING_SOON) return { text: "Próximamente", css: "game-card__status--soon" };
        return { text: "No disponible", css: "game-card__status--disabled" };
    }

    renderMeta() {
        const items = [];
        if (this.game.maxPlayers) items.push(`<span class="game-card__meta-item">👥 Hasta ${Number(this.game.maxPlayers)}</span>`);
        if (this.game.online) items.push(`<span class="game-card__meta-item">🌐 Online</span>`);
        if (this.game.local) items.push(`<span class="game-card__meta-item">🏠 Local</span>`);
        return items.join("");
    }

    renderCover() {
        if (this.game.cover) {
            return `<img class="game-card__image" src="${escapeHTML(this.game.cover)}" alt="" loading="lazy"><span class="game-card__image-overlay"></span>`;
        }
        return `<span class="game-card__icon">${escapeHTML(this.game.icon || "🎮")}</span>`;
    }

    render() {
        const game = this.game;
        const status = this.getStatusData();
        const disabled = !this.isAvailable();
        const classes = ["game-card", game.featured ? "game-card--featured" : "", disabled ? "game-card--disabled" : ""].filter(Boolean).join(" ");
        return `<article class="${classes}" data-game-card="${escapeHTML(game.id)}">
            <a class="game-card__link" href="${disabled ? "#" : escapeHTML(game.route || "#")}" data-game-link="${escapeHTML(game.id)}" ${disabled ? 'aria-disabled="true" tabindex="-1"' : ""}>
                <div class="game-card__cover">${this.renderCover()}<span class="game-card__status ${status.css}">${status.text}</span></div>
                <div class="game-card__content">
                    <h3 class="game-card__title">${escapeHTML(game.name)}</h3>
                    <p class="game-card__description">${escapeHTML(game.description || "")}</p>
                    <div class="game-card__meta">${this.renderMeta()}</div>
                    <div class="game-card__actions"><span class="button ${disabled ? "button--secondary" : "button--primary"}">${disabled ? "Próximamente" : "Jugar →"}</span></div>
                </div>
            </a>
        </article>`;
    }
}
