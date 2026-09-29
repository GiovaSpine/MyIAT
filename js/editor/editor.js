"use strict";

import { editorState } from "./editor-state.js";
import { renderer } from "./renderer.js";
import { editorElements } from "./editor-elements.js";


document.addEventListener("DOMContentLoaded", async () => {

    renderer.init();

    const storedEditorState = sessionStorage.getItem("editorState");
    if (storedEditorState !== null) {
        await editorState.fromJSON(JSON.parse(storedEditorState));
    } else {
        try {
            // The workId was written in the main element
            const main = document.querySelector("main");
            const workId = main.dataset.workId;
            
            renderer.showMessage("Loading...");
            await editorState.fromServer(workId);

            sessionStorage.setItem("editorState", JSON.stringify(editorState));
        } catch (error) {
            console.error(error);
            renderer.showMessage(error.message);
            return;
        }
    }
    renderer.clearMessage();
    editorState.init();
    editorElements.init();

    editorState.onLoadComplete = (annotation) => editorElements.onLoadComplete(annotation);
    editorState.jumpToImage(editorState.currentImageIndex);

    renderer.resize();
    renderer.draw();
});