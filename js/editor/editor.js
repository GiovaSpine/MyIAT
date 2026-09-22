"use strict";

import { editorState } from "./editor-state.js";
import { renderer, ImageMoveMode } from "./renderer.js";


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

const EditorMode = Object.freeze({
    NONE: "none",
    MOVE: "move",
    ADD_BOUNDING_BOX: "add-bounding-box",
    ADD_KEYPOINT: "add-keypoint",
    ADD_CONSTRUCTION_POINT: "add-construction-point",
    ADD_CONSTRUCTION_LINE: "add-construction-line",
    ADD_VANISHING_POINT_X: "add-vanishing-point-x",
    ADD_VANISHING_POINT_Y: "add-vanishing-point-y",
    ADD_VANISHING_POINT_Z: "add-vanishing-point-z",
});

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

        document.getElementById("move").addEventListener("click", async (e) => {            
            while(1) {
                const p1 = await renderer.waitForClick();
                if (p1 === null) break;
                renderer.startMoveImage(ImageMoveMode.MOVE_BUTTON, p1[0], p1[1]);

                const p2 = await renderer.waitForClick();
                renderer.stopMoveImage(ImageMoveMode.MOVE_BUTTON);
                
                if (p2 === null) break;
            }
        });

        document.getElementById("zoom-in").addEventListener("click", (e) => {

        });

        document.getElementById("zoom-out").addEventListener("click", (e) => {

        });

        document.getElementById("add-bounding-box").addEventListener("click", async (e) => {
            const p1 = await renderer.waitForClick();
            console.log("bb p1:", p1);
            if (p1 === null) return;
            const p2 = await renderer.waitForClick();
            console.log("bb p2:", p2);
            if (p2 === null) return;
        });

        document.getElementById("add-keypoint").addEventListener("click", async (e) => {
            const p = await renderer.waitForClick();
            console.log("kp: ", p);
        });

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