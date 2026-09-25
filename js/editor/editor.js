"use strict";

import { COLORS } from "../config.js";
import { BoundingBox, Line, Point } from "./annotations.js";
import { editorState } from "./editor-state.js";
import { renderer, ImageMoveMode, ZoomDirection, ZoomFactor } from "./renderer.js";


function onDataLoadComplete(annotation) {
    /*
    Handles the annotation and its image when they have both finished loading.
    At this point annotation.state and annotation.canvasImage.state are either LOADED or ERROR.
    */
    if (editorState.getCurrentAnnotation() === annotation) {
        renderer.draw();
    }
}


const SnapMode = Object.freeze({
    NONE: "none",
    POINT_TO_LINE: "point_to_line",
    LINE_TO_POINT: "line_to_point",
});


/**
 * ...
 */
let cancelWaitForClick = null;

function waitForClick() {
    /**
     * Waits for a click on the {image, canvas} or for the Escape key to be pressed.
     * By default, an image click resolves the promise with image coordinates.
     * If getPageCoordinates is true, the promise is resolved by a click on the canvas
     * in page space as [pageX, pageY].
     * Pressing Escape resolves the promise with null.
     * If a previous waitForClick operation is still active, it is cancelled
     * by resolving its promise with null.
     */
    return new Promise((resolve) => {

        function handleClick(e) {
            cleanup();
            resolve([e.pageX, e.pageY]);
        }

        function handleKeydown(e) {
            if (e.key === "Escape") {
                cleanup();
                resolve(null);
            }
        }

        function cleanup() {
            renderer.canvasContainer.removeEventListener("click", handleClick);
            document.removeEventListener("keydown", handleKeydown);
            cancelWaitForClick = null;
        }

        // Cancel any previous waitForClick operation
        if (cancelWaitForClick !== null) {
            cancelWaitForClick();
        }

        cancelWaitForClick = () => {
            console.log("cancello operazione");
            cleanup();
            resolve(null);
        };

        renderer.canvasContainer.addEventListener("click", handleClick);
        document.addEventListener("keydown", handleKeydown);
    });
}

async function waitForImageClick(canvasImage, snapMode=SnapMode.NONE, annotation=null) {
    // Array of (distance, point) pairs,
    // - distance: distance between the mouse and the target
    // - point: closest point of the target
    let snapResults = [];

    // Array of targets to snap to
    let snapTargets = [];
    if (snapMode === SnapMode.POINT_TO_LINE) {
        snapTargets = annotation.lines;
    } else if (snapMode === SnapMode.LINE_TO_POINT) {
        snapTargets = annotation.constructionPoints;
    }

    function updateSnapCandidates(e) {
        /**
         * ...
         */
        snapResults = [];
        const [canvasX, canvasY] = renderer.pagePosToCanvasPos(e.pageX, e.pageY);
        const imageCoordinates = renderer.canvasPosToImagePos(canvasX, canvasY, canvasImage);
        if (imageCoordinates === null) return;
        const [x, y] = imageCoordinates;

        for (const target of snapTargets) {
            const p = target.isClose(x, y, annotation.canvasImage.scale, renderer.dpr);
            if (p !== null) snapResults.push(p);
        }
        renderer.draw();
    }
    if (snapMode !== SnapMode.NONE) {
        document.addEventListener("mousemove", updateSnapCandidates);
        renderer.canvasContainer.addEventListener("wheel", updateSnapCandidates, { passive: false });
    }

    let result;
    while (true) {
        const p = await waitForClick();
        if (p === null) {
            result = p;
            break;
        }
        const [canvasX, canvasY] = renderer.pagePosToCanvasPos(p[0], p[1]);
        const imageCoordinates = renderer.canvasPosToImagePos(canvasX, canvasY, canvasImage);
        if (imageCoordinates !== null) {
            result = imageCoordinates;
            break;
        }
    }

    if (snapMode !== SnapMode.NONE) {
        document.removeEventListener("mousemove", updateSnapCandidates);
        renderer.canvasContainer.removeEventListener("wheel", updateSnapCandidates);
        for (const target of snapTargets) {
            target.highlight = false;
        }
        renderer.draw();

        if (result !== null) {
            // Classification for the closest point
            let closestPoint = null;
            let closestDistance = Infinity;
            for (const [distance, point] of snapResults) {
                if (distance < closestDistance) {
                    closestDistance = distance;
                    closestPoint = point;
                }
            }
            if (closestPoint !== null) {
                result = closestPoint;
            }
        }
    }
    return result;
}


