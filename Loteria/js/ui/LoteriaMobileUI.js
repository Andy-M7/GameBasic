export class LoteriaMobileUI {
    constructor() {
        this.initialized = false;
        this.leaving = false;
    }

    init() {
        if (this.initialized) return;
        document.documentElement.classList.add("lot-mobile-app");
        this.bindPlayers();
        this.bindHost();
        this.watchGameView();
        this.initialized = true;
    }

    bindPlayers() {
        const panel = document.getElementById("lotPlayersPanel");
        const toggle = document.getElementById("lotPlayersToggle");
        const close = document.getElementById("closePlayersDrawer");
        toggle?.addEventListener("click", () => this.togglePopup(panel));
        close?.addEventListener("click", () => this.closePopup(panel));
    }

    bindHost() {
        const panel = document.getElementById("hostControls");
        document.getElementById("lotHostToggle")?.addEventListener("click", () => this.togglePopup(panel));
        document.getElementById("lotHostClose")?.addEventListener("click", () => this.closePopup(panel));
    }

    togglePopup(panel) {
        if (!panel) return;
        const open = !panel.classList.contains("is-open");
        document.querySelectorAll(".lot-host-popup.is-open, .lot-players-popup.is-open")
            .forEach(item => item.classList.remove("is-open"));
        panel.classList.toggle("is-open", open);
        panel.setAttribute("aria-hidden", String(!open));
    }

    closePopup(panel) {
        panel?.classList.remove("is-open");
        panel?.setAttribute("aria-hidden", "true");
    }

    watchGameView() {
        const view = document.getElementById("gameView");
        if (!view) return;
        const update = () => document.documentElement.classList.toggle("lot-in-game", !view.classList.contains("hidden"));
        update();
        new MutationObserver(update).observe(view, { attributes: true, attributeFilter: ["class"] });
    }
}

export const loteriaMobileUI = new LoteriaMobileUI();
