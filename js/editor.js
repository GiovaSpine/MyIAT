"use strict";

import { getWork, getImageIds, getImage } from "./utils.js";
import { annotationStorageKey, Annotation } from "./annotations.js";




let editor = {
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

    // Array of image ids
    imageIds: [],

    // Array of image names
    imageNames: [],

    // Sliding window of windowSize annotations around the currentImageIndex
    windowSize: 5,
    annotationWindow: [],
    
    async init(workId) {
        this.work = await getWork(workId);
        this.currentImageIndex = parseInt(this.work.last_worked_on_image_index);
        this.imageIds = await getImageIds(workId);
        await this.jumpToImage(this.currentImageIndex);
    },

    getWindowIndices(imageIndex) {      
        const indices = [];
        const half = Math.floor(this.windowSize / 2);

        function mod(n, m) {
            // Modulo operation that handles correctly negative numbers.
            // for instance:
            //     -1 % 8 = -1
            //     mod(-1, 8) = 7
            return ((n % m) + m) % m;
        }

        for (let offset = -half; offset <= half; offset++) {
            indices.push(mod(imageIndex + offset, this.work.number_of_images));
        } 

        return indices;
    },

    nextImage() {
        this.jumpToImage(this.currentImageIndex + 1);
    },

    prevImage() {
        this.jumpToImage(this.currentImageIndex - 1);
    },

    async jumpToImage(imageIndex) {
        console.log("Salto a index", imageIndex);
        console.log("imageIds:", this.imageIds);

        // Old window
        const oldAnnotationsByImageId  = new Map(
            this.annotationWindow.map(annotation => [annotation.imageId, annotation])
        );

        // New window
        const newWindowIndices = this.getWindowIndices(imageIndex);
        const newWindowEntries = newWindowIndices.map(i => ({
            imageIndex: i,
            imageId: this.imageIds[i],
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
        for (const { index, imageId } of newWindowEntries) {
            if (oldAnnotationsByImageId.has(imageId)) {
                // There is an overlap between the two windows:
                // the old annotation is kept in the new window
                newAnnotationWindow.push(oldAnnotationsByImageId.get(imageId));
            } else {
                // A new annotation from the session, server or from scratch has to be created
                const annotation = await Annotation.loadAnnotation(imageId, index);
                newAnnotationWindow.push(annotation);
            }
        }
        this.annotationWindow = newAnnotationWindow;

        this.currentImageIndex = imageIndex;
    },

    toJSON() {
        return {
            work: this.work,
            currentImageIndex: this.currentImageIndex,
            imageIds: this.imageIds
        }
    },

    async fromJSON(obj) {
        this.work = obj.work;
        this.currentImageIndex = obj.currentImageIndex;
        this.imageIds = obj.imageIds;
        await this.jumpToImage(this.currentImageIndex);
    },

    getCurrentAnnotation() {
        return this.annotationWindow[Math.floor(this.windowSize / 2)];
    }
}

// ============================================================================

const renderer = {
    canvasContainer: null,
    upperCanvas: null,
    lowerCanvas: null,
    uctx: null,
    lctx: null,

    init() {
        this.canvasContainer = document.getElementById("canvas-container");
        this.upperCanvas = document.getElementById("upper-canvas");
        this.lowerCanvas = document.getElementById("lower-canvas");
        this.uctx = this.upperCanvas.getContext("2d");
        this.lctx = this.lowerCanvas.getContext("2d");

        const observer = new ResizeObserver(() => this.resize());
        observer.observe(this.canvasContainer);
    },

    resize() {
        const rect = this.canvasContainer.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const w = Math.max(1, Math.round(rect.width * dpr));
        const h = Math.max(1, Math.round(rect.height * dpr));

        for (const c of [this.upperCanvas, this.lowerCanvas]) {
            if (c.width !== w || c.height !== h) {
                c.width = w;
                c.height = h;
            }
        }
        this.draw();
    },

    draw() {
        
        this.uctx.beginPath();
        this.uctx.moveTo(0, 0);
        this.uctx.lineTo(99, 99);
        this.uctx.lineWidth = 10;
        this.uctx.strokeStyle = "red";
        this.uctx.stroke();
        
        /*
        const annotation = editor.getCurrentAnnotation();
        annotation.draw();
        */
    }
};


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

    sessionStorage.removeItem("editor");  // debug

    const storedEditor = sessionStorage.getItem("editor");
    if (storedEditor !== null) {
        data = JSON.parse(storedEditor);
        editor.fromJSON(data);
    } else {
        try {
            // The workId was written in the main element
            const main = document.querySelector("main");
            const workId = main.dataset.workId;
            
            await editor.init(workId);

            sessionStorage.setItem("editor", JSON.stringify(editor));

        } catch (error) {
            console.error(error);
            disableEditor(error.message || "An error occurred. Try later.");
        }
    }
    console.log(editor);


    // Update the image navigation topbar
    document.getElementById("image-index").value = editor.currentImageIndex;
    document.getElementById("image-count").textContent += editor.work.number_of_images;

    /*
    document.getElementById("prev-image").addEventListener("click", (e) => {
        changeImage(e, "prev");
    });
    document.getElementById("next-image").addEventListener("click", (e) => {
        changeImage(e, "next");
    });
    */

    renderer.init();
    renderer.draw();
   

});