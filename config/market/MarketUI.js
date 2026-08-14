import { escapeHTML } from "../core/Utils.js";
import { modal } from "../ui/Modal.js";
import { profileService } from "../profile/ProfileService.js";
import { MARKET_CONFIG } from "../app.config.js";
import { marketService } from "./MarketService.js";

const TABS = [
    ["characters", "Personajes"],
    ["cardFrames", "Marcos cartas"],
    ["profileFrames", "Marcos perfil"]
];

export class MarketUI {
    constructor() {
        this.type = "characters";
    }

    async open(type = "characters") {
        await marketService.init();
        this.type = TABS.some(([id]) => id === type) ? type : "characters";
        this.render();
    }

    render() {
        const profile = profileService.getProfile();
        const items = marketService.catalog(this.type);

        modal.open({
            id: "gamesbasic-market",
            icon: "🛍️",
            title: "Market",
            className: "market-modal",
            body: `
                <div class="market-wallet">🪙 <strong>${Number(profile?.coins || 0)}</strong></div>
                <div class="market-tabs market-tabs--three">
                    ${TABS.map(([id, label]) => `
                        <button class="market-tab ${this.type === id ? "is-active" : ""}" data-market-type="${id}" type="button">
                            ${label}
                        </button>`).join("")}
                </div>
                <div class="market-grid">
                    ${items.map(item => this.itemHTML(item)).join("")}
                </div>`
        });

        modal.getElement()?.querySelectorAll("[data-market-type]").forEach(button => {
            button.addEventListener("click", () => {
                this.type = button.dataset.marketType;
                this.render();
            });
        });

        modal.getElement()?.querySelectorAll("[data-market-item]").forEach(button => {
            button.addEventListener("click", () => this.handleItem(button.dataset.marketItem));
        });
    }

    itemHTML(item) {
        const owned = marketService.isOwned(this.type, item.id);
        const selected = marketService.selected(this.type)?.id === item.id;

        return `
            <button class="market-item ${selected ? "is-selected" : ""}" data-market-item="${escapeHTML(item.id)}" type="button">
                <span class="market-item__preview">${this.previewHTML(item)}</span>
                <strong>${escapeHTML(item.name)}</strong>
                <span>${selected ? "✓ En uso" : owned ? "Usar" : item.price ? `🪙 ${item.price}` : "Gratis"}</span>
            </button>`;
    }

    previewHTML(item) {
        if (this.type === "characters") {
            const index = Number(item.spriteIndex) || 0;
            const cfg = MARKET_CONFIG.characterSprite;
            const col = index % cfg.columns;
            const row = Math.floor(index / cfg.columns);
            const x = cfg.columns > 1 ? col / (cfg.columns - 1) * 100 : 0;
            const y = cfg.rows > 1 ? row / (cfg.rows - 1) * 100 : 0;

            return `<span class="market-character" style="--char-x:${x}%;--char-y:${y}%;--char-size-x:${cfg.columns * 100}%;--char-size-y:${cfg.rows * 100}%"></span>`;
        }

        if (this.type === "cardFrames") {
            return `<span class="market-card-demo ${escapeHTML(item.cssClass || "gb-frame-classic")}"><span></span></span>`;
        }

        const index = Number(item.spriteIndex);
        if (index < 0) {
            return `<span class="market-profile-demo market-profile-demo--none"><span>👤</span></span>`;
        }

        return `
            <span class="market-profile-demo">
                <span class="market-profile-demo__avatar">👤</span>
                <i class="profile-frame-preview" data-frame-index="${index}" aria-hidden="true"></i>
            </span>`;
    }

    async handleItem(id) {
        try {
            if (marketService.isOwned(this.type, id)) {
                await marketService.select(this.type, id);
            } else {
                await marketService.buy(this.type, id);
            }

            this.render();
        } catch (error) {
            await modal.alert({
                title: "Market",
                icon: "🪙",
                type: "warning",
                message: error?.message || "No se pudo completar la compra.",
                buttonText: "Volver a la tienda"
            });

            // El aviso reemplaza temporalmente el modal del Market.
            // Al cerrarlo reconstruimos exactamente la pestaña anterior.
            this.render();
        }
    }
}

export const marketUI = new MarketUI();
