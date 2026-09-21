"use strict";

import { editorState } from "./editor-state.js";
import { renderer } from "./renderer.js";

function onDataLoaded(annotation) {
    /*
    Handles the annotation and its image when they have both finished loading
    */
    const newWidth = renderer.lowerCanvas.width;
    const newHeight = renderer.lowerCanvas.height;

    console.log(annotation.imageIndex, annotation.canvasDim);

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

    if (editorState.getCurrentAnnotation() === annotation) {
        console.log(annotation.state, annotation.image.state);
        renderer.draw();
    }
}

const editorElements = {

    init() {
        const imageIndex = document.getElementById("image-index");
        imageIndex.value = editorState.currentImageIndex + 1;

        const imageName = document.getElementById("image-name");
        imageName.textContent = editorState.getCurrentImageName();

        imageIndex.addEventListener("change", async (e) => {
            let i = Number(imageIndex.value) - 1;
            i = Math.max(0, Math.min(i, editorState.work.number_of_images - 1));
            renderer.clearCanvas();
            await editorState.jumpToImage(i);
            renderer.draw();
            imageIndex.value = editorState.currentImageIndex + 1;
            imageName.textContent = editorState.getCurrentImageName();
        });

        document.getElementById("image-count").textContent += editorState.work.number_of_images;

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
    

    // Disable buttons...
}

document.addEventListener("DOMContentLoaded", async () => {

    editorState.init(onDataLoaded);
    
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