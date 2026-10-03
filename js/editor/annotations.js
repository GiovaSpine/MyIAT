"use strict";

import { DRAWING_COLORS, MAX_BOUNDING_BOXES, DRAWING_MEASUREMENTS } from "../config.js";
import { loadImage, getAnnotation } from "../api.js";
import { calculateDistance, darkenRgbColor, normalize, rgbToRgba } from "../utils.js";



export class BoundingBox {
    constructor(x1, y1, x2, y2, classObj) {
        this.x1 = x1;
        this.y1 = y1;
        this.x2 = x2;
        this.y2 = y2 ;
        this.id;
        this.classObj = classObj;
        this.highlight = false;
        this.hide = false;
    }

    draw(uctx, lctx, imageScale, dpr) {
        if (this.hide) return;

        lctx.save();
        lctx.translate(this.x1, this.y1);

        lctx.beginPath();
        lctx.rect(
            0, 0,
            this.x2 - this.x1, this.y2 - this.y1
        );

        lctx.strokeStyle = darkenRgbColor(this.classObj.color, 0.2);
        lctx.lineWidth = normalize(DRAWING_MEASUREMENTS.boundingBoxBorderLineWidth, imageScale, dpr);
        lctx.stroke();

        lctx.strokeStyle = this.classObj.color;
        lctx.lineWidth = normalize(DRAWING_MEASUREMENTS.boundingBoxLineWidth, imageScale, dpr);
        lctx.stroke();

        if (this.highlight) {
            lctx.fillStyle = rgbToRgba(this.classObj.color);
            lctx.fill();
            this.drawName(uctx, imageScale, dpr);
        }

        lctx.restore();
    }

    drawName(uctx, imageScale, dpr) {
        if (this.id) {
            uctx.save();
            uctx.translate(Math.min(this.x1, this.x2), Math.min(this.y1, this.y2));

            const fontSize = normalize(DRAWING_MEASUREMENTS.fontSize, imageScale, dpr);
            const lineWidth = normalize(DRAWING_MEASUREMENTS.boundingBoxLineWidth, imageScale, dpr);
            const padding = normalize(DRAWING_MEASUREMENTS.textPadding, imageScale, dpr);
            const x = -lineWidth;
            const y = -lineWidth - padding;

            uctx.font = `${fontSize}px sans-serif`;
            uctx.textBaseline = "bottom";
            uctx.strokeStyle = DRAWING_COLORS.textBorderColor;
            uctx.lineWidth = normalize(DRAWING_MEASUREMENTS.textBorderWidth, imageScale, dpr);
            const text = `${this.classObj.name} ${this.id}`;
            
            uctx.strokeText(text, x, y);
            uctx.fillStyle = this.classObj.color;
            uctx.fillText(text, x, y);
            uctx.restore();
        }
    }

    toJSON() {
        return {
            x1: this.x1, y1: this.y1,
            x2: this.x2, y2: this.y2,
            id: this.id,
            classObj: this.classObj,
            hide: this.hide
        };
    }

    static fromJSON(obj) {
        const boundingBox = new BoundingBox(obj.x1, obj.y1, obj.x2, obj.y2, obj.classObj);
        boundingBox.id = obj.id;
        boundingBox.hide = obj.hide;
        return boundingBox;
    }

    isPointInside(x, y) {
        const minX = Math.min(this.x1, this.x2);
        const maxX = Math.max(this.x1, this.x2);
        const minY = Math.min(this.y1, this.y2);
        const maxY = Math.max(this.y1, this.y2);
        return (
            x >= minX &&
            x <= maxX &&
            y >= minY &&
            y <= maxY
        );
    }

    getClosestVertex(x, y) {
        const vertices = [
            [this.x1, this.y1],
            [this.x2, this.y1],
            [this.x2, this.y2],
            [this.x1, this.y2]
        ];

        let closestVertex = null;
        let closestDistance = Infinity;

        for (const vertex of vertices) {
            const distance = calculateDistance([x, y], vertex);
            if (distance < closestDistance) {
                closestDistance = distance;
                closestVertex = vertex;
            }
        }
        return closestVertex;
    }

}


