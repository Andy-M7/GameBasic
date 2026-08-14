import { AVATAR_CONFIG } from "../app.config.js";
import { storage } from "../storage/StorageManager.js";
import { profileService } from "./ProfileService.js";

export class AvatarService {
    validateFile(file) {
        if (!(file instanceof File)) throw new Error("Archivo de imagen inválido.");
        if (!AVATAR_CONFIG.allowedTypes.includes(file.type)) throw new Error("Formato de imagen no permitido.");
        if (file.size > AVATAR_CONFIG.maxInputBytes) throw new Error(`La imagen supera el límite de ${Math.round(AVATAR_CONFIG.maxInputBytes / 1024 / 1024)} MB.`);
        return true;
    }

    async loadImage(file) {
        const url = URL.createObjectURL(file);
        try {
            const image = new Image();
            image.src = url;
            await image.decode();
            return image;
        } finally { URL.revokeObjectURL(url); }
    }

    async processFile(file, crop = {}) {
        this.validateFile(file);
        const image = await this.loadImage(file);
        const zoom = Math.max(1, Math.min(3, Number(crop.zoom) || 1));
        const offsetX = Math.max(-1, Math.min(1, Number(crop.offsetX) || 0));
        const offsetY = Math.max(-1, Math.min(1, Number(crop.offsetY) || 0));
        const minDimension = Math.min(image.naturalWidth, image.naturalHeight);
        const sourceSize = minDimension / zoom;
        const maxShiftX = Math.max(0, (image.naturalWidth - sourceSize) / 2);
        const maxShiftY = Math.max(0, (image.naturalHeight - sourceSize) / 2);
        const sourceX = (image.naturalWidth - sourceSize) / 2 + offsetX * maxShiftX;
        const sourceY = (image.naturalHeight - sourceSize) / 2 + offsetY * maxShiftY;
        const canvas = document.createElement("canvas");
        canvas.width = AVATAR_CONFIG.width;
        canvas.height = AVATAR_CONFIG.height;
        const context = canvas.getContext("2d", { alpha: false });
        if (!context) throw new Error("El navegador no permite procesar la imagen.");
        context.drawImage(image, sourceX, sourceY, sourceSize, sourceSize, 0, 0, canvas.width, canvas.height);
        return this.canvasToBlob(canvas);
    }

    canvasToBlob(canvas) {
        return new Promise((resolve, reject) => {
            canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("No se pudo procesar el avatar.")), AVATAR_CONFIG.outputType, AVATAR_CONFIG.quality);
        });
    }

    async saveAvatar(file, crop = {}) {
        const profile = profileService.getProfile();
        if (!profile) throw new Error("No existe un usuario activo.");
        const blob = await this.processFile(file, crop);
        const avatarKey = `avatar:${profile.id}`;
        await storage.avatars.set(avatarKey, { blob, mimeType: blob.type, updatedAt: Date.now(), crop: { ...crop } });
        await profileService.setAvatarKey(avatarKey);
        return { key: avatarKey, blob };
    }

    async getAvatar(profile = null) {
        const target = profile || profileService.getProfile();
        if (!target?.avatarKey) return null;
        const record = await storage.avatars.get(target.avatarKey);
        return record?.blob || null;
    }

    async getAvatarURL(profile = null) {
        const blob = await this.getAvatar(profile);
        return blob ? URL.createObjectURL(blob) : null;
    }

    async deleteAvatar() {
        const profile = profileService.getProfile();
        if (!profile) return false;
        if (profile.avatarKey) await storage.avatars.delete(profile.avatarKey);
        await profileService.setAvatarKey(null);
        return true;
    }
}

export const avatarService = new AvatarService();
