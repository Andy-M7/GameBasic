import { APP_CONFIG } from "./app.config.js";
import { appState } from "./core/AppState.js";
import { eventBus } from "./core/EventBus.js";
import { storage } from "./storage/StorageManager.js";
import { profileService } from "./profile/ProfileService.js";
import { profileUI } from "./profile/ProfileUI.js";
import { gamesUI } from "./games/GamesUI.js";
import { backupUI } from "./backup/BackupUI.js";
import { modal } from "./ui/Modal.js";
import { fullscreenUI } from "./ui/FullscreenUI.js";
import { floatingChatUI } from "./chat/FloatingChatUI.js";
import { personalChatService } from "./chat/PersonalChatService.js";
import { marketUI } from "./market/MarketUI.js";
import { victoryUI } from "./games/VictoryUI.js";
import "./ui/Toast.js";
import { loadingScreen } from "./ui/LoadingScreen.js";

const THEMES = new Set(["dark", "neon", "light", "system"]);
const LAYOUTS = new Set(["compact", "classic", "comfortable"]);
let systemMedia = null;

function applyAppearance(settings = {}) {
    const root = document.documentElement;
    const theme = THEMES.has(settings.theme) ? settings.theme : "dark";
    const layout = LAYOUTS.has(settings.uiLayout) ? settings.uiLayout : "classic";

    if (theme === "system") {
        systemMedia ||= matchMedia("(prefers-color-scheme: light)");
        root.dataset.theme = systemMedia.matches ? "light" : "dark";
    } else {
        root.dataset.theme = theme;
    }
    root.dataset.uiLayout = layout;
}

function settingToggle(id, icon, title, description, checked) {
    return `<label class="setting-row app-setting-row">
        <span class="app-setting-icon" aria-hidden="true">${icon}</span>
        <span class="setting-row__content"><strong class="setting-row__title">${title}</strong><span class="setting-row__description">${description}</span></span>
        <input id="${id}" type="checkbox" ${checked ? "checked" : ""}>
    </label>`;
}

function openSettings() {
    const settings = appState.getSettings();
    modal.open({
        id: "settings-modal",
        icon: "⚙️",
        title: "Configuración",
        body: `<div class="setting-list">
            ${settingToggle("settingSound", "🔊", "Sonido", "Sonidos de GamesBasic y de los juegos.", settings.sound)}
            ${settingToggle("settingVibration", "📳", "Vibración", "Respuesta táctil en dispositivos compatibles.", settings.vibration)}
            ${settingToggle("settingPassiveDownload", "⬇️", "Carga optimizada", "Prepara recursos pesados después de abrir la interfaz.", settings.passiveDownload)}
            <label class="form-group app-setting-select"><span class="form-label">🎨 Tema</span>
                <select id="settingTheme" class="form-input">
                    <option value="dark" ${settings.theme === "dark" ? "selected" : ""}>Clásico V1</option>
                    <option value="neon" ${settings.theme === "neon" ? "selected" : ""}>Neón</option>
                    <option value="light" ${settings.theme === "light" ? "selected" : ""}>Claro</option>
                    <option value="system" ${settings.theme === "system" ? "selected" : ""}>Seguir sistema</option>
                </select>
            </label>
            <label class="form-group app-setting-select"><span class="form-label">📱 Diseño responsive</span>
                <select id="settingLayout" class="form-input">
                    <option value="compact" ${settings.uiLayout === "compact" ? "selected" : ""}>Compacto</option>
                    <option value="classic" ${!settings.uiLayout || settings.uiLayout === "classic" ? "selected" : ""}>Clásico V1</option>
                    <option value="comfortable" ${settings.uiLayout === "comfortable" ? "selected" : ""}>Cómodo</option>
                </select>
            </label>
        </div>`,
        footer: `<button id="cancelSettings" class="button button--secondary" type="button">Cancelar</button><button id="saveSettings" class="button button--primary" type="button">Guardar</button>`
    });

    modal.query("#cancelSettings")?.addEventListener("click", () => modal.close());
    modal.query("#saveSettings")?.addEventListener("click", async () => {
        const updated = {
            theme: modal.query("#settingTheme")?.value || "dark",
            uiLayout: modal.query("#settingLayout")?.value || "classic",
            sound: Boolean(modal.query("#settingSound")?.checked),
            vibration: Boolean(modal.query("#settingVibration")?.checked),
            passiveDownload: Boolean(modal.query("#settingPassiveDownload")?.checked)
        };
        await storage.saveSettings(updated);
        applyAppearance(updated);
        modal.close();
        eventBus.emit("ui:toast", { type: "success", message: "Configuración guardada." });
    });
}

async function ensureChat() {
    if (!profileService.getProfile()) return false;
    await personalChatService.init();
    await floatingChatUI.init();
    return true;
}

function bindMainNavigation() {
    document.getElementById("navGamesButton")?.addEventListener("click", () => document.getElementById("homeView")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    document.getElementById("navChatButton")?.addEventListener("click", async () => {
        if (!profileService.getProfile()) return modal.alert({ title: "Crea tu jugador", icon: "👤", type: "warning", message: "Necesitas un jugador para usar el chat personal." });
        await ensureChat();
        floatingChatUI.openPersonal();
    });
    document.getElementById("navMarketButton")?.addEventListener("click", async () => {
        if (!profileService.getProfile()) return modal.alert({ title: "Crea tu jugador", icon: "👤", type: "warning", message: "Necesitas un jugador para entrar al Market." });
        await marketUI.open();
    });
    victoryUI.bind("#victoriesButton");
}

function bindEvents() {
    eventBus.on("ui:open-settings", openSettings);
    eventBus.on("settings:saved", settings => applyAppearance(settings));
    eventBus.on("profile:created", () => setTimeout(() => ensureChat().catch(console.warn), 50));
    eventBus.on("profile:replaced", () => { personalChatService.destroy(); setTimeout(() => ensureChat().catch(console.warn), 50); });
    window.addEventListener("online", () => eventBus.emit("ui:toast", { type: "success", message: "Conexión recuperada." }));
    window.addEventListener("offline", () => eventBus.emit("ui:toast", { type: "warning", message: "Sin Internet. Tus datos locales siguen disponibles." }));
}

async function initialize() {
    try {
        loadingScreen.show("Preparando GamesBasic...");
        loadingScreen.setProgress(10);
        bindEvents();
        bindMainNavigation();
        fullscreenUI.bind("#fullscreenButton");

        loadingScreen.setText("Preparando almacenamiento...");
        await storage.init();
        loadingScreen.setProgress(38);
        applyAppearance(appState.getSettings());

        loadingScreen.setText("Buscando jugador...");
        await profileService.init();
        loadingScreen.setProgress(62);
        backupUI.init();

        loadingScreen.setText("Preparando interfaz...");
        await profileUI.init();
        gamesUI.init();
        loadingScreen.setProgress(90);

        appState.setInitialized(true);
        await loadingScreen.complete("Listo");

        /* Chat/PeerJS y recursos cosméticos se cargan después de mostrar la app. */
        if (profileService.getProfile()) setTimeout(() => ensureChat().catch(error => console.warn("Chat personal:", error)), 120);
        if (APP_CONFIG.debug) console.info("GamesBasic iniciado correctamente.");
    } catch (error) {
        console.error("Error iniciando GamesBasic:", error);
        loadingScreen.hide();
        await modal.alert({ title: "Error al iniciar", icon: "⚠️", type: "error", message: error?.message || "No se pudo iniciar GamesBasic." });
    }
}

initialize();
