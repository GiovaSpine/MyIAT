"use strict";

import { LoadState } from "./annotations.js";
import { editorState } from "./editor-state.js";
import { renderer } from "./renderer.js";
import { darkenHexColor } from "../utils.js";
import { saveAnnotation } from "../api.js";
import { cancelWaitForClick, move, zoomIn, zoomOut, addBoundingBox, chooseBoundingBox, editBoundingBox } from "./editor-actions.js";


function onDataLoadComplete(annotation) {
    /*
    Handles the annotation and its image when they have both finished loading.
    At this point annotation.state and annotation.canvasImage.state are either LOADED or ERROR.
    */

    if (editorState.getCurrentAnnotation() === annotation) {
        if (
            annotation.state === LoadState.ERROR ||
            annotation.canvasImage.state === LoadState.ERROR
        ) {
            editorElements.setActionButtonsEnabled(false);
            renderer.setInputEnabled(false);
        } else {
            editorElements.setActionButtonsEnabled(true);
            renderer.setInputEnabled(true);
            editorElements.createAnnotationList();
        }

        renderer.draw();
        // update the right column
        // ...
    }
}


const editorElements = {
    imageIndex: null,
    imageName: null,
    annotationList: null,

    chosenClass: null,

    actions: null,
    bound: null,

    init() {
        this.imageIndex = document.getElementById("image-index");
        this.imageIndex.value = editorState.currentImageIndex + 1;

        this.imageName = document.getElementById("image-name");
        this.imageName.textContent = editorState.getCurrentImageName();

        this.annotationList = document.getElementById("annotation-list");

        document.getElementById("image-count").textContent += editorState.work.number_of_images;

        this.chosenClass = editorState.work.classes[0];
        const classSelect = document.getElementById("class-select");
        for (const classObject of editorState.work.classes) {
            const option = document.createElement("option");
            option.value = classObject.id;
            option.textContent = classObject.name;
            classSelect.appendChild(option);
        }
        classSelect.addEventListener("change", () => {
            const classId = Number(classSelect.value);
            this.chosenClass = editorState.work.classes.find(
                classInfo => classInfo.id === classId
            )
        });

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

        document.getElementById("reset-view").addEventListener("click", () => renderer.resetView());

        this.actions = {
            move: () => move(renderer),
            zoomIn: () => zoomIn(renderer),
            zoomOut: () => zoomOut(renderer),
            addBoundingBox: () => this.addBoundingBoxAction(),
            editBoundingBox: async () => this.editBoundingBoxAction()
        };
        this.bound = {};
        for (const [name, action] of Object.entries(this.actions)) {
            this.bound[name] = (e) => this.runLeftButtonAction(action, e.currentTarget);
        }
    },

    async runLeftButtonAction(action, button) {
        button.disabled = true;
        button.classList.add("selected-left-button");
        await action();
        button.classList.remove("selected-left-button");
        button.disabled = false;
    },

    async addBoundingBoxAction() {
        const annotation = editorState.getCurrentAnnotation();
        if (annotation.isBoundingBoxesFull()) {
            // display message
            return;
        }
        const boundingBox = await addBoundingBox(
            renderer,
            annotation.canvasImage,
            () => this.chosenClass
        );
        if (boundingBox !== null) {
            annotation.addBoundingBox(boundingBox);
            renderer.draw();
        }
    },

    async editBoundingBoxAction() {
        const annotation = editorState.getCurrentAnnotation();
        while (true) {
            const choice = await chooseBoundingBox(
                renderer,
                annotation.canvasImage,
                annotation.boundingBoxes
            );
            if (choice === null) return;
            this.setItemInputsEnabled(false, choice.boundingBox.id);
            await editBoundingBox(
                renderer,
                annotation.canvasImage,
                choice
            );
            this.setItemInputsEnabled(true, choice.boundingBox.id);
        }
    },

    setActionButtonsEnabled(enabled) {
        if (enabled) {
            document.addEventListener("keydown", this.bound.keydown);
            document.getElementById("move").addEventListener("click", this.bound.move);
            document.getElementById("zoom-in").addEventListener("click", this.bound.zoomIn);
            document.getElementById("zoom-out").addEventListener("click", this.bound.zoomOut);
            document.getElementById("add-bounding-box").addEventListener("click", this.bound.addBoundingBox);
            document.getElementById("edit-bounding-box").addEventListener("click", this.bound.editBoundingBox);
        } else {
            document.removeEventListener("keydown", this.bound.keydown);
            document.getElementById("move").removeEventListener("click", this.bound.move);
            document.getElementById("zoom-in").removeEventListener("click", this.bound.zoomIn);
            document.getElementById("zoom-out").removeEventListener("click", this.bound.zoomOut);
            document.getElementById("add-bounding-box").removeEventListener("click", this.bound.addBoundingBox);
            document.getElementById("edit-bounding-box").removeEventListener("click", this.bound.editBoundingBox);
        }
    },

    async changeImage(changeMethod) {
        /**
         * 
         */
        // Deactivate the inputs in case of an upcoming loading
        this.setActionButtonsEnabled(false);
        renderer.setInputEnabled(false);

        if (cancelWaitForClick) {
            // Cancel previous ongoing operations referred to the previous image
            cancelWaitForClick();
        }

        // Delete temporary drawings reffered to the previous image
        renderer.temporaryBoundingBox = null;

        await changeMethod();
        
        const annotation = editorState.getCurrentAnnotation();
        if (
            annotation.state === LoadState.LOADED &&
            annotation.canvasImage.state === LoadState.LOADED
        ) {
            // In this case there is no loading, we can already enable the inputs
            this.setActionButtonsEnabled(true);
            renderer.setInputEnabled(true);
        }
        renderer.draw();

        this.imageIndex.value = editorState.currentImageIndex + 1;
        this.imageName.textContent = editorState.getCurrentImageName();
        this.createAnnotationList();
    },

    setItemInputsEnabled(enabled, id) {
        const select = document.querySelector(`#bounding-box-item-${id} select`)
        const buttons = document.querySelectorAll(`#bounding-box-item-${id} button`);
        select.disabled = !enabled;
        for (const button of buttons) {
            button.disabled = !enabled;
        }
    },

    toggleBoundingBoxVisibility(boundingBox, visibilityImage) {
        if (boundingBox.hide) {
            boundingBox.hide = false;
            visibilityImage.src = "../images/icons/visible.svg";
        } else {
            boundingBox.hide = true;
            visibilityImage.src = "../images/icons/hidden.svg";
        }
        renderer.draw();
    },

    createAnnotationList() {
        const annotation = editorState.getCurrentAnnotation();

        for (const boundingBox of annotation.boundingBoxes) {
            const annotationItem = document.createElement("div");
            annotationItem.id = `bounding-box-item-${boundingBox.id}`;
            annotationItem.classList.add("annotation-item");

            annotationItem.style.backgroundColor = boundingBox.classObj.color;
            annotationItem.style.borderColor = darkenHexColor(boundingBox.classObj.color);
           

            const details = document.createElement("div");
            details.classList.add("annotation-item-details");
            
            const span = document.createElement("span");
            span.textContent = `Bounding Box ${boundingBox.id}`;
            
            const select = document.createElement("select");
            for (const classObject of editorState.work.classes) {
                const option = document.createElement("option");
                option.value = classObject.id;
                option.textContent = classObject.name;
                select.appendChild(option);
            }
            select.value = boundingBox.classObj.id;
            select.addEventListener("change", () => this.changeBoundingBoxClass(boundingBox));

            details.appendChild(span);
            details.appendChild(select);

            const actions = document.createElement("div");
            actions.classList.add("annotation-item-actions");
            
            const visibilityButton = document.createElement("button");
            const visibilityImage = document.createElement("img");
            visibilityImage.alt = "Visibility";
            if (boundingBox.hide) {
                visibilityImage.src = "../images/icons/hidden.svg";
            } else {
                visibilityImage.src = "../images/icons/visible.svg";
            }
            
            visibilityButton.addEventListener(
                "click",
                () => this.toggleBoundingBoxVisibility(boundingBox, visibilityImage)
            );
            visibilityButton.appendChild(visibilityImage);
            
            const deleteButton = document.createElement("button");
            const deleteImage = document.createElement("img");
            deleteImage.alt = "Delete";
            deleteImage.src = "../images/icons/delete.svg";
            deleteButton.addEventListener("click", () => this.deleteBoundingBox(boundingBox));
            deleteButton.appendChild(deleteImage);

            actions.appendChild(visibilityButton);
            actions.appendChild(deleteButton);

            annotationItem.appendChild(details);
            annotationItem.appendChild(actions);
            this.annotationList.appendChild(annotationItem);
        }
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