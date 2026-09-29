"use strict";

import { BoundingBox, LoadState } from "./annotations.js";
import { editorState } from "./editor-state.js";
import { renderer, ImageMoveMode, ZoomDirection, ZoomFactor } from "./renderer.js";
import { waitForClick, cancelWaitForClick, waitForImageClick } from "./editor-input.js";
import { calculateDistance, darkenHexColor, normalize } from "../utils.js";
import { INTERACTION_DISTANCE } from "../config.js";
import { saveAnnotation } from "../api.js";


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
            editorElements.setButtonsEnabled(false);
            renderer.setInputEnabled(false);
        } else {
            editorElements.setButtonsEnabled(true);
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

    boundKeydown: null,

    boundMove: null,
    boundZoomIn: null,
    boundZoomOut: null,
    boundAddBoundingBox: null,
    boundEditBoundingBox: null,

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

        this.boundKeydown = (e) => this.keydownHandler(e);

        this.boundMove = (e) => {
            this.runLeftButtonAction(() => this.move(), e.currentTarget);
        }
        this.boundZoomIn = (e) => {
            this.runLeftButtonAction(() => this.zoomIn(), e.currentTarget);
        }
        this.boundZoomOut = (e) => {
            this.runLeftButtonAction(() => this.zoomOut(), e.currentTarget);
        }
        this.boundAddBoundingBox = (e) => {
            this.runLeftButtonAction(() => this.addBoundingBox(), e.currentTarget);
        }
        this.boundEditBoundingBox = (e) => {
            this.runLeftButtonAction(() => this.editBoundingBox(), e.currentTarget);
        }
    },

    async runLeftButtonAction(action, button) {
        button.disabled = true;
        button.classList.add("selected-left-button");
        await action();
        button.classList.remove("selected-left-button");
        button.disabled = false;
    },

    keydownHandler(e) {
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
    },

    setButtonsEnabled(enabled) {
        if (enabled) {
            document.addEventListener("keydown", this.boundKeydown);
            document.getElementById("move").addEventListener("click", this.boundMove);
            document.getElementById("zoom-in").addEventListener("click", this.boundZoomIn);
            document.getElementById("zoom-out").addEventListener("click", this.boundZoomOut);
            document.getElementById("add-bounding-box").addEventListener("click", this.boundAddBoundingBox);
            document.getElementById("edit-bounding-box").addEventListener("click", this.boundEditBoundingBox);
        } else {
            document.removeEventListener("keydown", this.boundKeydown);
            document.getElementById("move").removeEventListener("click", this.boundMove);
            document.getElementById("zoom-in").removeEventListener("click", this.boundZoomIn);
            document.getElementById("zoom-out").removeEventListener("click", this.boundZoomOut);
            document.getElementById("add-bounding-box").removeEventListener("click", this.boundAddBoundingBox);
            document.getElementById("edit-bounding-box").removeEventListener("click", this.boundEditBoundingBox);
        }
    },

    async changeImage(changeMethod) {
        /**
         * 
         */
        // Deactivate the inputs in case of an upcoming loading
        this.setButtonsEnabled(false);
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
            this.setButtonsEnabled(true);
            renderer.setInputEnabled(true);
        }
        
        renderer.draw();

        this.imageIndex.value = editorState.currentImageIndex + 1;
        this.imageName.textContent = editorState.getCurrentImageName();
        this.createAnnotationList();
    },

    async move() {
        while(true) {
            const p0 = await waitForClick();
            if (p0 === null) break;
            renderer.startMoveImage(ImageMoveMode.MOVE_BUTTON, p0[0], p0[1]);

            const p1 = await waitForClick();
            renderer.stopMoveImage(ImageMoveMode.MOVE_BUTTON);
            if (p1 === null) break;
        }
    },

    async zoomIn() {
        while (true) {
            const p = await waitForClick();
            if (p === null) break;
            renderer.zoomImage(ZoomDirection.IN, ZoomFactor.BUTTON, p[0], p[1]);
        }
    },

    async zoomOut() {
        while (true) {
            const p = await waitForClick();
            if (p === null) break;
            renderer.zoomImage(ZoomDirection.OUT, ZoomFactor.BUTTON, p[0], p[1]);
        }
    },

    async addBoundingBox() {
        /**
         * Object Detection
         */
        const annotation = editorState.getCurrentAnnotation();
        if (annotation.isBoundingBoxesFull()) {
            // display message
            return;
        }
        const canvasImage = annotation.canvasImage;

        const p0 = await waitForImageClick(canvasImage);
        if (p0 === null) return null;

        // Block the class at the first click
        const classSelected = this.chosenClass;
        const [imageX0, imageY0] = p0;

        function mousemoveHandler(e) {
            const [canvasX, canvasY] = renderer.pagePosToCanvasPos(e.pageX, e.pageY);
            const imageCoordinates = renderer.canvasPosToImagePos(canvasX, canvasY, canvasImage);
            if (imageCoordinates === null) return null;
            const [imageX1, imageY1] = imageCoordinates;

            const boundingBox = new BoundingBox(
                imageX0, imageY0,
                imageX1, imageY1,
                classSelected
            );
            boundingBox.highlight = true;
            renderer.temporaryBoundingBox = boundingBox;
            renderer.draw();
        }

        renderer.canvasContainer.addEventListener("mousemove", mousemoveHandler);
        const p1 = await waitForImageClick(canvasImage);
        renderer.canvasContainer.removeEventListener("mousemove", mousemoveHandler);

        renderer.temporaryBoundingBox = null;
        renderer.draw();

        if (p1 === null) return null;
        const [imageX1, imageY1] = p1;

        const boundingBox = new BoundingBox(
            imageX0, imageY0,
            imageX1, imageY1,
            classSelected
        );

        annotation.addBoundingBox(boundingBox);
        renderer.draw();
    },

    async editBoundingBox() {
        const annotation = editorState.getCurrentAnnotation();
        const canvasImage = annotation.canvasImage;

        while (true) {
            let boundingBox;    // chosen bounding box
            let vertex;         // chosen vertex of the bounding box
            let x0, y0;         // actual image point clicked (not necessarily equal to the vertex)

            while (true) {
                const p0 = await waitForImageClick(canvasImage);
                if (p0 === null) return;

                const candidates = [];
                for (const boundingBox of annotation.boundingBoxes) {
                    if (boundingBox.hide) continue;
                    const vertex = boundingBox.getClosestVertex(p0[0], p0[1]);
                    const distance = calculateDistance(p0, vertex);
                    if (normalize(distance, canvasImage.scale, renderer.dpr) < INTERACTION_DISTANCE) {
                        candidates.push([boundingBox, vertex, distance]);
                    }
                }
                if (candidates.length === 0) continue;

                // Classification for the closest bounding box
                let closestBoundingBox = null
                let closestVertex = null;
                let closestDistance = Infinity;
                for (const [boundingBox, vertex, distance] of candidates) {
                    if (distance < closestDistance) {
                        closestBoundingBox = boundingBox;
                        closestVertex = vertex;
                        closestDistance = distance;
                    }
                }
                boundingBox = closestBoundingBox;
                vertex = closestVertex;
                [x0, y0] = p0;
                break;
            }
            // Now that we know the bounding box we should disable the annotation item buttons
            this.setBoundingBoxItemInputsEnabled(false, boundingBox.id);
            
            const [x1, y1] = [boundingBox.x1,  boundingBox.y1];
            const [x2, y2] = [boundingBox.x2, boundingBox.y2];
            
            // We have to determine which vertex the user clicked
            const VertexType = Object.freeze({
                TOP_LEFT: "topLeft",
                TOP_RIGHT: "topRight",
                BOTTOM_RIGHT: "bottomRight",
                BOTTOM_LEFT: "bottomLeft",
            });
            let vertexType;
            let newBoundingBox;
            if (boundingBox.x1 === vertex[0] && boundingBox.y1 === vertex[1]) {
                newBoundingBox = new BoundingBox(x0, y0, x2, y2, boundingBox.classObj);
                vertexType = VertexType.TOP_LEFT;
            } else if (boundingBox.x2 === vertex[0] && boundingBox.y1 === vertex[1]) {
                newBoundingBox = new BoundingBox(x1, y0, x0, y2, boundingBox.classObj);
                vertexType = VertexType.TOP_RIGHT;
            } else if (boundingBox.x1 === vertex[0] && boundingBox.y2 === vertex[1]) {
                newBoundingBox = new BoundingBox(x0, y1, x2, y0, boundingBox.classObj);
                vertexType = VertexType.BOTTOM_LEFT;
            } else {
                newBoundingBox = new BoundingBox(x0, y0, x1, y1, boundingBox.classObj);
                vertexType = VertexType.BOTTOM_RIGHT;
            }

            boundingBox.hide = true;
            newBoundingBox.highlight = true;
            renderer.temporaryBoundingBox = newBoundingBox;
            renderer.draw();
            
            function mousemoveHandler(e) {
                const [canvasX, canvasY] = renderer.pagePosToCanvasPos(e.pageX, e.pageY);
                const imageCoordinates = renderer.canvasPosToImagePos(canvasX, canvasY, canvasImage);
                if (imageCoordinates === null) return;

                const [imageX, imageY] = imageCoordinates;

                switch (vertexType) {
                    case VertexType.TOP_LEFT:
                        newBoundingBox = new BoundingBox(imageX, imageY, x2, y2, boundingBox.classObj);
                        break;
                    case VertexType.TOP_RIGHT:
                        newBoundingBox = new BoundingBox(x1, imageY, imageX, y2, boundingBox.classObj);
                        break;
                    case VertexType.BOTTOM_RIGHT:
                        newBoundingBox = new BoundingBox(imageX, imageY, x1, y1, boundingBox.classObj);
                        break;
                    case VertexType.BOTTOM_LEFT:
                        newBoundingBox = new BoundingBox(imageX, y1, x2, imageY, boundingBox.classObj);
                        break;
                }

                newBoundingBox.highlight = true;
                renderer.temporaryBoundingBox = newBoundingBox;
                renderer.draw();
            }

            renderer.canvasContainer.addEventListener("mousemove", mousemoveHandler);
            const p1 = await waitForImageClick(canvasImage);
            renderer.canvasContainer.removeEventListener("mousemove", mousemoveHandler);
            renderer.temporaryBoundingBox = null;
            this.setBoundingBoxItemInputsEnabled(true, boundingBox.id);
            boundingBox.hide = false;
            if (p1 === null) return;

            boundingBox.x1 = newBoundingBox.x1;
            boundingBox.y1 = newBoundingBox.y1;
            boundingBox.x2 = newBoundingBox.x2;
            boundingBox.y2 = newBoundingBox.y2;

            renderer.draw();
        }
        
    },

    setBoundingBoxItemInputsEnabled(enabled, id) {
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