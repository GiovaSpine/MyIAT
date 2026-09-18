"use strict";

import { getWork, getImageIds, getImage } from "./utils.js";
//import { Annotation } from "./annotations.js";


function mod(n, m) {
    // Modulo che gestisce correttamente i numeri negativi
    // (l'operatore % di JS no: -1 % 8 === -1, non 7)
    return ((n % m) + m) % m;
}

function computeWindowIndices(centerIndex, windowSize, totalCount) {
    /*
    Restituisce windowSize indici, centrati circolarmente su centerIndex,
    dentro [0, totalCount).
    Esempio: centerIndex=6, windowSize=5, totalCount=8 → [4, 5, 6, 7, 0]
    */
    if (windowSize > totalCount) {
        throw new Error("windowSize non può superare totalCount");
    }
    const half = Math.floor(windowSize / 2);
    const indices = [];
    for (let offset = -half; offset < windowSize - half; offset++) {
        indices.push(mod(centerIndex + offset, totalCount));
    }
    return indices;
}

function annotationStorageKey(workId, imageId) {
    return `annotation:${workId}:${imageId}`;
}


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

    // Sliding window of windowSize annotations around the currentImageIndex
    windowSize: 5,
    annotationWindow: [],
    
    async init(workId) {
        this.work = await getWork(workId);
        this.currentImageIndex = parseInt(this.work.last_worked_on_image_id);
        this.imageIds = await getImageIds(workId);
        // await this.jumpToImage(this.currentImageIndex);
    },

    nextImage() {

    },

    prevImage() {

    },

    /*
    async jumpToImage(imageIndex) {
        
        // Given the relative position/index of the image within the uploaded set
        
        // Supponendo il salto sia lontanto rispetto a dove sono (no sovrapposizione)

        // Salvo annotatazioni di this.annotationWindow nella sessione
        // ...

        // Prendo finestra di index this.windowSize intorno a imageIndex
        // imageIndex è relativo, quindi da 0 a editor.work.number_of_images
        // per esempio se number_of_images = 8
        // [0, 1, 2, 3, 4, 5, 6, 7]
        // image index = 6
        // la finestra di indici è [4, 5, 6, 7, 0]
        // (li so tradurre in imageId grazie a this.imageIds)
        // (ossia [5, 3, 8, 10, 2] -> [0, 1, 2, 3, 4])
        // ...

        // creo this.windowSize annotazioni, popolando this.annotationWindow
        // usando oggetto Annotation
        // ...
    },
    */

    async jumpToImage(imageIndex) {
        imageIndex = mod(imageIndex, this.work.number_of_images);  // normalizza anche +1/-1 fuori range

        // Salva le annotazioni attualmente in finestra prima di sostituirle
        this.saveAnnotationWindow();

        const windowIndices = computeWindowIndices(imageIndex, this.windowSize, this.work.number_of_images);
        const windowImageIds = windowIndices.map(i => this.imageIds[i]);

        this.annotationWindow = await Promise.all(
            windowImageIds.map(imageId => this.loadAnnotation(imageId))
        );

        this.currentImageIndex = imageIndex;
        this.work.last_worked_on = windowImageIds[Math.floor(this.windowSize / 2)];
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

            sessionStorage.setItem("editor", JSON.stringify(editor.toJSON()));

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