"use strict";

import { editorState } from "./editor-state.js";
import { LoadState } from "./annotations.js";
import { MAX_IMAGE_SCALE, MIN_IMAGE_SCALE } from "../config.js";


/**
 * Identifies the mode used to move the image: none, middle mouse button or move button
 * of the left toolbar.
 * Used to avoid conflicts between the different ways of moving the image.
 */
export const ImageMoveMode  = Object.freeze({
    NONE: "none",
    MIDDLE_MOUSE: "middleMouse",
    MOVE_BUTTON: "moveButton"
});

/**
 * Direction of the zoom: IN enlarges the image, OUT shrinks it.
 */
export const ZoomDirection = Object.freeze({
    IN: "in",
    OUT: "out"
});

/**
 * Factor by which the image scale is multiplied (zoom in) or divided (zoom out) at each step:
 * WHEEL for the mouse wheel, BUTTON for the zoom buttons of the left toolbar.
 */
export const ZoomFactor = Object.freeze({
    WHEEL: 1.1,
    BUTTON: 1.4,
});


export const renderer = {
    canvasContainer: null,
    dpr: 1,
    upperCanvas: null,
    lowerCanvas: null,
    uctx: null,
    lctx: null,
    canvasMessage: null,

    // Bound event handler references.
    // Stored so the same function reference can be used with
    // addEventListener() and removeEventListener().
    bound: {},

    // Page coordinates of the previous mouse position during image movement
    oldPageX: 0,
    oldPageY: 0,

    // Currently active image movement mode (NONE, MIDDLE_MOUSE, MOVE_BUTTON),
    // used to avoid conflicts between types of movement
    imageMoveMode: ImageMoveMode.NONE,

    // A temporary bounding box used to show graphically the result of an action,
    // without having to save anything in the annotation
    temporaryBoundingBox: null,

    // Callback called when the mouse is above a bounding box
    onBoundingBoxHover: null,

    init() {
        this.canvasContainer = document.getElementById("canvas-container");
        this.dpr = window.devicePixelRatio || 1;
        this.upperCanvas = document.getElementById("upper-canvas");
        this.lowerCanvas = document.getElementById("lower-canvas");
        this.uctx = this.upperCanvas.getContext("2d");
        this.lctx = this.lowerCanvas.getContext("2d");
        this.canvasMessage = document.getElementById("canvas-message");

        this.bound.startMoveImage = (e) => {
            if (e.button === 1) {  // middle click
                this.startMoveImage(ImageMoveMode.MIDDLE_MOUSE, e.pageX, e.pageY);
            }
        }
        this.bound.stopMoveImage = (e) => {
            if (e.button === 1) {  // middle click
                this.stopMoveImage(ImageMoveMode.MIDDLE_MOUSE);
            }
        }
        this.bound.moveImage = (e) => this.moveImage(e);

        this.bound.zoomImage =  (e) => {
            e.preventDefault();
            if (e.deltaY < 0) {
                // Scroll up --> zoom IN
                this.zoomImage(ZoomDirection.IN, ZoomFactor.WHEEL, e.pageX, e.pageY);
            } else {
                // Scroll down --> zoom OUT
                this.zoomImage(ZoomDirection.OUT, ZoomFactor.WHEEL, e.pageX, e.pageY);
            }
        }

        this.canvasContainer.addEventListener("contextmenu", (e) => {
            e.preventDefault();
        });
        
        const observer = new ResizeObserver(() => this.resize());
        observer.observe(this.canvasContainer);

        this.bound.showAnnotationNames = (e) => this.showAnnotationNames(e);
        this.bound.hideAnnotationNames = () => this.hideAnnotationNames();
    },

    resize() {
        /**
         * Resizes the width and height of both canvases (as buffer dimensions) to the physical
         * pixel dimensions of the canvas container, and draws.
         * Called by the ResizeObserver every time the canvas container changes size.
         */
        const rect = this.canvasContainer.getBoundingClientRect();
        const w = Math.round(rect.width * this.dpr);
        const h =  Math.round(rect.height * this.dpr);

        for (const c of [this.upperCanvas, this.lowerCanvas]) {
            if (c.width !== w || c.height !== h) {
                c.width = w;
                c.height = h;
            }
        }
        
        this.draw();
    },

    setInputEnabled(enabled) {
        if (enabled) {
            this.canvasContainer.addEventListener("mousedown", this.bound.startMoveImage);
            document.addEventListener("mouseup", this.bound.stopMoveImage)
            this.canvasContainer.addEventListener("wheel", this.bound.zoomImage, {passive: false});
            this.canvasContainer.addEventListener("mousemove", this.bound.showAnnotationNames);
            this.canvasContainer.addEventListener("mouseleave", this.bound.hideAnnotationNames);
        } else {
            this.canvasContainer.removeEventListener("mousedown", this.bound.startMoveImage);
            document.removeEventListener("mouseup", this.bound.stopMoveImage)
            this.canvasContainer.removeEventListener("mousemove", this.bound.moveImage);
            this.canvasContainer.removeEventListener("wheel", this.bound.zoomImage);
            this.canvasContainer.removeEventListener("mousemove", this.bound.showAnnotationNames);
            this.canvasContainer.removeEventListener("mouseleave", this.bound.hideAnnotationNames);
        }
    },

    pagePosToCanvasPos(pageX, pageY, clamp=true) {
        /**
         * Converts a point from page coordinates to canvas coordinates.
         * If the point is outside the canvas:
         * - if clamp is true, the coordinates are clamped to the canvas boundaries
         * - if clamp is false, null is returned
         */
        const rect = this.canvasContainer.getBoundingClientRect();
        let canvasX = (pageX - rect.left - window.scrollX) * this.dpr;
        let canvasY = (pageY - rect.top - window.scrollY) * this.dpr;
        if (clamp) {
            canvasX = Math.max(0, Math.min(canvasX, this.upperCanvas.width - 1));
            canvasY = Math.max(0, Math.min(canvasY, this.upperCanvas.height - 1));
            return [canvasX, canvasY];
        }
        if (
            canvasX < 0 || canvasX >= this.upperCanvas.width ||
            canvasY < 0 || canvasY >= this.upperCanvas.height
        ) {
            return null;
        } else {
            return [canvasX, canvasY];
        }
    },

    canvasPosToImagePos(canvasX, canvasY, canvasImage, allowOutside=false) {
        /**
         * Converts a point from canvas coordinates to image coordinates, according to the
         * current position and scale of the image.
         * If the point is outside the image:
         * - if allowOutside is true, the coordinates are returned anyway
         * - if allowOutside is false, null is returned
         */
        const imageX = (canvasX - canvasImage.x) / canvasImage.scale;
        const imageY = (canvasY - canvasImage.y) / canvasImage.scale;
        if (allowOutside) return [imageX, imageY];
        if (
            imageX < 0 || imageX >= canvasImage.image.width ||
            imageY < 0 || imageY >= canvasImage.image.height
        ) {
            return null;
        } else {
            return [imageX, imageY];
        }
    },
    
    startMoveImage(imageMoveMode, pageX, pageY) {
        /**
         * Starts moving the image using the specified movement mode, only if the current image
         * move mode is equal to the one given or NONE.
         * From now on, the image follows the mouse, until stopMoveImage is called.
         */
        if (
            this.imageMoveMode === ImageMoveMode.NONE ||
            this.imageMoveMode === imageMoveMode
        ) {
            this.oldPageX = pageX;
            this.oldPageY = pageY;
            this.imageMoveMode = imageMoveMode;
            this.canvasContainer.addEventListener("mousemove", this.bound.moveImage);
        }      
    },

    moveImage(e) {
        /**
         * Moves the image by the same distance the mouse moved since the previous mousemove
         * event, and draws.
         * The distance is multiplied by the device pixel ratio, since the mouse position
         * is in CSS pixels, while the image position is in canvas (physical) pixels.
         */
        const deltaX = e.pageX - this.oldPageX;
        const deltaY = e.pageY - this.oldPageY;
        const annotation = editorState.getCurrentAnnotation();
        const newX = annotation.canvasImage.x + deltaX * this.dpr;
        const newY = annotation.canvasImage.y + deltaY * this.dpr;
        annotation.updateCanvasImagePosition(newX, newY);
        this.oldPageX = e.pageX;
        this.oldPageY = e.pageY;
        this.draw();
    },

    stopMoveImage(imageMoveMode) {
        /**
         * Stops moving the image only if it was requested by the current movement mode,
         * and sets the movement mode back to NONE.
         */
        if (this.imageMoveMode === imageMoveMode) {
            this.imageMoveMode = ImageMoveMode.NONE;
            this.canvasContainer.removeEventListener("mousemove", this.bound.moveImage);
        }
    },

    zoomImage(direction, zoomFactor, pageX, pageY) {
        /**
         * Zooms the image in the given direction by the given factor, keeping mouse point still.
         * The scale is limited between MIN_IMAGE_SCALE and MAX_IMAGE_SCALE.
         */
        const annotation = editorState.getCurrentAnnotation();
        const canvasImage = annotation.canvasImage;

        const [canvasX, canvasY] = this.pagePosToCanvasPos(pageX, pageY);
        const [imageX, imageY]  = this.canvasPosToImagePos(canvasX, canvasY, canvasImage, true);

        let newScale;
        if (direction === ZoomDirection.IN) {
            newScale = canvasImage.scale *= zoomFactor;
        } else {
            newScale = canvasImage.scale /= zoomFactor;
        }
        newScale = Math.max(MIN_IMAGE_SCALE,  Math.min(MAX_IMAGE_SCALE, canvasImage.scale));
        annotation.updateCanvasImageScale(newScale);

        annotation.updateCanvasImagePosition(
            canvasX - (imageX * newScale),
            canvasY - (imageY * newScale)
        )

        this.draw();
    },

    showMessage(message) {
        this.canvasMessage.textContent = message;
        this.canvasMessage.classList.remove("hide");
    },

    clearMessage() {
        this.canvasMessage.textContent = "";
        this.canvasMessage.classList.add("hide");
    },

    clearCanvas() {
        this.clearMessage();
        this.uctx.clearRect(0, 0, this.upperCanvas.width, this.upperCanvas.height);
        this.lctx.clearRect(0, 0, this.lowerCanvas.width, this.lowerCanvas.height);
    },    
    
    draw() {
        /**
         * Clears and redraws both canvas according to the load state of the current annotation:
         * - LOADED: adapts the image to the canvas, then draws the image, the bounding boxes
         *   and the temporary bounding box.
         * - ERROR or LOADING: shows the corresponding message on the canvas
         */
        const annotation = editorState.getCurrentAnnotation();
        if (!annotation) {
            // In case the ResizeObserver fires before the annotation is ready
            return
        }
        this.clearCanvas();
        
        if (annotation.getLoadState() === LoadState.LOADED) {
            annotation.adjustCanvasImageLayout(
                this.lowerCanvas.width,
                this.lowerCanvas.height
            );

            // Apply transformations for easier annotations drawings
            const canvasImage = annotation.canvasImage;
            this.uctx.save();
            this.lctx.save();
            this.uctx.translate(canvasImage.x, canvasImage.y);
            this.lctx.translate(canvasImage.x, canvasImage.y);
            this.uctx.scale(canvasImage.scale, canvasImage.scale);
            this.lctx.scale(canvasImage.scale, canvasImage.scale);
            
            annotation.draw(this.uctx, this.lctx, canvasImage.scale, this.dpr);
            if (this.temporaryBoundingBox !== null) {
                this.temporaryBoundingBox.draw(this.uctx, this.lctx, canvasImage.scale, this.dpr);
            }

            this.uctx.restore();
            this.lctx.restore();
        } else if (annotation.getLoadState() === LoadState.ERROR) {
            this.showMessage("Error image");
        } else {
            this.showMessage("Loading...");
        }
        
    },

    resetView() {
        /**
         * Fits and centers the image in the canvas again, and draws.
         * Does nothing if the annotation is not loaded.
         */
        const annotation = editorState.getCurrentAnnotation();
        if (annotation.getLoadState() === LoadState.LOADED) {
            annotation.canvasImage.resetTransform(
                this.lowerCanvas.width,
                this.lowerCanvas.height
            );

            annotation.canvasDim = [
                this.lowerCanvas.width,
                this.lowerCanvas.height
            ];

            this.draw();
        }
    },

    showAnnotationNames(e) {
        /**
         * Highlights the visible bounding boxes under the mouse, showing their names, and
         * removes the highlight from the others.
         * For every bounding box whose highlight changes, calls onBoundingBoxHover
         * to update the corresponding annotation item.
         */
        const annotation = editorState.getCurrentAnnotation();
        const canvasImage = annotation.canvasImage;
        const [canvasX, canvasY] = this.pagePosToCanvasPos(e.pageX, e.pageY);
        const imageCoordinates = this.canvasPosToImagePos(canvasX, canvasY, canvasImage, true);

        const [imageX, imageY] = imageCoordinates;

        let drawRequired = false;  // Draws only if something changed
        for (const boundingBox of annotation.boundingBoxes) {
            if (boundingBox.hide) continue;
            const result = boundingBox.isPointInside(imageX, imageY);
            if (boundingBox.highlight !== result) {
                boundingBox.highlight = result;
                this.onBoundingBoxHover(boundingBox.id, result);
                drawRequired = true;
            }
        }
        if (drawRequired) this.draw();
    },

    hideAnnotationNames() {
        /**
         * Removes the highlight from all the highlighted bounding boxes when the mouse leaves
         * the canvas container.
         * For every highlighted bounding box, calls onBoundingBoxHover,
         * to update the corresponding annotation item.
         */
        const annotation = editorState.getCurrentAnnotation();

        let drawRequired = false;  // Draws only if something changed
        for (const boundingBox of annotation.boundingBoxes) {
            if (boundingBox.highlight) {
                boundingBox.highlight = false;
                this.onBoundingBoxHover(boundingBox.id, false);
                drawRequired = true;
            }
        }
        if (drawRequired) this.draw();
    }

};