export const LoadState = Object.freeze({
    LOADING: "loading",
    LOADED: "loaded",
    ERROR: "error",
});


class CanvasImage {
    constructor(imageId) {
        this.imageId = imageId;
        this.image = new Image();
        this.state = LoadState.LOADING;

        // Position of the top-left corner of the image on the canvas 
        this.x = 0;
        this.y = 0;  
        this.scale = 1.0;
    }

    async loadImage() {
        try {
            await loadImage(this.image, this.imageId);
            this.state = LoadState.LOADED;
        } catch (error) {
            this.state = LoadState.ERROR;
            throw error;
        }
    }

    resetTransform(canvasWidth, canvasHeight) {
        if (this.state != LoadState.LOADED) return;
        if (this.image.width > canvasWidth || this.image.height > canvasHeight) {
            this.scale = Math.min(
                1.0,
                canvasWidth / this.image.width,
                canvasHeight / this.image.height
            );
        } else {
            this.scale = Math.min(
                canvasWidth / this.image.width,
                canvasHeight / this.image.height
            );
        }
        
        this.x = (canvasWidth - this.image.width * this.scale) / 2;
        this.y = (canvasHeight - this.image.height * this.scale) / 2;
    }

    realign(oldWidth, oldHeight, newWidth, newHeight) {
        if (this.state !== LoadState.LOADED) return;

        const drawnWidth = this.image.width * this.scale;
        const drawnHeight = this.image.height * this.scale;

        const centerXFraction = (this.x + drawnWidth / 2) / oldWidth;
        const centerYFraction = (this.y + drawnHeight / 2) / oldHeight;

        this.x = centerXFraction * newWidth - drawnWidth / 2;
        this.y = centerYFraction * newHeight - drawnHeight / 2;
    }

    draw(ctx) {
        if (this.state != LoadState.LOADED) return;
        ctx.drawImage(this.image, 0, 0, this.image.width, this.image.height);
    }

    toJSON() {
        return {
            imageId: this.imageId,
            x: this.x,
            y: this.y,
            scale: this.scale
        }
    }

    fromJSON(obj) {
        this.imageId = obj.imageId;
        this.x = obj.x;
        this.y = obj.y;
        this.scale = obj.scale;
    }
}

export class Annotation {
    constructor(imageId, imageIndex) {
        this.imageId = imageId;
        this.imageIndex = imageIndex;
        this.state = LoadState.LOADING;

        this.canvasImage = new CanvasImage(imageId)

        this.boundingBoxId = 1;
        this.boundingBoxes = [];

        // Indicates the last dimension of the canvas where the image was drawn
        this.canvasDim = null;

        this.hasUnsavedChanges = false;
    }

    isBoundingBoxesFull() {
        return this.boundingBoxes.length >= MAX_BOUNDING_BOXES;
    }

    pushBoundingBox(boundingBox) {
        if (this.isBoundingBoxesFull()) return;
        boundingBox.id = this.boundingBoxId;
        this.boundingBoxes.push(boundingBox);
        this.boundingBoxId++;
        this.hasUnsavedChanges = true;
    }

    removeBoundingBox(boundingBox) {
        const index = this.boundingBoxes.indexOf(boundingBox);
        if (index !== -1 ) {
            this.boundingBoxes.splice(index, 1);
            this.hasUnsavedChanges = true;
        }
    }

    updateBoundingBoxPosition(boundingBox, newX1, newY1, newX2, newY2) {
        if (
            boundingBox.x1 !== newX1 ||
            boundingBox.y1 !== newY1 ||
            boundingBox.x2 !== newX2 ||
            boundingBox.y2 !== newY2
        ) {
            boundingBox.x1 = newX1;
            boundingBox.y1 = newY1;
            boundingBox.x2 = newX2;
            boundingBox.y2 = newY2;
            this.hasUnsavedChanges = true;
        }
    }

