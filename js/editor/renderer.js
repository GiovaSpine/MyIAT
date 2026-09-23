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

export const ZoomDirection = Object.freeze({
    IN: "in",
    OUT: "out"
});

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

    // ...
    cancelWaitForClick: null,

    init() {
        this.canvasContainer = document.getElementById("canvas-container");
        this.dpr = window.devicePixelRatio || 1;
        this.upperCanvas = document.getElementById("upper-canvas");
        this.lowerCanvas = document.getElementById("lower-canvas");
        this.uctx = this.upperCanvas.getContext("2d");
        this.lctx = this.lowerCanvas.getContext("2d");
        this.canvasMessage = document.getElementById("canvas-message");

        // POSITION CONTROL
        this.canvasContainer.addEventListener("mousedown", (e) => {
            if (e.button === 1) {  // middle click
                this.startMoveImage(ImageMoveMode.MIDDLE_MOUSE, e.pageX, e.pageY);
            }
        });
        document.addEventListener("mouseup", (e) => {
            if (e.button === 1) {  // middle click
                this.stopMoveImage(ImageMoveMode.MIDDLE_MOUSE);
            }
        });

        // ZOOM AND SCALE CONTROL
        this.canvasContainer.addEventListener("wheel", (e) => {
            e.preventDefault();
            if (e.deltaY < 0) {
                // Scroll up --> zoom IN
                this.zoomImage(ZoomDirection.IN, ZoomFactor.WHEEL, e.pageX, e.pageY);
            } else {
                // Scroll down --> zoom OUT
                this.zoomImage(ZoomDirection.OUT, ZoomFactor.WHEEL, e.pageX, e.pageY);
            }
        }, { passive: false });  // To avoid the warning

        
        const observer = new ResizeObserver(() => this.resize());
        observer.observe(this.canvasContainer);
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

    pagePosToCanvasPos(pageX, pageY) { 
        const rect = this.canvasContainer.getBoundingClientRect();
        let canvasX = (pageX - rect.left - window.scrollX) * this.dpr;
        let canvasY = (pageY - rect.top - window.scrollY) * this.dpr
        canvasX = Math.max(0, Math.min(canvasX, this.upperCanvas.width));
        canvasY = Math.max(0, Math.min(canvasY, this.upperCanvas.height));
        return [canvasX, canvasY];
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
            this.canvasContainer.addEventListener("mousemove", this.moveImage); 
        }      
    },

    moveImage(e) {
        /**
         * Moves the image according to the mouse movement.
         */
        const deltaX = e.pageX - renderer.oldPageX;
        const deltaY = e.pageY - renderer.oldPageY;
        const annotation = editorState.getCurrentAnnotation();
        annotation.canvasImage.x += deltaX * renderer.dpr;
        annotation.canvasImage.y += deltaY * renderer.dpr;
        renderer.oldPageX = e.pageX;
        renderer.oldPageY = e.pageY;
        renderer.draw();
    },

    stopMoveImage(imageMoveMode) {
        /**
         * Stops moving the image only if it was requested by the current movement mode.
         */
        if (this.imageMoveMode === imageMoveMode) {
            this.imageMoveMode = ImageMoveMode.NONE;
            this.canvasContainer.removeEventListener("mousemove", this.moveImage);
        }
    },

    zoomImage(direction, zoomFactor, pageX, pageY) {

        const annotation = editorState.getCurrentAnnotation();
        const canvasImage = annotation.canvasImage;

        const [canvasX, canvasY] = renderer.pagePosToCanvasPos(pageX, pageY);
        const [imageX, imageY]  = renderer.canvasPosToImagePos(canvasX, canvasY, canvasImage, true);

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

        renderer.draw();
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

        if (
            annotation.state === LoadState.LOADED &&
            annotation.canvasImage.state === LoadState.LOADED
        ) {
            const newWidth = renderer.lowerCanvas.width;
            const newHeight = renderer.lowerCanvas.height;
            if (
                annotation.canvasDim[0] !== newWidth ||
                annotation.canvasDim[1] !== newHeight
            ) {
                // The canvas dimensions changed since the image was last drawn
                annotation.canvasImage.realign(
                    annotation.canvasDim[0],
                    annotation.canvasDim[1],
                    newWidth,
                    newHeight
                );

                annotation.canvasDim = [newWidth, newHeight];
            }

            this.uctx.save();
            this.lctx.save();
            this.uctx.translate(annotation.canvasImage.x, annotation.canvasImage.y);
            this.lctx.translate(annotation.canvasImage.x, annotation.canvasImage.y);
            this.uctx.scale(annotation.canvasImage.scale, annotation.canvasImage.scale);
            this.lctx.scale(annotation.canvasImage.scale, annotation.canvasImage.scale);
            
            annotation.draw(this.uctx, this.lctx);

            if (this.temporaryDraw) {
                this.temporaryDraw.draw(this.uctx, annotation.canvasImage.scale, this.dpr);
            }

            this.uctx.restore();
            this.lctx.restore();

        } else if (
            annotation.state === LoadState.ERROR ||
            annotation.canvasImage.state === LoadState.ERROR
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

    waitForClick() {
        /*
        Waits for a click on the canvas or for the Escape key to be pressed.
        A canvas click resolves the promise with the click coordinates
        in page space as [pageX, pageY],
        while pressing Escape resolves the promise with null.
        If a previous waitForClick operation is still active, it is cancelled
        by resolving its promise with null.
        */
        return new Promise((resolve) => {

            function handleClick(e) {
                cleanup();
                resolve([e.pageX, e.pageY]);
            }

            function handleEsc(e) {
                if (e.key === "Escape") {
                    cleanup();
                    resolve(null);
                }
            }

            function cleanup() {
                renderer.canvasContainer.removeEventListener("click", handleClick);
                document.removeEventListener("keydown", handleEsc);
                renderer.cancelWaitForClick = null;
            }

            // Cancel any previous waitForClick operation
            if (renderer.cancelWaitForClick !== null) {
                renderer.cancelWaitForClick();
            }

            renderer.cancelWaitForClick = () => {
                console.log("cancello operazione");
                cleanup();
                resolve(null);
            };

            renderer.canvasContainer.addEventListener("click", handleClick);
            document.addEventListener("keydown", handleEsc);
        });
    }
};