/* =========================================================
   GAMESBASIC
   config/profile/ProfileUI.js
   Coordinador general del perfil.
   ========================================================= */

import { eventBus } from "../core/EventBus.js";
import { profileService } from "./ProfileService.js";
import { profileCreateUI } from "./ui/ProfileCreateUI.js";
import { profilePanelUI } from "./ui/ProfilePanelUI.js";
import { profileDialogsUI } from "./ui/ProfileDialogsUI.js";

export class ProfileUI {
    constructor() {
        this.initialized = false;
    }

    get profileView() {
        return document.getElementById("profileView");
    }

    get homeView() {
        return document.getElementById("homeView");
    }

    async init() {
        if (!this.initialized) {
            profilePanelUI.init();
            profileDialogsUI.init();
            this.bindEvents();
            this.initialized = true;
        }

        await this.refresh();
    }

    async refresh() {
        const profile = profileService.getProfile();

        if (profile) {
            await this.showHome();
        } else {
            this.showCreate();
        }
    }

    showCreate() {
        this.homeView?.classList.add("hidden");

        profilePanelUI.close();

        profileCreateUI.show(
            this.profileView
        );
    }

    async showHome() {
        profileCreateUI.hide();

        this.profileView?.classList.add("hidden");
        this.homeView?.classList.remove("hidden");

        await profilePanelUI.renderHeader();
    }

    bindEvents() {
        eventBus.on(
            "profile:ui-ready",
            async () => {
                await this.showHome();
            }
        );

        eventBus.on(
            "profile:created",
            async () => {
                await profilePanelUI.renderHeader();
            }
        );

        eventBus.on(
            "profile:replaced",
            async () => {
                await this.showHome();
            }
        );

        eventBus.on(
            "backup:restored",
            async () => {
                await this.showHome();
            }
        );
    }
}

export const profileUI = new ProfileUI();