import { modal } from "../../ui/Modal.js";
import { avatarService } from "../AvatarService.js";
import { eventBus } from "../../core/EventBus.js";

export class AvatarEditorUI {
    constructor() { this.file = null; this.url = null; this.zoom = 1; this.panX = 0; this.panY = 0; this.drag = null; }

    async open(file) {
        avatarService.validateFile(file);
        this.cleanup();
        this.file = file;
        this.url = URL.createObjectURL(file);
        this.zoom = 1; this.panX = 0; this.panY = 0;
        modal.open({
            id: "avatar-editor",
            icon: "🖼️",
            title: "Ajustar foto",
            className: "avatar-editor-modal",
            closeOnOverlay: false,
            body: `
                <div class="avatar-editor">
                    <div id="avatarCropStage" class="avatar-crop-stage"><img id="avatarCropImage" src="${this.url}" alt="Vista previa"></div>
                    <p class="avatar-editor__hint">Arrastra la imagen para elegir qué parte quedará visible en el círculo.</p>
                    <label class="avatar-zoom-row"><span>Zoom</span><input id="avatarZoom" type="range" min="1" max="3" step="0.05" value="1"></label>
                </div>`,
            footer: `<button id="avatarCancel" class="button button--secondary" type="button">Cancelar</button><button id="avatarSave" class="button button--primary" type="button">Guardar</button>`
        });
        this.bind();
        requestAnimationFrame(() => this.applyTransform());
    }

    bind() {
        const stage = modal.query("#avatarCropStage");
        const zoom = modal.query("#avatarZoom");
        zoom?.addEventListener("input", () => { this.zoom = Number(zoom.value) || 1; this.clampPan(); this.applyTransform(); });
        stage?.addEventListener("pointerdown", event => {
            stage.setPointerCapture?.(event.pointerId);
            this.drag = { x: event.clientX, y: event.clientY, panX: this.panX, panY: this.panY };
        });
        stage?.addEventListener("pointermove", event => {
            if (!this.drag) return;
            this.panX = this.drag.panX + (event.clientX - this.drag.x);
            this.panY = this.drag.panY + (event.clientY - this.drag.y);
            this.clampPan(); this.applyTransform();
        });
        const end = () => { this.drag = null; };
        stage?.addEventListener("pointerup", end); stage?.addEventListener("pointercancel", end);
        modal.query("#avatarCancel")?.addEventListener("click", () => { modal.close(); this.cleanup(); });
        modal.query("#avatarSave")?.addEventListener("click", () => this.save());
    }

    imageMetrics() {
        const stage = modal.query("#avatarCropStage");
        const image = modal.query("#avatarCropImage");
        if (!stage || !image?.naturalWidth) return null;
        const view = stage.clientWidth;
        const baseScale = Math.max(view / image.naturalWidth, view / image.naturalHeight);
        const baseWidth = image.naturalWidth * baseScale;
        const baseHeight = image.naturalHeight * baseScale;
        const width = baseWidth * this.zoom;
        const height = baseHeight * this.zoom;
        return { view, baseWidth, baseHeight, width, height, maxX: Math.max(0, (width - view) / 2), maxY: Math.max(0, (height - view) / 2) };
    }

    clampPan() {
        const m = this.imageMetrics(); if (!m) return;
        this.panX = Math.max(-m.maxX, Math.min(m.maxX, this.panX));
        this.panY = Math.max(-m.maxY, Math.min(m.maxY, this.panY));
    }

    applyTransform() {
        const image = modal.query("#avatarCropImage");
        const m = this.imageMetrics();
        if (!image || !m) return;
        image.style.width = `${m.baseWidth}px`;
        image.style.height = `${m.baseHeight}px`;
        image.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoom})`;
    }

    cropData() {
        const m = this.imageMetrics();
        if (!m) return { zoom: this.zoom, offsetX: 0, offsetY: 0 };
        return {
            zoom: this.zoom,
            offsetX: m.maxX ? -this.panX / m.maxX : 0,
            offsetY: m.maxY ? -this.panY / m.maxY : 0
        };
    }

    async save() {
        const button = modal.query("#avatarSave");
        if (button) button.disabled = true;
        try {
            await avatarService.saveAvatar(this.file, this.cropData());
            modal.close(); this.cleanup();
            eventBus.emit("profile:updated");
            eventBus.emit("ui:toast", { type: "success", message: "Foto actualizada." });
        } catch (error) {
            if (button) button.disabled = false;
            await modal.alert({ title: "Foto de perfil", icon: "⚠️", type: "error", message: error?.message || "No se pudo guardar la foto." });
        }
    }

    cleanup() { if (this.url) URL.revokeObjectURL(this.url); this.url = null; this.file = null; this.drag = null; }
}

export const avatarEditorUI = new AvatarEditorUI();
