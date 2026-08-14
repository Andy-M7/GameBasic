import { escapeHTML } from "../core/Utils.js";
import { modal } from "../ui/Modal.js";
import { victoryService } from "./VictoryService.js";

export class VictoryUI {
    async open() {
        const stats = await victoryService.getStats();
        const loteriaWins = Number(stats.byGame?.loteria || 0);
        modal.open({
            id: "victories-modal",
            icon: "🏆",
            title: "Mis victorias",
            className: "victories-modal",
            body: `
                <div class="victory-total"><span>Victorias totales</span><strong>${stats.totalWins}</strong></div>
                <div class="victory-game-row"><span>Lotería</span><strong>${loteriaWins}</strong></div>
                <h3 class="victory-subtitle">Recientes</h3>
                <div class="victory-list">
                    ${stats.recent.length ? stats.recent.map(item => `
                        <div class="victory-row">
                            <div><strong>${escapeHTML(item.gameName || item.gameId || "Juego")}</strong><small>${escapeHTML(item.roomCode || "")} · ronda ${Number(item.round || 1)}</small></div>
                            <span>+${Number(item.coins || 0)} 🪙</span>
                        </div>`).join("") : `<p class="victory-empty">Aún no registras victorias.</p>`}
                </div>`
        });
    }

    bind(selector) {
        document.querySelectorAll(selector).forEach(button => {
            if (button.dataset.victoryBound === "1") return;
            button.dataset.victoryBound = "1";
            button.addEventListener("click", () => this.open());
        });
    }
}

export const victoryUI = new VictoryUI();