const editorElements = {
    imageIndex: null,
    imageName: null,
    chosenClass: null,

    init() {
        this.imageIndex = document.getElementById("image-index");
        this.imageIndex.value = editorState.currentImageIndex + 1;

        this.imageName = document.getElementById("image-name");
        this.imageName.textContent = editorState.getCurrentImageName();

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

        document.getElementById("image-count").textContent += editorState.work.number_of_images;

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

        document.getElementById("reset-view").addEventListener("click", (e) => {
            renderer.resetView();
        })

        document.getElementById("move").addEventListener("click", this.move);

        document.getElementById("zoom-in").addEventListener("click", this.zoomIn);

        document.getElementById("zoom-out").addEventListener("click", this.zoomOut);
        
        document.addEventListener("keydown", (e) => {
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
        });

        document.getElementById("add-bounding-box").addEventListener("click", this.addBoundingBox);

        document.getElementById("add-keypoint").addEventListener("click", this.addKeypoint);

        document.getElementById("add-construction-point").addEventListener("click", this.addConstructionPoint);

        document.getElementById("add-line").addEventListener("click", this.addLine);
    },

    async changeImage(change) {
        await change();
        if (cancelWaitForClick) {
            cancelWaitForClick();
        }
        renderer.temporaryDraw = null;
        renderer.draw();
        this.imageIndex.value = editorState.currentImageIndex + 1;
        this.imageName.textContent = editorState.getCurrentImageName();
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
        const annotation = editorState.getCurrentAnnotation();
        const canvasImage = annotation.canvasImage;

        const p0 = await waitForImageClick(canvasImage);
        if (p0 === null) return;
        const [imageX0, imageY0] = p0;

        function mousemoveHandler(e) {
            const [canvasX, canvasY] = renderer.pagePosToCanvasPos(e.pageX, e.pageY);
            const imageCoordinates = renderer.canvasPosToImagePos(canvasX, canvasY, canvasImage);
            if (imageCoordinates === null) return;

            const boundingBox = new BoundingBox(
                imageX0, imageY0,
                imageCoordinates[0], imageCoordinates[1],
                editorElements.chosenClass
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

        if (p1 === null) return;
        const [imageX1, imageY1] = p1;

        const boundingBox = new BoundingBox(
            imageX0, imageY0,
            imageX1, imageY1,
            editorElements.chosenClass
        );

        annotation.addBoundingBox(boundingBox);
        renderer.draw();
    },

    async addKeypoint() {
        
    },

    async addConstructionPoint() {
        const annotation = editorState.getCurrentAnnotation();
        const canvasImage = annotation.canvasImage;
        const p = await waitForImageClick(canvasImage, SnapMode.POINT_TO_LINE, annotation);
        if (p === null) return;

        const constructionPoint = new Point(p[0], p[1], COLORS.construction_point);
        annotation.addConstructionPoint(constructionPoint);
        renderer.draw();
    },

    async addLine() {
        const annotation = editorState.getCurrentAnnotation();
        const canvasImage = annotation.canvasImage;

        const p0 = await waitForImageClick(canvasImage, SnapMode.LINE_TO_POINT, annotation);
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
        const p1 = await waitForImageClick(canvasImage, SnapMode.LINE_TO_POINT, annotation);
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