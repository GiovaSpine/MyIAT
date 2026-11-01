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

        this.saveButton = document.getElementById("save");
        this.saveMessage = document.getElementById("saving-message");
        this.saveButton.addEventListener("click", () => this.serverSave(
            this.saveButton,
            this.saveMessage
        ));

        document.getElementById("quit").addEventListener("click", (e) => this.quitEditor(e));

        this.importantMessagesContainer = document.getElementById("important-messages-container");

        this.autosaveDialog = document.getElementById("autosave-dialog");
        this.autosaveButton = document.getElementById("autosave");
        this.autosaveMessage = this.autosaveButton.querySelector("span");
        this.autosaveButton.addEventListener("click", () => this.serverSave(
            this.autosaveButton, 
            this.autosaveMessage)
        );

        editorState.onMemoryFull = (message) => this.setAutosaveDialogVisible(null, message);
        editorState.onAutosaveFailed = (message) => this.setAutosaveDialogVisible(false, message);
        editorState.onMemoryAvailable = (message) => this.setAutosaveDialogVisible(true, message);
    },

    async runLeftButtonAction(action, button) {
        /**
         * Disables and highlights the action button on the left toolbar, waits for the action,
         * and finally enables and de-highlights the button after.
         */
        button.disabled = true;
        button.classList.add("selected-left-button");
        await action();
        button.classList.remove("selected-left-button");
        button.disabled = false;
    },

    async addBoundingBoxAction() {
        /**
         * Adds a bounding box to the current annotation, if the max amount
         * of bounding boxes has not been reached yet.
         * Waits for the bounding box to be created, add the new bounding box to the annotation,
         * then creates the corresponding annotation item on the right column
         * and draws the new bounding box.
         * If the action is cancelled, nothing is added.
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
         * Edits the bounding boxes of the current annotation, in 2 phases:
         *  1) Waits for a bounding box to be chosen, by a click near one of its corners
         *  2) Waits for the chosen bounding box to be edited, disabling the inputs
         *     of the corresponding annotation item.
         *     Then updates the bounding box position in the annotation and draws it
         * The phases are repeated until the action is cancelled.
         * A bounding box being edited when the action is cancelled is restored to its previous position.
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

            if (newPosition === null) {
                renderer.draw();
                return;
            }
            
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
         * Called when the annotation and its image have finished loading.
         * If it's still the current annotation and load state is LOADED enables the editor inputs
         * and creates the annotation item list, otherwise if load state is ERROR, disables
         * the editor input, finally draws the annotation.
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

    setNavigationEnabled(enabled) {
        /**
         * Enables or disables the navigation controls of the topbar
         * (previous image, image index and next image).
         */
        document.getElementById("navigation-topbar")
            .querySelectorAll("input, button")
            .forEach(element => element.disabled = !enabled);
    },

    async changeImage(changeMethod) {
        /**
         * Changes the current image using changeMethod (prev, next or jump to an image).
         * Disables the inputs and clears everything referred to the previous image.
         * If the new annotation is already loaded (already in the window),
         * enables the inputs and creates its annotation item list.
         * Finally updates the image index and name in the topbar.
         */

        // Prevent the navigation if the editor is saving, to avoid session overflows
        if (editorState.saving) return;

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
         * Appends a message to the message box of the right column, scrolling automatically
         * to it only if the user has not scrolled up to read the older messages.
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
        /**
         * Enables or disables the inputs of the bounding box item with the given id.
         */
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
         * This function is also passed to the renderer as onBoundingBoxHover, to highlight the item
         * when the mouse is on top of the corresponding bounding box.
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
        /**
         * Creates and returns the annotation item of the given bounding box.
         * The item is colored like the bounding box class, and contains:
         *  - the bounding box name with id, and a select to change its class
         *  - a button to toggle its visibility and a button to delete the bounding box
         * Hovering the item highlights the corresponding bounding box on the canvas.
         */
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

    setAutosaveDialogVisible(success, message) {
        /**
         * Updates the autosave dialog according to the state of the autosave:
         *  - success = null: an autosave started, the dialog is shown with the message
         *    and its save button is disabled while the autosave is in progress
         *  - success = true: the session storage space has been freed (by the autosave
         *    or by a manual save), the dialog is hidden and the message is shown in the topbar
         *  - success = false: the autosave failed, the dialog stays visible with the message
         *    and its save button is enabled, so the user can try to save manually
         */
        if (success === null) {
            // An autosave started
            this.importantMessagesContainer.classList.remove("hide");
            this.autosaveDialog.querySelector("span").textContent = message;
            this.autosaveButton.disabled = true;
            this.saveMessage.textContent = "";
            this.autosaveMessage.textContent = "Autosaving...";
        } else if (success) {
            // The autosave was completed succesfully
            this.importantMessagesContainer.classList.add("hide");
            this.autosaveDialog.querySelector("span").textContent = "";
            this.saveMessage.textContent = message;
        } else {
            // The autosave failed, a manual save is required
            this.autosaveDialog.querySelector("span").textContent = message;
            this.autosaveButton.disabled = false;
            this.autosaveMessage.textContent = "Save";
        }
    },

    async serverSave(button, message) {
        if (editorState.saving) return;
        
        button.disabled = true;

        // Prevent the navigation to avoid session overflows
        this.setNavigationEnabled(false);
        message.textContent = "Saving...";

        message.textContent = await editorState.onSaveClick();

        this.setNavigationEnabled(true);

        button.disabled = false;
    },

    quitEditor(e) {
        /**
         * Quits the editor, checking if there are unsaved annotations, and if so alerts the
         * user, asking permission to quit or cancel the operation.
         * Clears the session storage and redirects to the quit-work.php page.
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