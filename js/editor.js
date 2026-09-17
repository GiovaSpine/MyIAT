import { getWork, getImageIds, getImage } from "./utils.js";


let editor = {
    /*
    Informations about the work being currently edited:
    - classes: list of {class id, class name, class color}
    - creation_date
    - id: work id
    - last_worked_on: image id of the last worked image
    - name: work name
    - number_of_images
    - upload_order: relative position/index of the image within the uploaded set
                    (between 0 and work.number_of_images - 1)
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
        editor.work = await getWork(workId);
        editor.currentImageIndex = parseInt(editor.work.upload_order);
        editor.imageIds = await getImageIds(editor.work.id);
        await this.jumpToImage(this.currentImageIndex);
    },

    nextImage() {

    },

    prevImage() {

    },

    async jumpToImage(imageIndex) {
        /*
        Given the relative position/index of the image within the uploaded set
        */
        // Supponendo il salto sia lontanto rispetto a dove sono (no sovrapposizione)

        // Salvo annotatazioni di this.annotationWindow nella sessione
        // ...

        // Prendo finestra di index this.windowSize intorno a imageIndex
        // (li so tradurre in imageId grazie a this.imageIds)
        // ...

        // creo this.windowSize annotazioni, popolando this.annotationWindow
        // ...
    },

    toJSON() {

    },

    fromJSON(obj) {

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
        this.canvasContainer = document.getElementById("canvas-canvas");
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