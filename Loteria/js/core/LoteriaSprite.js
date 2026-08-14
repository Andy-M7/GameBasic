/* =========================================================
   GAMESBASIC
   Loteria/js/core/LoteriaSprite.js

   Carga, caché y dibujo del sprite.
   ========================================================= */

   import {
    SPRITE_CONFIG,
    getCardName,
    getCardSpriteRect,
    isValidCardId
} from "../config/loteria.config.js";

export class LoteriaSprite {

    constructor() {
        this.image = null;
        this.objectURL = null;

        this.ready = false;
        this.loadingPromise = null;

        this.canvases =
            new Set();
    }

    /* =====================================================
       ESTADO
       ===================================================== */

    isReady() {
        return (
            this.ready &&
            this.image
        );
    }

    getImage() {
        return this.image;
    }

    /* =====================================================
       PRECARGA
       ===================================================== */

    async preload(force = false) {

        if (
            this.ready &&
            !force
        ) {
            return this.image;
        }

        if (
            this.loadingPromise &&
            !force
        ) {
            return this.loadingPromise;
        }

        this.loadingPromise =
            this.load();

        try {

            this.image =
                await this.loadingPromise;

            this.ready =
                true;

            this.redrawAll();

            return this.image;

        }
        finally {

            this.loadingPromise =
                null;
        }
    }

    /* =====================================================
       CARGA
       ===================================================== */

    async load() {

        let blob = null;

        try {

            blob =
                await this.loadFromCache();

        }
        catch (error) {

            console.warn(
                "No se pudo usar la caché del sprite:",
                error
            );
        }

        if (!blob) {

            blob =
                await this.download();

        }

        if (!blob) {

            throw new Error(
                "No se pudo descargar el sprite."
            );
        }

        return this.imageFromBlob(
            blob
        );
    }

    /* =====================================================
       CACHE STORAGE
       ===================================================== */

    getCacheRequestURL() {

        return (
            SPRITE_CONFIG.url +
            "?gb_sprite=" +
            encodeURIComponent(
                SPRITE_CONFIG.cacheKey
            )
        );
    }

    async loadFromCache() {

        if (
            !("caches" in globalThis)
        ) {
            return null;
        }

        const cache =
            await caches.open(
                SPRITE_CONFIG.cacheName
            );

        const requestURL =
            this.getCacheRequestURL();

        const cached =
            await cache.match(
                requestURL
            );

        if (cached) {

            return cached.blob();
        }

        const response =
            await fetch(
                SPRITE_CONFIG.url,
                {
                    cache:
                        "no-store"
                }
            );

        if (!response.ok) {

            throw new Error(
                `Sprite HTTP ${response.status}`
            );
        }

        await cache.put(
            requestURL,
            response.clone()
        );

        return response.blob();
    }

    /* =====================================================
       DESCARGA DIRECTA
       ===================================================== */

    async download() {

        const response =
            await fetch(
                SPRITE_CONFIG.url,
                {
                    cache:
                        "no-store"
                }
            );

        if (!response.ok) {

            throw new Error(
                `No se pudo descargar el sprite (${response.status}).`
            );
        }

        return response.blob();
    }

    /* =====================================================
       BLOB → IMAGE
       ===================================================== */

    async imageFromBlob(blob) {

        if (
            this.objectURL
        ) {
            URL.revokeObjectURL(
                this.objectURL
            );
        }

        this.objectURL =
            URL.createObjectURL(
                blob
            );

        const image =
            new Image();

        image.decoding =
            "async";

        image.src =
            this.objectURL;

        try {

            if (
                typeof image.decode ===
                "function"
            ) {

                await image.decode();

            }
            else {

                await new Promise(
                    (
                        resolve,
                        reject
                    ) => {

                        image.onload =
                            resolve;

                        image.onerror =
                            reject;
                    }
                );
            }

        }
        catch {

            throw new Error(
                "No se pudo abrir el sprite de Lotería."
            );
        }

        if (
            image.naturalWidth !==
                SPRITE_CONFIG.width ||
            image.naturalHeight !==
                SPRITE_CONFIG.height
        ) {

            console.warn(
                "El sprite no mide 1024×1536:",
                image.naturalWidth,
                image.naturalHeight
            );
        }

        return image;
    }

    /* =====================================================
       CANVAS
       ===================================================== */

    createCanvas(
        cardId,
        className = ""
    ) {

        const canvas =
            document.createElement(
                "canvas"
            );

        canvas.dataset.cardId =
            String(cardId);

        if (className) {

            canvas.className =
                className;
        }

        this.canvases.add(
            canvas
        );

        this.draw(
            cardId,
            canvas
        );

        return canvas;
    }

    draw(
        cardId,
        canvas
    ) {

        if (
            !canvas ||
            !isValidCardId(cardId)
        ) {
            return false;
        }

        const crop =
            getCardSpriteRect(
                cardId
            );

        if (!crop) {
            return false;
        }

        canvas.width =
            crop.width;

        canvas.height =
            crop.height;

        const context =
            canvas.getContext(
                "2d"
            );

        if (!context) {
            return false;
        }

        context.clearRect(
            0,
            0,
            crop.width,
            crop.height
        );

        if (
            this.ready &&
            this.image
        ) {

            context.drawImage(
                this.image,

                crop.x,
                crop.y,
                crop.width,
                crop.height,

                0,
                0,
                crop.width,
                crop.height
            );

            return true;
        }

        this.drawPlaceholder(
            context,
            cardId,
            crop
        );

        return false;
    }

    /* =====================================================
       PLACEHOLDER
       ===================================================== */

    drawPlaceholder(
        context,
        cardId,
        crop
    ) {

        context.fillStyle =
            "#e2e8f0";

        context.fillRect(
            0,
            0,
            crop.width,
            crop.height
        );

        context.fillStyle =
            "#0f172a";

        context.textAlign =
            "center";

        context.font =
            "bold 18px sans-serif";

        context.fillText(
            String(cardId),
            crop.width / 2,
            crop.height / 2 - 10
        );

        context.font =
            "11px sans-serif";

        context.fillText(
            getCardName(cardId),
            crop.width / 2,
            crop.height / 2 + 12,
            crop.width - 8
        );
    }

    /* =====================================================
       REDIBUJAR
       ===================================================== */

    redrawAll() {

        for (
            const canvas
            of this.canvases
        ) {

            if (
                !canvas.isConnected
            ) {

                this.canvases.delete(
                    canvas
                );

                continue;
            }

            this.draw(
                Number(
                    canvas.dataset.cardId
                ),
                canvas
            );
        }
    }

    /* =====================================================
       BORRAR CACHÉ
       ===================================================== */

    async clearCache() {

        if (
            !("caches" in globalThis)
        ) {
            return false;
        }

        const cache =
            await caches.open(
                SPRITE_CONFIG.cacheName
            );

        return cache.delete(
            this.getCacheRequestURL()
        );
    }

    /* =====================================================
       DESTRUIR
       ===================================================== */

    destroy() {

        if (
            this.objectURL
        ) {

            URL.revokeObjectURL(
                this.objectURL
            );
        }

        this.objectURL = null;
        this.image = null;

        this.ready = false;

        this.canvases.clear();
    }

}

export const loteriaSprite =
    new LoteriaSprite();
