"use strict";

import { BoundingBox } from "./annotations.js";
import { editorState } from "./editor-state.js";
import { renderer, ImageMoveMode, ZoomDirection, ZoomFactor } from "./renderer.js";


function onDataLoadComplete(annotation) {
    /*
    Handles the annotation and its image when they have both finished loading.
    At this point annotation.state and annotation.canvasImage.state are either LOADED or ERROR.
    */

    const newWidth = renderer.lowerCanvas.width;
    const newHeight = renderer.lowerCanvas.height;
    if (annotation.canvasDim === null) {
        // The image is being drawn for the first time
        annotation.canvasImage.resetPositionAndScale(newWidth, newHeight);
        annotation.canvasDim = [newWidth, newHeight];

    } else if (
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

    if (editorState.getCurrentAnnotation() === annotation) {
        renderer.draw();
    }
}


const editorElements = {

    init() {
        const imageIndex = document.getElementById("image-index");
        imageIndex.value = editorState.currentImageIndex + 1;

        const imageName = document.getElementById("image-name");
        imageName.textContent = editorState.getCurrentImageName();

        document.getElementById("image-count").textContent += editorState.work.number_of_images;

        imageIndex.addEventListener("change", async (e) => {
            let i = Number(imageIndex.value) - 1;
            i = Math.max(0, Math.min(i, editorState.work.number_of_images - 1));
            renderer.clearCanvas();
            await editorState.jumpToImage(i);
            renderer.draw();
            imageIndex.value = editorState.currentImageIndex + 1;
            imageName.textContent = editorState.getCurrentImageName();
        });
        document.getElementById("prev-image").addEventListener("click", async (e) => {
            renderer.clearCanvas();
            await editorState.prevImage();
            renderer.draw();
            imageIndex.value = editorState.currentImageIndex + 1;
            imageName.textContent = editorState.getCurrentImageName();
        });
        document.getElementById("next-image").addEventListener("click", async (e) => {
            renderer.clearCanvas();
            await editorState.nextImage();
            renderer.draw();
            imageIndex.value = editorState.currentImageIndex + 1;
            imageName.textContent = editorState.getCurrentImageName();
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

        document.getElementById("add-construction-point").addEventListener("click", async (e) => {
            const p = await renderer.waitForClick();
            console.log("constr p: ", p);
        });

        document.getElementById("add-construction-line").addEventListener("click", (e) => {

        });

        document.getElementById("add-vanishing-point-x").addEventListener("click", (e) => {

        });

        document.getElementById("add-vanishing-point-y").addEventListener("click", (e) => {

        });

        document.getElementById("add-vanishing-point-z").addEventListener("click", (e) => {

        });
    },

    async move() {
        while(1) {
            const p1 = await renderer.waitForClick();
            if (p1 === null) break;
            renderer.startMoveImage(ImageMoveMode.MOVE_BUTTON, p1[0], p1[1]);

            const p2 = await renderer.waitForClick();
            renderer.stopMoveImage(ImageMoveMode.MOVE_BUTTON);
            if (p2 === null) break;
        }
    },

    async zoomIn() {
        while(1) {
            const p = await renderer.waitForClick();
            if (p === null) break;
            renderer.zoomImage(ZoomDirection.IN, ZoomFactor.BUTTON, p[0], p[1]);
        }
    },

    async zoomOut() {
        while(1) {
            const p = await renderer.waitForClick();
            if (p === null) break;
            renderer.zoomImage(ZoomDirection.OUT, ZoomFactor.BUTTON, p[0], p[1]);
        }
    },

    async addBoundingBox() {
        const p1 = await renderer.waitForClick();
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

        const p2 = await renderer.waitForClick();

        renderer.canvasContainer.removeEventListener("mousemove", mousemoveHandler);

        console.log("bb p2:", p2);
        if (p2 === null) return;
    },

    async addKeypoint() {
        const p = await renderer.waitForClick();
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
            disableEditor(error.message || "An error occurred. Try later.");
        }
    }
    console.log(editorState);

    renderer.init();
    renderer.resize();
    renderer.draw();

    editorElements.init();
   

});