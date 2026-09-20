"use strict";

import { getWork, getImagesMetadata, getImage } from "./api.js";
import { Annotation } from "./annotations.js";




let editorState = {
    /*
    Informations about the work being currently edited:
    - classes: list of {class id, class name, class color}
    - creation_date
    - id: work id
    - last_worked_on_image_id: image id of the last worked image
    - last_worked_on_image_index: relative position/index of the image within the uploaded set
                                  (between 0 and work.number_of_images - 1)
    - name: work name
    - number_of_images
    */
    work: null,
    
    // Current image index as relative position/index of the image within the uploaded set
    // (between 0 and work.number_of_images - 1)
    currentImageIndex: null,

    // Array of images metadata:
    // - id
    // - filename
    imagesMetadata: [],

    // Sliding window of windowSize annotations around the currentImageIndex
    windowSize: 5,
    annotationWindow: [],
    
    async init(workId) {
        this.work = await getWork(workId);
        if (this.work.number_of_images < this.windowSize) {
            this.windowSize = 1;
        }
        this.currentImageIndex = parseInt(this.work.last_worked_on_image_index);
        this.imagesMetadata = await getImagesMetadata(workId);
        await this.jumpToImage(this.currentImageIndex);
    },

    mod(n, m) {
        // Modulo operation that handles correctly negative numbers.
        // for instance:
        //     -1 % 8 = -1
        //     mod(-1, 8) = 7
        return ((n % m) + m) % m;
    },

    getWindowIndices(imageIndex) {      
        const indices = [];
        const half = Math.floor(this.windowSize / 2);

        for (let offset = -half; offset <= half; offset++) {
            indices.push(this.mod(imageIndex + offset, this.work.number_of_images));
        } 

        return indices;
    },

    async jumpToImage(imageIndex) {
        // The index can be outside from [0, number_of_images]
        imageIndex = this.mod(imageIndex, this.work.number_of_images);

        // Old window
        const oldAnnotationsByImageId  = new Map(
            this.annotationWindow.map(annotation => [annotation.imageId, annotation])
        );

        // New window
        const newWindowIndices = this.getWindowIndices(imageIndex);
        const newWindowEntries = newWindowIndices.map(i => ({
            imageIndex: i,
            imageId: this.imagesMetadata[i].id,
        }));
        const newWindowsIndicesSet = new Set(newWindowIndices)

        // Old annotations outside the new window need to be saved in the session
        for (const annotation of this.annotationWindow) {
            if (!newWindowsIndicesSet.has(annotation.imageIndex)) {
                if (annotation) annotation.sessionSave();
            }
        }

        // Build the new window
        const newAnnotationWindow = [];
        for (const { imageIndex, imageId } of newWindowEntries) {
            if (oldAnnotationsByImageId.has(imageId)) {
                // There is an overlap between the two windows:
                // the old annotation is kept in the new window
                newAnnotationWindow.push(oldAnnotationsByImageId.get(imageId));
            } else {
                // A new annotation from the session, server or from scratch has to be created
                const annotation = await Annotation.loadAnnotation(imageId, imageIndex);
                newAnnotationWindow.push(annotation);
            }
        }
        this.annotationWindow = newAnnotationWindow;

        this.currentImageIndex = imageIndex;
        renderer.draw();
    },

    async nextImage() {
        await this.jumpToImage(this.currentImageIndex + 1);
    },

    async prevImage() {
        await this.jumpToImage(this.currentImageIndex - 1);
    },

    toJSON() {
        return {
            work: this.work,
            currentImageIndex: this.currentImageIndex,
            imagesMetadata: this.imagesMetadata
        }
    },

    async fromJSON(obj) {
        this.work = obj.work;
        this.currentImageIndex = obj.currentImageIndex;
        this.imagesMetadata = obj.imagesMetadata;
        await this.jumpToImage(this.currentImageIndex);
    },

    getCurrentAnnotation() {
        if (this.annotationWindow.length === 0) {
            return null
        } else {
            return this.annotationWindow[Math.floor(this.windowSize / 2)];
        }
    },

    getCurrentImageName() {
        return this.imagesMetadata[this.currentImageIndex].filename;
    }
}


// ============================================================================

const renderer = {
    canvasContainer: null,
    dpr: 1,
    upperCanvas: null,
    lowerCanvas: null,
    uctx: null,
    lctx: null,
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
        });
        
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
        if (annotation === null) return;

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


// ============================================================================

const editorElements = {

    init() {
        const imageIndex = document.getElementById("image-index");
        imageIndex.value = editorState.currentImageIndex + 1;

        const imageName = document.getElementById("image-name");
        imageName.textContent = editorState.getCurrentImageName();

        imageIndex.addEventListener("change", async (e) => {
            let i = Number(imageIndex.value) - 1;
            i = Math.max(0, Math.min(i, editorState.work.number_of_images - 1));
            await editorState.jumpToImage(i);
            imageIndex.value = editorState.currentImageIndex + 1;
            imageName.textContent = editorState.getCurrentImageName();
        });

        document.getElementById("image-count").textContent += editorState.work.number_of_images;

        document.getElementById("prev-image").addEventListener("click", async (e) => {
            await editorState.prevImage();
            imageIndex.value = editorState.currentImageIndex + 1;
            imageName.textContent = editorState.getCurrentImageName();
        });
        document.getElementById("next-image").addEventListener("click", async (e) => {
            await editorState.nextImage();
            imageIndex.value = editorState.currentImageIndex + 1;
            imageName.textContent = editorState.getCurrentImageName();
        });

        document.getElementById("reset-view").addEventListener("click", (e) => {
            renderer.resetView();
        })

        document.getElementById("add-keypoint").addEventListener("click", (e) => {
            const annotation = editorState.getCurrentAnnotation();
            console.log(annotation);
            console.log(annotation.image.x, annotation.image.y);
            annotation.image.x += 10;
            annotation.image.y += 10;
            renderer.draw();
        });
    }

}


// ============================================================================

function disableEditor(message) {
    /*
    Disables the Editor
    */
    const canvasMessage = document.getElementById("canvas-message");
    canvasMessage.textContent = message;
    canvasMessage.classList.add("canvas-message-error");

    // Disable buttons...
}

document.addEventListener("DOMContentLoaded", async () => {

    renderer.init();

    sessionStorage.removeItem("editorState");  // debug

    const storedEditorState = sessionStorage.getItem("editorState");
    if (storedEditorState !== null) {
        data = JSON.parse(storedEditorState);
        editorState.fromJSON(data);
    } else {
        try {
            // The workId was written in the main element
            const main = document.querySelector("main");
            const workId = main.dataset.workId;
            
            await editorState.init(workId);

            sessionStorage.setItem("editorState", JSON.stringify(editorState));

        } catch (error) {
            console.error(error);
            disableEditor(error.message || "An error occurred. Try later.");
        }
    }
    console.log(editorState);

    renderer.resize();
    renderer.draw();

    editorElements.init();
   

});