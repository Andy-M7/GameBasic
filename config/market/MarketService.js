import { EventBus } from "../core/EventBus.js";
import { MARKET_CONFIG } from "../app.config.js";
import { storage } from "../storage/StorageManager.js";
import { profileService } from "../profile/ProfileService.js";

const TYPE_MAP = {
    characters: { catalog: "characters", owned: "ownedCharacters", selected: "selectedCharacterId" },
    cardFrames: { catalog: "cardFrames", owned: "ownedCardFrames", selected: "selectedCardFrameId" },
    profileFrames: { catalog: "profileFrames", owned: "ownedProfileFrames", selected: "selectedProfileFrameId" }
};

export class MarketService {
    constructor() {
        this.events = new EventBus();
        this.data = null;
        this.initialized = false;
        this.profileId = null;
    }

    on(name, callback) { return this.events.on(name, callback); }
    key(profileId) { return `market:${profileId}`; }

    async init() {
        await storage.init();
        await profileService.init();
        const profile = profileService.getProfile();
        if (!profile) return null;
        if (this.initialized && this.profileId === profile.id) return this.getData();
        this.profileId = profile.id;
        const saved = await storage.games.get(this.key(profile.id));
        this.data = this.normalize(saved);
        await this.save();
        this.initialized = true;
        return this.getData();
    }

    normalize(saved = {}) {
        const ownedCharacters = new Set(Array.isArray(saved.ownedCharacters) ? saved.ownedCharacters : []);
        const ownedCardFrames = new Set(Array.isArray(saved.ownedCardFrames) ? saved.ownedCardFrames : []);
        const legacyFrames = (Array.isArray(saved.ownedFrames) ? saved.ownedFrames : [])
            .map(id => String(id).replace(/^frame-/, "profile-frame-"));
        const ownedProfileFrames = new Set(Array.isArray(saved.ownedProfileFrames) ? saved.ownedProfileFrames : legacyFrames);

        ownedCharacters.add(MARKET_CONFIG.characters[0].id);
        ownedCardFrames.add(MARKET_CONFIG.cardFrames[0].id);
        ownedProfileFrames.add(MARKET_CONFIG.profileFrames[0].id);

        return {
            ownedCharacters: [...ownedCharacters],
            ownedCardFrames: [...ownedCardFrames],
            ownedProfileFrames: [...ownedProfileFrames],
            selectedCharacterId: this.validSelected("characters", saved.selectedCharacterId),
            selectedCardFrameId: this.validSelected("cardFrames", saved.selectedCardFrameId),
            selectedProfileFrameId: this.validSelected("profileFrames", saved.selectedProfileFrameId || (saved.selectedFrameId ? String(saved.selectedFrameId).replace(/^frame-/, "profile-frame-") : null)),
            updatedAt: Date.now()
        };
    }

    validSelected(type, id) {
        const list = MARKET_CONFIG[TYPE_MAP[type].catalog];
        return list.some(item => item.id === id) ? id : list[0].id;
    }

    async save() {
        const profile = profileService.getProfile();
        if (!profile || !this.data) return false;
        this.data.updatedAt = Date.now();
        await storage.games.set(this.key(profile.id), this.data);
        return true;
    }

    getData() {
        if (!this.data) return null;
        return {
            ...this.data,
            ownedCharacters: [...this.data.ownedCharacters],
            ownedCardFrames: [...this.data.ownedCardFrames],
            ownedProfileFrames: [...this.data.ownedProfileFrames]
        };
    }

    catalog(type = "characters") {
        const map = TYPE_MAP[type] || TYPE_MAP.characters;
        return MARKET_CONFIG[map.catalog];
    }

    map(type) { return TYPE_MAP[type] || TYPE_MAP.characters; }

    isOwned(type, id) {
        const map = this.map(type);
        return Boolean(this.data?.[map.owned]?.includes(id));
    }

    selected(type = "characters") {
        const map = this.map(type);
        const id = this.data?.[map.selected];
        return this.catalog(type).find(item => item.id === id) || this.catalog(type)[0];
    }

    getSelectedCharacterIndex() { return Number(this.selected("characters")?.spriteIndex || 0); }
    getSelectedCardFrame() { return this.selected("cardFrames"); }
    getSelectedProfileFrameIndex() {
        const value = this.selected("profileFrames")?.spriteIndex;
        return Number.isFinite(Number(value)) ? Number(value) : -1;
    }
    /* Compatibilidad con V1.1 */
    getSelectedFrameIndex() { return this.getSelectedProfileFrameIndex(); }

    async buy(type, id) {
        await this.init();
        const item = this.catalog(type).find(entry => entry.id === id);
        if (!item) throw new Error("Artículo no encontrado.");
        if (this.isOwned(type, id)) return this.select(type, id);
        const profile = profileService.getProfile();
        const price = Number(item.price || 0);
        if (Number(profile?.coins || 0) < price) throw new Error("No tienes suficientes monedas.");
        if (price) await profileService.addCoins(-price);
        const map = this.map(type);
        this.data[map.owned] = [...new Set([...this.data[map.owned], id])];
        await this.select(type, id);
        this.events.emit("market:purchased", { type, item });
        return item;
    }

    async grant(type, id) {
        await this.init();
        const item = this.catalog(type).find(entry => entry.id === id);
        if (!item) throw new Error("Artículo no encontrado.");
        const map = this.map(type);
        this.data[map.owned] = [...new Set([...this.data[map.owned], id])];
        await this.save();
        this.events.emit("market:granted", { type, item });
        return item;
    }

    async select(type, id) {
        await this.init();
        if (!this.isOwned(type, id)) throw new Error("Primero debes conseguir este artículo.");
        const map = this.map(type);
        this.data[map.selected] = id;
        await this.save();
        const item = this.catalog(type).find(entry => entry.id === id);
        this.events.emit("market:selected", { type, item });
        return item;
    }
}

export const marketService = new MarketService();
