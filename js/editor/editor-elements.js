"use strict";

import { LoadState } from "./annotations.js";
import { editorState } from "./editor-state.js";
import { renderer } from "./renderer.js";
import { darkenRgbColor } from "../utils.js";
import { cancelWaitForClick, move, zoomIn, zoomOut,addBoundingBox,
         chooseBoundingBox, editBoundingBox } from "./editor-actions.js";

export const editorElements = {
    imageIndex: null,
    imageName: null,
    rightColumnMessage: null,
    annotationItemList: null,

    // The chosen class that will be used for the next add bounding box action
    chosenClass: null,

    // Functions for the actions of the left toolbar:
    //  - move
    //  - zoom in/out
    //  - add bounding box
    //  - edit bounding box
    actions: null,

    // Bound event handler references.
    // Stored so the same function reference can be used with
    // addEventListener() and removeEventListener().
    bound: null,

    init() {
        this.imageIndex = document.getElementById("image-index");
        this.imageIndex.value = editorState.currentImageIndex + 1;

        this.imageName = document.getElementById("image-name");
        this.imageName.textContent = editorState.getCurrentImageName();

        this.rightColumnMessage = document.getElementById("right-column-message");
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

        renderer.onBoundingBoxHover = (id, highlighted) => this.setItemHighlighted(id, highlighted);

        this.savingMessage = document.getElementById("saving-message");
        document.getElementById("save").addEventListener("click", (e) => this.serverSave(e));

        document.getElementById("quit").addEventListener("click", (e) => this.quitEditor(e));
        editorState.onSessionOverflow = (message) => this.savingMessage.textContent = message;
    },

    async runLeftButtonAction(action, button) {
        /**
         * Highlights the action button on the left toolbar and performs the action.
         */
        button.disabled = true;
        button.classList.add("selected-left-button");
        await action();
        button.classList.remove("selected-left-button");
        button.disabled = false;
    },

    async addBoundingBoxAction() {
        /**
         * Adds a bounding box to the annotation
         */
        const annotation = editorState.getCurrentAnnotation();
        if (annotation.isBoundingBoxesFull()) {
            this.appendRightColumnMessage("Warning: the max amount of bounding boxes was reached.");
            return;
        }
        this.appendRightColumnMessage("Click on the image to set the first and second corner.");

        const boundingBox = await addBoundingBox(
            renderer,
            annotation.canvasImage,
            () => this.chosenClass
        );
        if (boundingBox !== null) {
            annotation.pushBoundingBox(boundingBox);
            const annotationItem = this.createBoundingBoxItem(annotation, boundingBox);
            this.annotationItemList.appendChild(annotationItem);
            this.appendRightColumnMessage("Bounding box added.");
            renderer.draw();
        }
    },

    async editBoundingBoxAction() {
        /**
         * Performs the edit bounding box action in 2 phases:
         *  1) Chooses a bounding box by waiting for a click near the corner of a bounding box
         *  2) Edits the chosen bounding box, showing the modifications in real time, disabling
         *     the buttons of the corresponding annotation item of the right column
         */
        const annotation = editorState.getCurrentAnnotation();

        this.appendRightColumnMessage("Click near the corner of an existing bounding box to edit it.");
        while (true) {
            const choice = await chooseBoundingBox(
                renderer,
                annotation.canvasImage,
                annotation.boundingBoxes
            );
            if (choice === null) return;

            this.appendRightColumnMessage(`Bounding box ${choice.boundingBox.id} chosen for editing.`);

            choice.boundingBox.hide = true;
            this.setItemInputsEnabled(false, choice.boundingBox.id);
            const newPosition = await editBoundingBox(
                renderer,
                annotation.canvasImage,
                choice
            );
            this.setItemInputsEnabled(true, choice.boundingBox.id);
            choice.boundingBox.hide = false;

            if (newPosition === null) return;
            
            const [x1, y1, x2, y2] = newPosition;
            annotation.updateBoundingBoxPosition(choice.boundingBox, x1, y1, x2, y2);
            renderer.draw();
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
        /**
         * Handles the annotation and its image when they have both finished loading.
         * At this point annotation.state and annotation.canvasImage.state are either LOADED or ERROR.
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

        // Clear the message space
        this.rightColumnMessage.replaceChildren();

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

    appendRightColumnMessage(message) {
        /**
         * 
         */
        const box = this.rightColumnMessage;

        // Distance between the bottom of the element and the bottom of the content
        //  - clientHeight is the height of the element rightColumnMessage
        //  - scrollHeight is the total height of the content, that can be > clientHeight
        //  - scrollTop is the distance between the top of the content and the top of the element
        const distanceFromBottom = box.scrollHeight - box.scrollTop - box.clientHeight;

        // Scroll automatically if the user has not scrolled up more than the height of the element
        const shouldScroll = distanceFromBottom <= box.clientHeight;

        const p = document.createElement("p");
        p.textContent = "> " + message;
        box.appendChild(p);

        if (shouldScroll) box.scrollTop = box.scrollHeight;
    },

    getHtmlItemId(id) {
        return `bounding-box-item-${id}`;
    },

    setItemInputsEnabled(enabled, id) {
        const select = document.querySelector(`#${this.getHtmlItemId(id)} select`);
        const buttons = document.querySelectorAll(`#${this.getHtmlItemId(id)} button`);
        if (select === null) return;
        select.disabled = !enabled;
        for (const button of buttons) {
            button.disabled = !enabled;
        }
    },

    setBoundingBoxHighlighted(highlighted, boundingBox) {
        /**
         * Highlights the bounding box on the canvas, as well as the corresponding annotation item,
         * on the right column.
         */
        boundingBox.highlight = highlighted;
        this.setItemHighlighted(boundingBox.id, highlighted);
        renderer.draw();
    },

    setItemHighlighted(id, highlighted) {
        /**
         * Highlights an annotation item with a specific id, on the annotation list
         * of the right column.
         * This function is also passed to the rendere as onBoundingBoxOver, to highlight the item,
         * when the mouse in on top the corresponding bounding box.
         */
        const item = document.querySelector(`#${this.getHtmlItemId(id)}`);
        if (item === null) return;
        if (highlighted) {
            item.classList.add("highlight-item");
        } else {
            item.classList.remove("highlight-item");
        }
    },

    changeBoundingBoxClass(annotation, boundingBox, classId) {
        const item = document.querySelector(`#${this.getHtmlItemId(boundingBox.id)}`);
        const classObj = editorState.work.classes.find(
            classObject => classObject.id === Number(classId)
        );
        item.style.backgroundColor = classObj.color;
        item.style.borderColor = darkenRgbColor(classObj.color);
        const oldClassName = boundingBox.classObj.name;
        const newClassName = classObj.name;
        annotation.changeBoundingBoxClass(boundingBox, classObj);
        this.appendRightColumnMessage(`Class changed for bounding box ${boundingBox.id}: 
            from '${oldClassName}' to '${newClassName}.'`);
        renderer.draw();
    },

    toggleBoundingBoxVisibility(annotation, boundingBox, visibilityImage) {
        annotation.toggleBoundingBoxVisibility(boundingBox);
        if (boundingBox.hide) {
            visibilityImage.src = "../images/icons/hidden.svg";
        } else {
            visibilityImage.src = "../images/icons/visible.svg";
        }
        renderer.draw();
    },

    deleteBoundingBox(annotation, boundingBox, annotationItem) {
        annotation.removeBoundingBox(boundingBox);
        this.annotationItemList.removeChild(annotationItem);
        this.appendRightColumnMessage(`Bounding box ${boundingBox.id} deleted.`);
        renderer.draw();
    },

    createBoundingBoxItem(annotation, boundingBox) {
        const annotationItem = document.createElement("div");
        annotationItem.id = this.getHtmlItemId(boundingBox.id);
        annotationItem.classList.add("annotation-item");

        annotationItem.style.backgroundColor = boundingBox.classObj.color;
        annotationItem.style.borderColor = darkenRgbColor(boundingBox.classObj.color);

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
        select.addEventListener("change", () =>
            this.changeBoundingBoxClass(annotation, boundingBox, select.value)
        );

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
        
        visibilityButton.addEventListener("click", () =>
            this.toggleBoundingBoxVisibility(annotation, boundingBox, visibilityImage)
        );
        visibilityButton.appendChild(visibilityImage);
        
        const deleteButton = document.createElement("button");
        const deleteImage = document.createElement("img");
        deleteImage.alt = "Delete";
        deleteImage.src = "../images/icons/delete.svg";
        deleteButton.addEventListener("click", () =>
            this.deleteBoundingBox(annotation, boundingBox, annotationItem)
        );
        deleteButton.appendChild(deleteImage);

        annotationItem.addEventListener("mouseenter", () =>
            this.setBoundingBoxHighlighted(true, boundingBox)
        );
        annotationItem.addEventListener("mouseleave", () =>
            this.setBoundingBoxHighlighted(false, boundingBox)
        );

        actions.appendChild(visibilityButton);
        actions.appendChild(deleteButton);

        annotationItem.appendChild(details);
        annotationItem.appendChild(actions);
        return annotationItem;
    },

    createAnnotationItemList() {
        const annotation = editorState.getCurrentAnnotation();
        for (const boundingBox of annotation.boundingBoxes) {
            const annotationItem = this.createBoundingBoxItem(annotation, boundingBox);
            this.annotationItemList.appendChild(annotationItem);
        }
    },

    async serverSave(e) {
        const button = e.currentTarget;
        button.disabled = true;

        this.savingMessage.textContent = "Saving...";
        this.savingMessage.textContent = await editorState.onSaveClick();

        button.disabled = false;
    },

    quitEditor(e) {
        /**
         * Quits the editor checking if there are unsaved annotations, and if so alerts the
         * user, asking permission to quit or cancel the operation.
         * Clears the session storage e redirects to quit-work.php page.
         */
        const button = e.currentTarget;
        button.disabled = true;

        const unsavedAnnotations = editorState.getAllUnsavedAnnotations();
        
        let proceed = false;
        if (unsavedAnnotations.length > 1) {
            proceed = window.confirm(
                `There are ${unsavedAnnotations.length} unsaved annotations. ` +
                "Do you want to continue and lose these changes?"
            );
        } else if (unsavedAnnotations.length === 1) {
            proceed = window.confirm(
                "There is an unsaved annotation. Do you want to continue and lose these changes?"
            );
        } else {
            proceed = true;
        }
        if (!proceed) {
            button.disabled = false;
            return;
        }
        
        // Prevent the editorState from auto saving in the session when leaving
        editorState.setSessionAutosaveEnabled(false);

        sessionStorage.clear();

        const form = document.createElement("form");
        form.method = "POST";
        form.action = "../pages/quit-work.php";

        document.body.appendChild(form);
        form.submit();
    }
}