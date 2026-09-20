"use strict";

import { editorState } from "./editor-state.js";

export const renderer = {
    canvasContainer: null,
    dpr: 1,
    upperCanvas: null,
    lowerCanvas: null,
    uctx: null,
    lctx: null,
    canvasMessage: null,
    oldCursurX: 0,
    oldCursurY: 0,
    isTracking: false,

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
            //console.log("mousedown");
            this.trackMouse(e);
        });
        this.canvasContainer.addEventListener("mousemove", (e) => {
            //console.log("mousemove");
            this.move(e);
        });
        this.canvasContainer.addEventListener("mouseup", (e) => {
            //console.log("mouseup");
            this.stopMouseTracking(e);
        });

        this.canvasContainer.addEventListener("click", (e) => {
            // debug
            const [canvasX, canvasY] = this.pagePosToCanvasPos(e.pageX, e.pageY);
            console.log("page: ", e.pageX, e.pageY);
            console.log("canvas: ", Math.round(canvasX), Math.round(canvasY));
        });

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
        return [
            (pageX - rect.left - window.scrollX) * this.dpr,
            (pageY - rect.top - window.scrollY) * this.dpr,
        ];
    },

    canvasPosToImagePos(canvasX, canvasY, image) {
        return [
            (canvasX - image.x) / image.scale,
            (canvasY - image.y) / image.scale,
        ];
    },

    trackMouse(e) {
        if (e.button === 1) {
            this.isTracking = true;
            this.oldCursurX = e.pageX;
            this.oldCursurY = e.pageY;
            e.preventDefault();
        }
    },

    move(e) {
        if (this.isTracking) {
            const deltaX = e.pageX - this.oldCursurX;
            const deltaY = e.pageY - this.oldCursurY;
            const annotation = editorState.getCurrentAnnotation();
            annotation.image.x += deltaX * this.dpr;
            annotation.image.y += deltaY * this.dpr;
            this.draw();
            this.oldCursurX = e.pageX;
            this.oldCursurY = e.pageY;
        }
    },

    stopMouseTracking(e) {
        if (e.button === 1 && this.isTracking) {
            this.isTracking = false;
        }
    },

    zoom(e) {
        e.preventDefault();

        const FACTOR = 1.1;
        const MINSCALE = 0.1, MAXSCALE = 10;

        const annotation = editorState.getCurrentAnnotation();

        const [canvasX, canvasY] = this.pagePosToCanvasPos(e.pageX, e.pageY);
        const [imageX, imageY] = this.canvasPosToImagePos(canvasX, canvasY, annotation.image);

        if (e.deltaY < 0) {
            // Scroll up --> zoom IN
            annotation.image.scale *= FACTOR;
        } else {
            // Scroll down --> zoom OUT
            annotation.image.scale /= FACTOR;
        }

        annotation.image.scale = Math.max(MINSCALE, Math.min(MAXSCALE, annotation.image.scale));

        annotation.image.x = canvasX - (imageX * annotation.image.scale);
        annotation.image.y = canvasY - (imageY * annotation.image.scale);

        this.draw();
    },

    
    
    draw() {
        const annotation = editorState.getCurrentAnnotation();

        const newWidth = this.lowerCanvas.width;
        const newHeight = this.lowerCanvas.height;

        if (annotation.canvasDim === null) {
            // The image is being drawn for the first time
            annotation.image.resetPositionAndScale(newWidth, newHeight);
            annotation.canvasDim = [newWidth, newHeight];

        } else if (
            annotation.canvasDim[0] !== newWidth ||
            annotation.canvasDim[1] !== newHeight
        ) {
            // The canvas dimensions changed since the image was last drawn
            annotation.image.realign(
                annotation.canvasDim[0],
                annotation.canvasDim[1],
                newWidth,
                newHeight
            );

            annotation.canvasDim = [newWidth, newHeight];
        }

        annotation.draw(this.uctx, this.lctx);
        
        /*
        this.uctx.beginPath();
        this.uctx.moveTo(0, 0);
        this.uctx.lineTo(99, 99);
        this.uctx.lineWidth = 10;
        this.uctx.strokeStyle = "red";
        this.uctx.stroke();
        */
        
    },

    resetView() {
        const annotation = editorState.getCurrentAnnotation();

        annotation.image.resetPositionAndScale(
            this.lowerCanvas.width,
            this.lowerCanvas.height
        );

        annotation.canvasDim = [
            this.lowerCanvas.width,
            this.lowerCanvas.height
        ];

        this.draw();
    },
};