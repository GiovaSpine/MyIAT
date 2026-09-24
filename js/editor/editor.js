"use strict";

import { BoundingBox } from "./annotations.js";
import { editorState } from "./editor-state.js";
import { renderer, ImageMoveMode, ZoomDirection, ZoomFactor } from "./renderer.js";


function onDataLoadComplete(annotation) {
    /*
    Handles the annotation and its image when they have both finished loading.
    At this point annotation.state and annotation.canvasImage.state are either LOADED or ERROR.
    */
    if (editorState.getCurrentAnnotation() === annotation) {
        renderer.draw();
    }
}

/**
 * ...
 */
let cancelWaitForClick = null;

function waitForClick() {
    /**
     * Waits for a click on the canvas or for the Escape key to be pressed.
     * A canvas click resolves the promise with the click coordinates
     * in page space as [pageX, pageY],
     * while pressing Escape resolves the promise with null.
     * If a previous waitForClick operation is still active, it is cancelled
     * by resolving its promise with null.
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
            cancelWaitForClick = null;
        }

        // Cancel any previous waitForClick operation
        if (cancelWaitForClick !== null) {
            cancelWaitForClick();
        }

        cancelWaitForClick = () => {
            console.log("cancello operazione");
            cleanup();
            resolve(null);
        };

        renderer.canvasContainer.addEventListener("click", handleClick);
        document.addEventListener("keydown", handleEsc);
    });
}


const editorElements = {
    imageIndex: null,
    imageName: null,

    init() {
        this.imageIndex = document.getElementById("image-index");
        this.imageIndex.value = editorState.currentImageIndex + 1;

        this.imageName = document.getElementById("image-name");
        this.imageName.textContent = editorState.getCurrentImageName();

        document.getElementById("image-count").textContent += editorState.work.number_of_images;

        this.imageIndex.addEventListener("change", async () => {
            let i = Number(this.imageIndex.value) - 1;
            i = Math.max(0, Math.min(i, editorState.work.number_of_images - 1));
            await this.changeImage(() => editorState.jumpToImage(i));
        });

        document.getElementById("prev-image").addEventListener("click", async () => {
            await this.changeImage(() => editorState.prevImage());
        });

        document.getElementById("next-image").addEventListener("click", async () => {
            await this.changeImage(() => editorState.nextImage());
        });

        document.getElementById("reset-view").addEventListener("click", (e) => {
            renderer.resetView();
        })

        document.getElementById("move").addEventListener("click", this.move);

        document.getElementById("zoom-in").addEventListener("click", this.zoomIn);

        document.getElementById("zoom-out").addEventListener("click", this.zoomOut);
        
        document.addEventListener("keydown", (e) => {
            switch (e.key) {
                case "m":
                    this.move();
                    break;
                case "+":
                    this.zoomIn();
                    break;
                case "-":
                    this.zoomOut();
                    break;
            }
        });

        document.getElementById("add-bounding-box").addEventListener("click", this.addBoundingBox);

        document.getElementById("add-keypoint").addEventListener("click", this.addKeypoint);

        document.getElementById("add-construction-point").addEventListener("click", this.addConstructionPoint);

        document.getElementById("add-construction-line").addEventListener("click", (e) => {

        });

        document.getElementById("add-vanishing-point-x").addEventListener("click", (e) => {

        });

        document.getElementById("add-vanishing-point-y").addEventListener("click", (e) => {

        });

        document.getElementById("add-vanishing-point-z").addEventListener("click", (e) => {

        });
    },

    async changeImage(change) {
        await change();
        if (cancelWaitForClick) {
            cancelWaitForClick();
        }
        renderer.temporaryDraw = null;
        renderer.draw();
        this.imageIndex.value = editorState.currentImageIndex + 1;
        this.imageName.textContent = editorState.getCurrentImageName();
    },

    async move() {
        while(1) {
            const p1 = await waitForClick();
            if (p1 === null) break;
            renderer.startMoveImage(ImageMoveMode.MOVE_BUTTON, p1[0], p1[1]);

            const p2 = await waitForClick();
            renderer.stopMoveImage(ImageMoveMode.MOVE_BUTTON);
            if (p2 === null) break;
        }
    },

    async zoomIn() {
        while(1) {
            const p = await waitForClick();
            if (p === null) break;
            renderer.zoomImage(ZoomDirection.IN, ZoomFactor.BUTTON, p[0], p[1]);
        }
    },

    async zoomOut() {
        while(1) {
            const p = await waitForClick();
            if (p === null) break;
            renderer.zoomImage(ZoomDirection.OUT, ZoomFactor.BUTTON, p[0], p[1]);
        }
    },

    async addBoundingBox() {
        const p1 = await waitForClick();
        console.log("bb p1:", p1);
        if (p1 === null) return;

        const annotation = editorState.getCurrentAnnotation();
        const canvasImage = annotation.canvasImage;

        const [canvasX0, canvasY0] = renderer.pagePosToCanvasPos(p1[0], p1[1]);
        const [imageX0, imageY0] = renderer.canvasPosToImagePos(canvasX0, canvasY0, canvasImage);

        function mousemoveHandler(e) {
            const [canvasX, canvasY] = renderer.pagePosToCanvasPos(e.pageX, e.pageY);
            const imageCoordinates = renderer.canvasPosToImagePos(canvasX, canvasY, canvasImage);

            if (imageCoordinates === null) return;

            const boundingBox = new BoundingBox(imageX0, imageY0, imageCoordinates[0], imageCoordinates[1]);
            renderer.temporaryDraw = boundingBox;
            renderer.draw();
        }

        renderer.canvasContainer.addEventListener("mousemove", mousemoveHandler);

        const p2 = await waitForClick();

        renderer.canvasContainer.removeEventListener("mousemove", mousemoveHandler);

        console.log("bb p2:", p2);
        if (p2 === null) return;
    },

    async addKeypoint() {
        const p = await waitForClick();
        console.log("kp: ", p);
    }

}


// ============================================================================

document.addEventListener("DOMContentLoaded", async () => {

    editorState.init(onDataLoadComplete);
    
    const storedEditorState = sessionStorage.getItem("editorState");
    if (storedEditorState !== null) {
        await editorState.fromJSON(JSON.parse(storedEditorState));
    } else {
        try {
            // The workId was written in the main element
            const main = document.querySelector("main");
            const workId = main.dataset.workId;
            
            await editorState.fromServer(workId);

            sessionStorage.setItem("editorState", JSON.stringify(editorState));

        } catch (error) {
            console.error(error);
            //disableEditor(error.message || "An error occurred. Try later.");
        }
    }

    renderer.init();
    renderer.resize();
    renderer.draw();

    editorElements.init();
   

});