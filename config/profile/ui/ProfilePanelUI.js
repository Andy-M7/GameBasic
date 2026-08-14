import {
    COINS_CONFIG
}
from "../../app.config.js";
import {
    escapeHTML
}
from "../../core/Utils.js";
import {
    eventBus
}
from "../../core/EventBus.js";
import {
    toast
}
from "../../ui/Toast.js";
import {
    profileService
}
from "../ProfileService.js";
import {
    avatarService
}
from "../AvatarService.js";
import { avatarEditorUI } from "./AvatarEditorUI.js";
import { marketService } from "../../market/MarketService.js";
export class ProfilePanelUI {
    constructor() {
        this.initialized =
            false;
        this.avatarURLs =
            new Set();
    }
    get header() {
        return document.getElementById(
            "headerProfile"
        );
    }
    get panel() {
        return document.getElementById(
            "profilePanel"
        );
    }
    get panelContent() {
        return document.getElementById(
            "profilePanelContent"
        );
    }
    init() {
        if (
            this.initialized
        ) {
            return;
        }
        document
            .getElementById(
                "profilePanelOverlay"
            )
            ?.addEventListener(
                "click",
                () => this.close()
            );
        eventBus.on(
            "profile:updated",
            () => {
                this.renderHeader();
            }
        );
        eventBus.on(
            "coins:updated",
            () => {
                this.renderHeader();
            }
        );
        eventBus.on(
            "profile:panel-open",
            () => {
                this.open();
            }
        );
        marketService.on(
            "market:selected",
            data => {
                if (data?.type === "profileFrames") this.renderHeader();
            }
        );
        this.initialized =
            true;
    }
    async renderHeader() {
        const profile =
            profileService.getProfile();
        if (
            !profile
            ||
            !this.header
        ) {
            if (this.header) {
                this.header.innerHTML =
                    "";
            }
            return;
        }
        this.header.innerHTML = `
            <button
                id="openProfileButton"
                class="profile-mini"
                type="button"
                aria-label="Abrir perfil"
            >
                <span id="headerAvatarSlot"></span>
                <span class="profile-mini__info">
                    <strong class="profile-mini__name">
                        ${escapeHTML(
                            profile.username
                        )}
                    </strong>
                    <span class="profile-mini__coins">
                        <span>
                            ${COINS_CONFIG.symbol}
                        </span>
                        <span>
                            ${Number(
                                profile.coins || 0
                            )}
                        </span>
                    </span>
                </span>
            </button>
        `;
        await this.renderAvatar(
            "headerAvatarSlot",
            "small"
        );
        document
            .getElementById(
                "openProfileButton"
            )
            .onclick =
            () => this.open();
    }
    async open() {
        const profile =
            profileService.getProfile();
        if (
            !profile
            ||
            !this.panel
            ||
            !this.panelContent
        ) {
            return;
        }
        const status =
            this.getStatus(
                profile
            );
        this.panelContent.innerHTML = `
            <div class="profile-panel-header">
                <h2 class="profile-panel-header__title">
                    Mi perfil
                </h2>
                <button
                    id="closeProfilePanel"
                    class="
                        button
                        button--icon
                        button--secondary
                    "
                    type="button"
                    aria-label="Cerrar"
                >
                    ✕
                </button>
            </div>
            <div class="profile-card">
                <button
                    id="changeAvatarButton"
                    class="profile-card__avatar-button"
                    type="button"
                >
                    <span id="panelAvatarSlot"></span>
                </button>
                <div class="profile-card__username">
                    ${escapeHTML(
                        profile.username
                    )}
                </div>
                <div class="profile-card__short-id">
                    ${escapeHTML(profile.shortId || "")}
                </div>
                <div class="profile-card__coins">
                    <span>
                        ${COINS_CONFIG.symbol}
                    </span>
                    <span>
                        ${Number(
                            profile.coins || 0
                        )}
                    </span>
                </div>
                <span
                    class="
                        profile-card__status
                        ${status.className}
                    "
                >
                    ${status.text}
                </span>
            </div>
            <nav class="profile-menu">
                ${this.menuItem(
                    "changeUsernameButton",
                    "✏️",
                    "Cambiar nombre"
                )}
                ${this.menuItem(
                    "settingsButton",
                    "⚙️",
                    "Configuración"
                )}
                ${this.menuItem(
                    "backupButton",
                    "💾",
                    "Copia de seguridad"
                )}
                ${this.menuItem(
                    "replaceUserButton",
                    "👤",
                    "Reemplazar usuario",
                    true
                )}
            </nav>
        `;
        await this.renderAvatar(
            "panelAvatarSlot",
            "large"
        );
        this.panel.classList.remove(
            "hidden"
        );
        this.panel.setAttribute(
            "aria-hidden",
            "false"
        );
        document.body.classList.add(
            "no-scroll"
        );
        this.bindPanel();
    }
    menuItem(
        id,
        icon,
        title,
        danger = false
    ) {
        return `
            <button
                id="${id}"
                class="
                    profile-menu__item
                    ${
                        danger
                            ? "profile-menu__item--danger"
                            : ""
                    }
                "
                type="button"
            >
                <span class="profile-menu__icon">
                    ${icon}
                </span>
                <span class="profile-menu__content">
                    <span class="profile-menu__title">
                        ${title}
                    </span>
                </span>
            </button>
        `;
    }
    bindPanel() {
        document
            .getElementById(
                "closeProfilePanel"
            )
            .onclick =
            () => this.close();
        document
            .getElementById(
                "changeAvatarButton"
            )
            .onclick =
            () => this.selectAvatar();
        document
            .getElementById(
                "changeUsernameButton"
            )
            .onclick =
            () => {
                eventBus.emit(
                    "profile:open-username-dialog"
                );
            };
        document
            .getElementById(
                "settingsButton"
            )
            .onclick =
            () => {
                eventBus.emit(
                    "ui:open-settings"
                );
            };
        document
            .getElementById(
                "backupButton"
            )
            .onclick =
            () => {
                eventBus.emit(
                    "ui:open-backup"
                );
            };
        document
            .getElementById(
                "replaceUserButton"
            )
            .onclick =
            () => {
                eventBus.emit(
                    "profile:open-replace-dialog"
                );
            };
    }
    getStatus(
        profile
    ) {
        if (
            profile.registryStatus
            ===
            "registered"
        ) {
            return {
                text:
                    "Usuario reservado",
                className:
                    "profile-card__status--permanent"
            };
        }
        if (
            profile.permanentRequested
        ) {
            return {
                text:
                    "Registro pendiente",
                className:
                    ""
            };
        }
        return {
            text:
                "Perfil temporal",
            className:
                ""
        };
    }
    async renderAvatar(
        elementId,
        size
    ) {
        const container = document.getElementById(elementId);
        if (!container) return;
        if (container.dataset.avatarUrl) {
            try { URL.revokeObjectURL(container.dataset.avatarUrl); } catch {}
            this.avatarURLs.delete(container.dataset.avatarUrl);
            delete container.dataset.avatarUrl;
        }
        await marketService.init();
        const frameIndex = marketService.getSelectedFrameIndex();
        const url = await avatarService.getAvatarURL();
        const sizeClass = size === "large" ? "avatar--large" : "avatar--small";
        const placeholderClass = size === "large" ? "avatar-placeholder--large" : "";
        if (url) { this.avatarURLs.add(url); container.dataset.avatarUrl = url; }
        container.innerHTML = `
            <span class="profile-avatar-shell ${size === "large" ? "is-large" : "is-small"}">
                ${url
                    ? `<img src="${url}" class="avatar ${sizeClass}" alt="Avatar">`
                    : `<span class="avatar-placeholder ${placeholderClass}">👤</span>`}
                <span class="profile-frame" data-frame-index="${frameIndex}" aria-hidden="true"></span>
            </span>`;
    }

    selectAvatar() {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "image/jpeg,image/png,image/webp";
        input.onchange = async () => {
            const file = input.files?.[0];
            if (!file) return;
            try {
                this.close();
                await avatarEditorUI.open(file);
            } catch (error) {
                toast.error(error.message);
            }
        };
        input.click();
    }

    close() {
        this.panel
            ?.classList.add(
                "hidden"
            );
        this.panel
            ?.setAttribute(
                "aria-hidden",
                "true"
            );
        document.body
            .classList.remove(
                "no-scroll"
            );
    }
    clearAvatarURLs() {
        for (
            const url
            of this.avatarURLs
        ) {
            URL.revokeObjectURL(
                url
            );
        }
        this.avatarURLs.clear();
    }
}
export const profilePanelUI =
    new ProfilePanelUI();
