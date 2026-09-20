"use strict";

import { editorState } from "./editor-state.js";
import { renderer } from "./renderer.js";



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
            renderer.draw();
            imageIndex.value = editorState.currentImageIndex + 1;
            imageName.textContent = editorState.getCurrentImageName();
        });

        document.getElementById("image-count").textContent += editorState.work.number_of_images;

        document.getElementById("prev-image").addEventListener("click", async (e) => {
            await editorState.prevImage();
            renderer.draw();
            imageIndex.value = editorState.currentImageIndex + 1;
            imageName.textContent = editorState.getCurrentImageName();
        });
        document.getElementById("next-image").addEventListener("click", async (e) => {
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
    const canvasMessage = document.getElementById("canvas-message");
    canvasMessage.textContent = message;
    canvasMessage.classList.add("canvas-message-error");

    // Disable buttons...
}

document.addEventListener("DOMContentLoaded", async () => {

    editorState.init();
    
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

    renderer.init();
    renderer.resize();
    renderer.draw();

    editorElements.init();
   

});