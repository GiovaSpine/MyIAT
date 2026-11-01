"use strict";

import { editorState } from "./editor-state.js";
import { renderer } from "./renderer.js";
import { editorElements } from "./editor-elements.js";


document.addEventListener("DOMContentLoaded", async () => {

    renderer.init();

    // The workId was written in the main element
    const main = document.querySelector("main");
    const workId = Number(main.dataset.workId);

    let storedEditorState = JSON.parse(sessionStorage.getItem("editorState"));
    if (storedEditorState !== null && storedEditorState.work.id !== workId) {
        // The session belongs to another work (e.g. logout)
        sessionStorage.clear();
        storedEditorState = null;
    }

    if (storedEditorState !== null) {
        await editorState.fromJSON(storedEditorState);
    } else {
        try {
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