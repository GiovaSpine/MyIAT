"use strict";

import { COLORS } from "../config.js";
import { BoundingBox, KeypointDetection, Line, LoadState, Point } from "./annotations.js";
import { editorState } from "./editor-state.js";
import { renderer, ImageMoveMode, ZoomDirection, ZoomFactor } from "./renderer.js";
import { waitForClick, cancelWaitForClick, waitForImageClick, waitForImageSnapClick, SnapMode } from "./editor-input.js";
import { createAnnotationList } from "./annotation-list.js";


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
    boundKeyup: null,
    ctrlKeydown: false,

    boundMove: null,
    boundZoomIn: null,
    boundZoomOut: null,
    boundAddBoundingBox: null,
    boundAddKeypointDetection: null,
    boundAddConstructionPoint: null,
    boundAddLine: null,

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
        this.boundKeyup = (e) => this.keyupHandler(e);

        this.boundMove = () => this.move();
        this.boundZoomIn = () => this.zoomIn();
        this.boundZoomOut = () => this.zoomOut();
        this.boundAddBoundingBox = () => this.addBoundingBox();
        this.boundAddKeypointDetection = () => this.addKeypointDetection();
        this.boundAddConstructionPoint = () => this.addConstructionPoint();
        this.boundAddLine = () => this.addLine();
    },

    keydownHandler(e) {
        this.ctrlKeydown = e.ctrlKey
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

    keyupHandler(e) {
        this.ctrlKeydown = e.ctrlKey;
    },

    setButtonsEnabled(enabled) {
        if (enabled) {
            document.addEventListener("keydown", this.boundKeydown);
            document.addEventListener("keyup", this.boundKeyup)
            document.getElementById("move").addEventListener("click", this.boundMove);
            document.getElementById("zoom-in").addEventListener("click", this.boundZoomIn);
            document.getElementById("zoom-out").addEventListener("click", this.boundZoomOut);
            document.getElementById("add-bounding-box").addEventListener("click", this.boundAddBoundingBox);
            document.getElementById("add-keypoint-detection").addEventListener("click", this.boundAddKeypointDetection);
            document.getElementById("add-construction-point").addEventListener("click", this.boundAddConstructionPoint);
            document.getElementById("add-line").addEventListener("click", this.boundAddLine);
        } else {
            document.removeEventListener("keydown", this.boundKeydown);
            document.removeEventListener("keyup", this.boundKeyup)
            document.getElementById("move").removeEventListener("click", this.boundMove);
            document.getElementById("zoom-in").removeEventListener("click", this.boundZoomIn);
            document.getElementById("zoom-out").removeEventListener("click", this.boundZoomOut);
            document.getElementById("add-bounding-box").removeEventListener("click", this.boundAddBoundingBox);
            document.getElementById("add-keypoint-detection").removeEventListener("click", this.boundAddKeypointDetection);
            document.getElementById("add-construction-point").removeEventListener("click", this.boundAddConstructionPoint);
            document.getElementById("add-line").removeEventListener("click", this.boundAddLine);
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
        renderer.temporaryDraw = null;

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

    async createBoundingBox(canvasImage, classObj=null) {
        /**
         * 
         */
        const p0 = await waitForImageClick(canvasImage);
        if (p0 === null) return null;

        // Block the class at the first click
        const classSelected = classObj ?? this.chosenClass;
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
            renderer.temporaryDraw = boundingBox;
            renderer.draw();
        }

        renderer.canvasContainer.addEventListener("mousemove", mousemoveHandler);
        const p1 = await waitForImageClick(canvasImage);
        renderer.canvasContainer.removeEventListener("mousemove", mousemoveHandler);

        renderer.temporaryDraw = null;
        renderer.draw();

        if (p1 === null) return null;
        const [imageX1, imageY1] = p1;

        const boundingBox = new BoundingBox(
            imageX0, imageY0,
            imageX1, imageY1,
            classSelected
        );

        return boundingBox;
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
        const boundingBox = await this.createBoundingBox(annotation.canvasImage);
        if (boundingBox !== null) {
            annotation.addBoundingBox(boundingBox);
            renderer.draw();
        }
    },

    async addKeypointDetection() {
        /**
         * Keypoint Detection
         * Reminder that for keypoint detection there are keypoints and a bounding box
         */
        const annotation = editorState.getCurrentAnnotation();
        if (annotation.isKeypointDetectionsFull()) {
            // display message
            return;
        }

        // The first click has to be isolated, because keypointDetection has to be registerd
        // and the class has to be chosen
        const p = await waitForImageSnapClick(
            annotation,
            SnapMode.POINT_TO_LINE,
            () => this.ctrlKeydown
        );
        if (p === null) return;

        const keypointDetection = new KeypointDetection(this.chosenClass);
        keypointDetection.addKeypoint(p[0], p[1]);
        annotation.addKeypointDetection(keypointDetection);

        while (true) {
            if (keypointDetection.isKeypointsFull()) {
                // display message
                break;
            }
            const p = await waitForImageSnapClick(
                annotation,
                SnapMode.POINT_TO_LINE,
                () => this.ctrlKeydown
            );
            if (p === null) break;

            keypointDetection.addKeypoint(p[0], p[1]);
            renderer.draw();
        }

        const boundingBox = await this.createBoundingBox(
            annotation.canvasImage,
            keypointDetection.classObj
        );
        if (boundingBox !== null) {
            keypointDetection.boundingBox = boundingBox;
            renderer.draw();
        }
    },

    async addConstructionPoint() {
        /**
         * 
         */
        const annotation = editorState.getCurrentAnnotation();
        if (annotation.isConstructionPointsFull()) {
            // display message
            return;
        }
        const p = await waitForImageSnapClick(
            annotation,
            SnapMode.POINT_TO_LINE,
            () => this.ctrlKeydown
        );
        if (p === null) return;

        const constructionPoint = new Point(p[0], p[1], COLORS.constructionPoint);
        annotation.addConstructionPoint(constructionPoint);
        renderer.draw();
    },

    async addLine() {
        /**
         * 
         */
        const annotation = editorState.getCurrentAnnotation();
        if (annotation.isLinesFull()) {
            // display message
            return;
        }
        const canvasImage = annotation.canvasImage;
        const p0 =await waitForImageSnapClick(
            annotation,
            SnapMode.LINE_TO_POINT,
            () => this.ctrlKeydown
        );
        if (p0 === null) return;
        const [imageX0, imageY0] = p0;

        function mousemoveHandler(e) {
            const [canvasX, canvasY] = renderer.pagePosToCanvasPos(e.pageX, e.pageY);
            const imageCoordinates = renderer.canvasPosToImagePos(canvasX, canvasY, canvasImage);
            if (imageCoordinates === null) return;

            const line = new Line(
                imageX0, imageY0,
                imageCoordinates[0], imageCoordinates[1],
                COLORS.line
            );
            renderer.temporaryDraw = line;
            renderer.draw();
        }

        renderer.canvasContainer.addEventListener("mousemove", mousemoveHandler);
        const p1 = await waitForImageSnapClick(
            annotation,
            SnapMode.LINE_TO_POINT,
            () => this.ctrlKeydown
        );
        renderer.canvasContainer.removeEventListener("mousemove", mousemoveHandler);

        renderer.temporaryDraw = null;
        renderer.draw();

        if (p1 === null) return;
        const [imageX1, imageY1] = p1;

        const line = new Line(
            imageX0, imageY0,
            imageX1, imageY1,
            COLORS.line
        );

        annotation.addLine(line);
        renderer.draw();
    },

    createAnnotationList() {
        const annotation = editorState.getCurrentAnnotation();
        createAnnotationList(this.annotationList, annotation, editorState.work.classes);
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