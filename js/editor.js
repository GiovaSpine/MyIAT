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
        console.log(this.annotationWindow);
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
        return this.annotationWindow[Math.floor(this.windowSize / 2)];
    },

    getCurrentImageName() {
        return this.imagesMetadata[this.currentImageIndex].filename;
    }
}


// ============================================================================

const editorElements = {
    imageIndex: null,
    imageName: null,

    init() {
        this.imageIndex = document.getElementById("image-index");
        this.imageIndex.value = editorState.currentImageIndex + 1;
        this.imageIndex.addEventListener("change", (e) => {
            // editorState.jumpToImage(e.value);
        });

        this.imageName = document.getElementById("image-name");
        this.imageName.textContent = editorState.getCurrentImageName();

        document.getElementById("image-count").textContent += editorState.work.number_of_images;

        document.getElementById("prev-image").addEventListener("click", editorState.nextImage);
        document.getElementById("next-image").addEventListener("click", editorState.prevImage);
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
        this.resize();
    },
    
    resize() {
        // const oldWidth = this.upperCanvas.width;
        // const oldHeight = this.upperCanvas.height;

        const rect = this.canvasContainer.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const w = Math.max(1, Math.round(rect.width * dpr));
        const h = Math.max(1, Math.round(rect.height * dpr));
        // const newWidth = Math.max(1, Math.round(rect.width * dpr));
        // const newHeight = Math.max(1, Math.round(rect.height * dpr))

        for (const c of [this.upperCanvas, this.lowerCanvas]) {
            if (c.width !== w || c.height !== h) {
                c.width = w;
                c.height = h;
            }
        }

        /*
        for (const c of [this.upperCanvas, this.lowerCanvas]) {
            if (c.width !== newWidth || c.height !== newHeight) {
                c.width = newWidth;
                c.height = newHeight;
            }
        }
        */

        this.draw();
    },
    
    draw() {
        const annotation = editorState.getCurrentAnnotation();
        if (annotation.isNew) {
            annotation.image.resetPositionAndScale(this.lowerCanvas.width, this.lowerCanvas.height);
            annotation.isNew = false;
        }
        annotation.draw(this.uctx, this.lctx);
        
        
        this.uctx.beginPath();
        this.uctx.moveTo(0, 0);
        this.uctx.lineTo(99, 99);
        this.uctx.lineWidth = 10;
        this.uctx.strokeStyle = "red";
        this.uctx.stroke();
        
        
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


    // Update the image navigation topbar
    // document.getElementById("image-index").value = editorState.currentImageIndex;
    // document.getElementById("image-count").textContent += editorState.work.number_of_images;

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

    editorElements.init();
   

});