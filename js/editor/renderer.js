"use strict";

import { editorState } from "./editor-state.js";
import { LoadState } from "./annotations.js";

export const renderer = {
    canvasContainer: null,
    dpr: 1,
    upperCanvas: null,
    lowerCanvas: null,
    uctx: null,
    lctx: null,
    canvasMessage: null,
    oldPageX: 0,
    oldPageY: 0,
    isTracking: false,
    moveButtonActive: false,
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
            this.mouseDown(e);
        });
        this.canvasContainer.addEventListener("mousemove", (e) => {
            this.move(e);
        });
        this.canvasContainer.addEventListener("mouseup", (e) => {
            this.mouseUp(e);
        });

        /*
        this.canvasContainer.addEventListener("click", (e) => {
            const [canvasX, canvasY] = this.pagePosToCanvasPos(e.pageX, e.pageY);
            console.log("canvas: ", canvasX, canvasY);
            const [imageX, imageY] = this.canvasPosToImagePos(canvasX, canvasY);
            console.log("immagine: ", imageX, imageY);
            console.log("\n");
        });
        */

        // ZOOM AND SCALE CONTROL
        this.canvasContainer.addEventListener("wheel", (e) => {
            this.zoom(e);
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

    canvasPosToImagePos(canvasX, canvasY) {
        const annotation = editorState.getCurrentAnnotation();
        const imageX = (canvasX - annotation.canvasImage.x) / annotation.canvasImage.scale;
        const imageY = (canvasY - annotation.canvasImage.y) / annotation.canvasImage.scale;
        if (
            imageX < 0 || imageX >= annotation.canvasImage.image.width ||
            imageY < 0 || imageY >= annotation.canvasImage.image.height
        ) {
            return null;
        } else {
            return [imageX, imageY];
        }
    },

    mouseDown(e) {
        // Tasto centrale: SEMPRE valido, indipendentemente dalla modalità
        // Tasto sinistro: valido solo se la modalità "move" è attiva
        const isMiddleClick = e.button === 1;
        const isLeftClick = e.button === 0;

        if (this.moveButtonActive) {
            if (this.cancelWaitForClick !== null) {
                this.cancelWaitForClick();
            }
            if (isLeftClick && this.isTracking) {
                // Stop the tracking
                this.isTracking = false;
            } else if (isLeftClick) {
                this.isTracking = true;
                this.oldPageX = e.pageX;
                this.oldPageY = e.pageY;
                e.preventDefault();
            }
        } else if (isMiddleClick) {
            this.isTracking = true;
            this.oldPageX = e.pageX;
            this.oldPageY = e.pageY;
            e.preventDefault();
        }
            
    },

    move(e) {
        if (this.isTracking && this.moveButtonActive) {
            const deltaX = e.pageX - this.oldPageX;
            const deltaY = e.pageY - this.oldPageY;
            const annotation = editorState.getCurrentAnnotation();
            annotation.canvasImage.x += deltaX * this.dpr;
            annotation.canvasImage.y += deltaY * this.dpr;
            this.oldPageX = e.pageX;
            this.oldPageY = e.pageY;
            this.draw();
        }
    },

    mouseUp(e) {
        const isMiddleClick = e.button === 1;
        if (!this.moveButtonActive && isMiddleClick && this.isTracking) {
            this.isTracking = false;
        }
    },

    zoom(e) {
        e.preventDefault();

        const FACTOR = 1.1;
        const MINSCALE = 0.1, MAXSCALE = 10;

        const annotation = editorState.getCurrentAnnotation();

        const [canvasX, canvasY] = this.pagePosToCanvasPos(e.pageX, e.pageY);
        const [imageX, imageY] = this.canvasPosToImagePos(canvasX, canvasY, annotation.canvasImage);

        if (e.deltaY < 0) {
            // Scroll up --> zoom IN
            annotation.canvasImage.scale *= FACTOR;
        } else {
            // Scroll down --> zoom OUT
            annotation.canvasImage.scale /= FACTOR;
        }

        annotation.canvasImage.scale = Math.max(
            MINSCALE,
            Math.min(MAXSCALE, annotation.canvasImage.scale)
        );

        annotation.canvasImage.x = canvasX - (imageX * annotation.canvasImage.scale);
        annotation.canvasImage.y = canvasY - (imageY * annotation.canvasImage.scale);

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
            annotation.draw(this.uctx, this.lctx);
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
        A canvas click resolves the promise with the click coordinates in image space,
        while pressing Escape resolves the promise with null.
        If a previous waitForClick operation is still active, it is cancelled
        by resolving its promise with null.
        */
        return new Promise((resolve) => {
            this.moveButtonActive = false;

            function handleClick(e) {
                cleanup();
                const [canvasX, canvasY] = renderer.pagePosToCanvasPos(e.pageX, e.pageY);
                resolve([canvasX, canvasY]);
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