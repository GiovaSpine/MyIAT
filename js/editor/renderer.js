"use strict";

import { editorState } from "./editor-state.js";
import { LoadState } from "./annotations.js";


/**
 * Identifies the mode used to move the image.
 * Used to ensure mutual exclusion between the different ways of moving the image.
 */
export const ImageMoveMode  = Object.freeze({
    NONE: "none",
    MIDDLE_MOUSE: "middleMouse",
    MOVE_BUTTON: "moveButton"
});

/**
 * ...
 */
export const ZoomDirection = Object.freeze({
    IN: "in",
    OUT: "out"
});

/**
 * ...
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

    // ...
    boundStartMoveImage: null,
    boundStopMoveImage: null,
    boundMoveImage: null,
    boundZoomImage: null,
    boundShowAnnotationNames: null,

    // Page coordinates of the previous mouse position during image movement
    oldPageX: 0,
    oldPageY: 0,

    // Currently active image movement mode
    imageMoveMode: ImageMoveMode.NONE,

    // ...
    MIN_IMAGE_SCALE: 0.1,
    MAX_IMAGE_SCALE: 10,

    // ...
    temporaryDraw: null,


    init() {
        this.canvasContainer = document.getElementById("canvas-container");
        this.dpr = window.devicePixelRatio || 1;
        this.upperCanvas = document.getElementById("upper-canvas");
        this.lowerCanvas = document.getElementById("lower-canvas");
        this.uctx = this.upperCanvas.getContext("2d");
        this.lctx = this.lowerCanvas.getContext("2d");
        this.canvasMessage = document.getElementById("canvas-message");

        // POSITION CONTROL
        this.boundStartMoveImage = (e) => {
            if (e.button === 1) {  // middle click
                this.startMoveImage(ImageMoveMode.MIDDLE_MOUSE, e.pageX, e.pageY);
            }
        }
        this.boundStopMoveImage = (e) => {
            if (e.button === 1) {  // middle click
                this.stopMoveImage(ImageMoveMode.MIDDLE_MOUSE);
            }
        }
        this.boundMoveImage = (e) => this.moveImage(e);

        // ZOOM AND SCALE CONTROL
        this.boundZoomImage =  (e) => {
            e.preventDefault();
            if (e.deltaY < 0) {
                // Scroll up --> zoom IN
                this.zoomImage(ZoomDirection.IN, ZoomFactor.WHEEL, e.pageX, e.pageY);
            } else {
                // Scroll down --> zoom OUT
                this.zoomImage(ZoomDirection.OUT, ZoomFactor.WHEEL, e.pageX, e.pageY);
            }
        }

        // PREVENT RIGHT MOUSE CLICK
        this.canvasContainer.addEventListener("contextmenu", (e) => {
            e.preventDefault();
        });
        
        // RESIZE
        window.addEventListener("resize", () => this.resize());

        // SHOW ANNOTATION NAMES
        this.boundShowAnnotationNames = (e) => this.showAnnotationNames(e);
    },


    resize() {
        /*
        Resizes the canvas width and height (as buffer dimensions) to the phisical pixel
        dimensions of the canvas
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
            this.canvasContainer.addEventListener("mousedown", this.boundStartMoveImage);
            document.addEventListener("mouseup", this.boundStopMoveImage)
            this.canvasContainer.addEventListener("wheel", this.boundZoomImage, {passive: false});
            this.canvasContainer.addEventListener("mousemove", this.boundShowAnnotationNames);
        } else {
            this.canvasContainer.removeEventListener("mousedown", this.boundStartMoveImage);
            document.removeEventListener("mouseup", this.boundStopMoveImage)
            this.canvasContainer.removeEventListener("mousemove", this.boundMoveImage);
            this.canvasContainer.removeEventListener("wheel", this.boundZoomImage);
            this.canvasContainer.removeEventListener("mousemove", this.boundShowAnnotationNames);
        }
    },

    pagePosToCanvasPos(pageX, pageY, clamp=true) { 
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
         * Starts moving the image using the specified movement mode.
         */
        if (
            this.imageMoveMode === ImageMoveMode.NONE ||
            this.imageMoveMode === imageMoveMode
        ) {
            this.oldPageX = pageX;
            this.oldPageY = pageY;
            this.imageMoveMode = imageMoveMode;
            this.canvasContainer.addEventListener("mousemove", this.boundMoveImage);
        }      
    },

    moveImage(e) {
        /**
         * Moves the image according to the mouse movement.
         */
        const deltaX = e.pageX - this.oldPageX;
        const deltaY = e.pageY - this.oldPageY;
        const annotation = editorState.getCurrentAnnotation();
        annotation.canvasImage.x += deltaX * this.dpr;
        annotation.canvasImage.y += deltaY * this.dpr;
        this.oldPageX = e.pageX;
        this.oldPageY = e.pageY;
        this.draw();
    },

    stopMoveImage(imageMoveMode) {
        /**
         * Stops moving the image only if it was requested by the current movement mode.
         */
        if (this.imageMoveMode === imageMoveMode) {
            this.imageMoveMode = ImageMoveMode.NONE;
            this.canvasContainer.removeEventListener("mousemove", this.boundMoveImage);
        }
    },

    zoomImage(direction, zoomFactor, pageX, pageY) {
        const annotation = editorState.getCurrentAnnotation();
        const canvasImage = annotation.canvasImage;

        const [canvasX, canvasY] = this.pagePosToCanvasPos(pageX, pageY);
        const [imageX, imageY]  = this.canvasPosToImagePos(canvasX, canvasY, canvasImage, true);

        if (direction === ZoomDirection.IN) {
           canvasImage.scale *= zoomFactor;
        } else {
            canvasImage.scale /= zoomFactor;
        }

        canvasImage.scale = Math.max(
            this.MIN_IMAGE_SCALE,
            Math.min(this.MAX_IMAGE_SCALE, canvasImage.scale)
        );

        canvasImage.x = canvasX - (imageX * canvasImage.scale);
        canvasImage.y = canvasY - (imageY * canvasImage.scale);

        this.draw();
    },

    clearCanvas() {
        this.canvasMessage.textContent = "";
        this.canvasMessage.classList.add("hide");
        this.uctx.clearRect(0, 0, this.upperCanvas.width, this.upperCanvas.height);
        this.lctx.clearRect(0, 0, this.lowerCanvas.width, this.lowerCanvas.height);
    },    
    
    draw() {
        this.clearCanvas();
        const annotation = editorState.getCurrentAnnotation();
        const canvasImage = annotation.canvasImage;

        if (
            annotation.state === LoadState.LOADED &&
            canvasImage.state === LoadState.LOADED
        ) {
            const newWidth = this.lowerCanvas.width;
            const newHeight = this.lowerCanvas.height;
            if (annotation.canvasDim === null) {
                // The image is being drawn for the first time
                canvasImage.resetPositionAndScale(newWidth, newHeight);
                annotation.canvasDim = [newWidth, newHeight];
            } else if (
                annotation.canvasDim[0] !== newWidth ||
                annotation.canvasDim[1] !== newHeight
            ) {
                // The canvas dimensions changed since the image was last drawn
                canvasImage.realign(
                    annotation.canvasDim[0],
                    annotation.canvasDim[1],
                    newWidth,
                    newHeight
                );
                annotation.canvasDim = [newWidth, newHeight];
            }

            this.uctx.save();
            this.lctx.save();
            this.uctx.translate(canvasImage.x, canvasImage.y);
            this.lctx.translate(canvasImage.x, canvasImage.y);
            this.uctx.scale(canvasImage.scale, canvasImage.scale);
            this.lctx.scale(canvasImage.scale, canvasImage.scale);
            
            annotation.draw(
                this.uctx,
                this.lctx,
                canvasImage.scale,
                this.dpr
            );

            if (this.temporaryDraw) {
                this.temporaryDraw.draw(this.uctx, canvasImage.scale, this.dpr);
            }

            this.uctx.restore();
            this.lctx.restore();

        } else if (
            annotation.state === LoadState.ERROR ||
            canvasImage.state === LoadState.ERROR
        ) {
            // messaggio errore
            this.canvasMessage.textContent = "Error image";
            this.canvasMessage.classList.remove("hide");
        } else {
            // messaggio caricamento
            this.canvasMessage.textContent = "Loading...";
            this.canvasMessage.classList.remove("hide");
        }
        
    },

    resetView() {
        const annotation = editorState.getCurrentAnnotation();

        annotation.canvasImage.resetPositionAndScale(
            this.lowerCanvas.width,
            this.lowerCanvas.height
        );

        annotation.canvasDim = [
            this.lowerCanvas.width,
            this.lowerCanvas.height
        ];

        this.draw();
    },

    showAnnotationNames(e) {
        const annotation = editorState.getCurrentAnnotation();
        const canvasImage = annotation.canvasImage;
        const [canvasX, canvasY] = this.pagePosToCanvasPos(e.pageX, e.pageY);
        const imageCoordinates = this.canvasPosToImagePos(canvasX, canvasY, canvasImage);
        if (imageCoordinates === null) return;

        const [imageX, imageY] = imageCoordinates;
        
        for (const boundingBox of annotation.boundingBoxes) {
            const result = boundingBox.isClose(imageX, imageY, canvasImage.scale, this.dpr);
            if (result !== null) {
                boundingBox.showName = true;
            } else {
                boundingBox.showName = false;
            }
            renderer.draw();
        }

        for (const keypointDetection of annotation.keypointDetections) {
            const boundingBox = keypointDetection.boundingBox;
            if (boundingBox !== null) {
                const result = boundingBox.isClose(imageX, imageY, canvasImage.scale, this.dpr);
                if (result !== null) {
                    boundingBox.showName = true;
                } else {
                    boundingBox.showName = false;
                }
                renderer.draw();
            }
            for (const keypoint of keypointDetection.keypoints) {
                const result = keypoint.isClose(imageX, imageY, canvasImage.scale, this.dpr);
                if (result !== null) {
                    keypoint.showName = true;
                } else {
                    keypoint.showName = false;
                }
                renderer.draw();
            }
        }
    }
};