    toggleBoundingBoxVisibility(boundingBox) {
        boundingBox.hide = !boundingBox.hide;
        this.hasUnsavedChanges = true;
    }

    changeBoundingBoxClass(boundingBox, classObj) {
        if (boundingBox.classObj.id !== classObj.id) {
            boundingBox.classObj = classObj;
            this.hasUnsavedChanges = true;
        }
    }

    updateCanvasImagePosition(newX, newY) {
        if (this.canvasImage.x !== newX || this.canvasImage.y !== newY) {
            this.canvasImage.x = newX;
            this.canvasImage.y = newY;
            this.hasUnsavedChanges = true;
        }
    }

    updateCanvasImageScale(newScale) {
        if (this.canvasImage.scale !== newScale) {
            this.canvasImage.scale = newScale;
            this.hasUnsavedChanges = true;
        }
    }

    adjustCanvasImageLayout(canvasWidth, canvasHeight) {
        if (this.canvasDim === null) {
            // The image is being drawn for the first time
            this.canvasImage.resetTransform(canvasWidth, canvasHeight);
            this.canvasDim = [canvasWidth, canvasHeight];
        } else if (
            this.canvasDim[0] !== canvasWidth ||
            this.canvasDim[1] !== canvasHeight
        ) {
            // The canvas dimensions changed since the image was last drawn
            this.canvasImage.realign(
                this.canvasDim[0], this.canvasDim[1],
                canvasWidth, canvasHeight
            );
            this.canvasDim = [canvasWidth, canvasHeight];
        }
    }

    draw(uctx, lctx, imageScale, dpr) {
        if (this.state !== LoadState.LOADED) return;
        
        this.canvasImage.draw(lctx);

        for (let boundingBox of this.boundingBoxes) {
            boundingBox.draw(uctx, lctx, imageScale, dpr);
        }
    }

    storageKey() {
        return `annotation-id:${this.imageId}-index:${this.imageIndex}`
    }

    toJSON() {
        return {
            imageId: this.imageId,
            imageIndex: this.imageIndex,
            canvasImage: this.canvasImage,
            boundingBoxId: this.boundingBoxId,
            boundingBoxes: this.boundingBoxes,
            canvasDim: this.canvasDim
        }
    }

    toSessionJSON() {
        return {
            ...this.toJSON(),
            hasUnsavedChanges: this.hasUnsavedChanges
        }
    }

    fromJSON(obj) {
        this.canvasImage.fromJSON(obj.canvasImage);
        this.boundingBoxId = obj.boundingBoxId;
        this.boundingBoxes = obj.boundingBoxes.map(BoundingBox.fromJSON);
        this.canvasDim = obj.canvasDim;
        this.hasUnsavedChanges = obj.hasUnsavedChanges ?? false;
    }

    async loadAnnotation() {
        const key = this.storageKey();
        const storedAnnotation = sessionStorage.getItem(key);

        if (storedAnnotation !== null) {
            this.fromJSON(JSON.parse(storedAnnotation));
            sessionStorage.removeItem(key);
            this.state = LoadState.LOADED;
        } else {
            try {
                const data = await getAnnotation(this.imageId);
                if (data !== null) {
                    this.fromJSON(data);
                }
                this.state = LoadState.LOADED;
            } catch (error) {
                this.state = LoadState.ERROR;
                throw error;
            }
        }

    }

    getLoadState() {
        /**
         * Stato complessivo per annotation e image
         */
        if (
            this.state === LoadState.ERROR ||
            this.canvasImage.state === LoadState.ERROR
        ) {
            return LoadState.ERROR;
        }
        if (
            this.state === LoadState.LOADED &&
            this.canvasImage.state === LoadState.LOADED
        ) {
            return LoadState.LOADED;
        }

        return LoadState.LOADING;
    }

}