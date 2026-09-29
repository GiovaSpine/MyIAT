"use strict";

import { Annotation, LoadState } from "./annotations.js";
import { editorState } from "./editor-state.js";
import { renderer } from "./renderer.js";
import { darkenHexColor } from "../utils.js";
import { saveAnnotation, updateLastWorkedOn } from "../api.js";
import { cancelWaitForClick, move, zoomIn, zoomOut, addBoundingBox, chooseBoundingBox, editBoundingBox } from "./editor-actions.js";

export const editorElements = {
    imageIndex: null,
    imageName: null,
    annotationItemList: null,

    chosenClass: null,

    actions: null,
    bound: null,

    init() {
        this.imageIndex = document.getElementById("image-index");
        this.imageIndex.value = editorState.currentImageIndex + 1;

        this.imageName = document.getElementById("image-name");
        this.imageName.textContent = editorState.getCurrentImageName();

        this.annotationItemList = document.getElementById("annotation-list");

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

        this.savingMessage = document.getElementById("saving-message");
        document.getElementById("save").addEventListener("click", (e) => this.serverSave(e));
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
            const annotationItem = this.createBoundingBoxItem(boundingBox);
            this.annotationItemList.appendChild(annotationItem);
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

    onLoadComplete(annotation) {
        /*
        Handles the annotation and its image when they have both finished loading.
        At this point annotation.state and annotation.canvasImage.state are either LOADED or ERROR.
        */
        if (editorState.getCurrentAnnotation() === annotation) {
            if (annotation.getLoadState() === LoadState.ERROR) {
                this.setActionButtonsEnabled(false);
                renderer.setInputEnabled(false);
            } else {
                this.setActionButtonsEnabled(true);
                renderer.setInputEnabled(true);
                this.createAnnotationItemList();
            }
            renderer.draw();
        }
    },

    async changeImage(changeMethod) {
        /**
         * 
         */
        // Deactivate the inputs in case of an upcoming loading
        this.setActionButtonsEnabled(false);
        renderer.setInputEnabled(false);

        // Cancel previous ongoing operations referred to the previous image
        if (cancelWaitForClick) {
            cancelWaitForClick();
        }

        // Delete temporary drawings referred to the previous image
        renderer.temporaryBoundingBox = null;

        // Clear the annotation item list
        this.annotationItemList.replaceChildren();

        await changeMethod();
        
        // The new annotation and image can be already LOADED
        const annotation = editorState.getCurrentAnnotation();
        if (annotation.getLoadState() === LoadState.LOADED) {
            // Activate the input
            this.setActionButtonsEnabled(true);
            renderer.setInputEnabled(true);
            
            // Create the new annotation item list
            this.createAnnotationItemList();
        }
        renderer.draw();

        this.imageIndex.value = editorState.currentImageIndex + 1;
        this.imageName.textContent = editorState.getCurrentImageName();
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

    createBoundingBoxItem(boundingBox) {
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
        return annotationItem;
    },

    createAnnotationItemList() {
        const annotation = editorState.getCurrentAnnotation();
        for (const boundingBox of annotation.boundingBoxes) {
            const annotationItem = this.createBoundingBoxItem(boundingBox);
            this.annotationItemList.appendChild(annotationItem);
        }
    },

    async serverSave(e) {

        const button = e.currentTarget;
        button.disabled = true;

        const annotations = [];

        for (const annotation of editorState.annotationWindow) {
            annotations.push(annotation);
        }
        for (let i = 0; i < sessionStorage.length; i++) {
            const key = sessionStorage.key(i);
            if (!key.startsWith("annotation-")) {
                continue;
            }
            const storedAnnotation = JSON.parse(sessionStorage.getItem(key));
            const annotation = new Annotation(storedAnnotation.imageId, storedAnnotation.imageIndex);
            annotation.fromJSON(storedAnnotation);
            annotations.push(annotation);
        }

        this.savingMessage.textContent = "Saving...";

        try {
            for (const annotation of annotations) {
                await saveAnnotation(annotation);

                // Remove the annotation from the session to make room for new annotations
                sessionStorage.removeItem(annotation.storageKey());
            }

            await updateLastWorkedOn(
                editorState.work.id,
                editorState.getCurrentAnnotation().imageId
            );

            this.savingMessage.textContent = "Saved";
        } catch (error) {
            console.error(error);
            this.savingMessage.textContent = "Save failed";
        }

        button.disabled = false;
    }
}