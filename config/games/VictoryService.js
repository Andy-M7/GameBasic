import { STORAGE_LIMITS_CONFIG } from "../app.config.js";
import { storage } from "../storage/StorageManager.js";
import { profileService } from "../profile/ProfileService.js";

export class VictoryService {
    key(profileId) { return `stats:victories:${profileId}`; }

    async getStats() {
        await storage.init();
        await profileService.init();
        const profile = profileService.getProfile();
        if (!profile) return { totalWins: 0, byGame: {}, recent: [] };
        const saved = await storage.games.get(this.key(profile.id));
        return this.normalize(saved);
    }

    normalize(saved = {}) {
        return {
            totalWins: Math.max(0, Number(saved.totalWins) || 0),
            byGame: saved.byGame && typeof saved.byGame === "object" ? { ...saved.byGame } : {},
            recent: Array.isArray(saved.recent) ? saved.recent.slice(0, STORAGE_LIMITS_CONFIG.maxRecentWins) : []
        };
    }

    async recordWin({ id, gameId, gameName, roomCode, round, boardId, coins = 0, wonAt = Date.now() }) {
        const profile = profileService.getProfile();
        if (!profile || !id) return false;
        const stats = await this.getStats();
        if (stats.recent.some(item => item.id === id)) return false;
        stats.totalWins += 1;
        stats.byGame[gameId] = Math.max(0, Number(stats.byGame[gameId]) || 0) + 1;
        stats.recent.unshift({ id, gameId, gameName, roomCode, round, boardId, coins, wonAt });
        stats.recent = stats.recent.slice(0, STORAGE_LIMITS_CONFIG.maxRecentWins);
        await storage.games.set(this.key(profile.id), stats);
        return true;
    }
}

export const victoryService = new VictoryService();
