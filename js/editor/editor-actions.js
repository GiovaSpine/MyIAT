"use strict";

import { ImageMoveMode, ZoomDirection, ZoomFactor } from "./renderer.js";
import { BoundingBox } from "./annotations.js";
import { calculateDistance, normalize } from "../utils.js";
import { INTERACTION_DISTANCE } from "../config.js";

/*
Functions associated to the actions of the left toolbar buttons of the editor:
    - move
    - zoom in / zoom out
    - add bounding box
    - edit bounding box (choose + edit)
*/

/**
 * Function that cancels the active waitForClick operation, resolving its promise with null.
 */
export let cancelWaitForClick = null;

function waitForClick(renderer) {
    /**
     * Waits for a click on the canvas or for the escape key to be pressed.
     * Resolves with the page coordinates [pageX, pageY] of the click, or with null if:
     *  - the escape key is pressed
     *  - waitForClick is called again, while this current one is still pending
     *  - cancelWaitForClick is called (e.g. the image is changed)
     */
    return new Promise((resolve) => {

        function clickHandler(e) {
            cleanup();
            resolve([e.pageX, e.pageY]);
        }

        function keydownHandler(e) {
            if (e.key === "Escape") {
                cleanup();
                resolve(null);
            }
        }

        function cleanup() {
            renderer.canvasContainer.removeEventListener("click", clickHandler);
            document.removeEventListener("keydown", keydownHandler);
            cancelWaitForClick = null;
        }

        // Cancel any previous waitForClick operation
        if (cancelWaitForClick !== null) {
            cancelWaitForClick();
        }

        cancelWaitForClick = () => {
            cleanup();
            resolve(null);
        };

        renderer.canvasContainer.addEventListener("click", clickHandler);
        document.addEventListener("keydown", keydownHandler);
    });
}

async function waitForImageClick(renderer, canvasImage) {
    /**
     * Waits for a click on the image, ignoring the clicks on the canvas outside of it.
     * Returns the image coordinates of the click, or null if the operation is cancelled.
     */
    let result;
    while (true) {
        const p0 = await waitForClick(renderer);
        if (p0 === null) {
            result = p0;
            break;
        }
        const [canvasX, canvasY] = renderer.pagePosToCanvasPos(p0[0], p0[1]);
        const imageCoordinates = renderer.canvasPosToImagePos(canvasX, canvasY, canvasImage);
        if (imageCoordinates !== null) {
            result = imageCoordinates;
            break;
        }
    }
    return result;
}

// ============================================================================

export async function move(renderer) {
    /**
     * Moves the image with the mouse: the first click starts a movement of MOVE_BUTTON type,
     * while the second one stops it.
     * Repeats until the action is cancelled.
     * The MOVE_BUTTON type avoids conflicts with the movement made with the middle mouse.
     */
    while(true) {
        const p0 = await waitForClick(renderer);
        if (p0 === null) break;
        renderer.startMoveImage(ImageMoveMode.MOVE_BUTTON, p0[0], p0[1]);

        const p1 = await waitForClick(renderer);
        renderer.stopMoveImage(ImageMoveMode.MOVE_BUTTON);
        if (p1 === null) break;
    }
}

export async function zoomIn(renderer) {
    /**
     * Zooms in the image at each click, centered on the clicked point, using the BUTTON zoom factor.
     * Repeats until the action is cancelled.
     */
    while (true) {
        const p = await waitForClick(renderer);
        if (p === null) break;
        renderer.zoomImage(ZoomDirection.IN, ZoomFactor.BUTTON, p[0], p[1]);
    }
}

export async function zoomOut(renderer) {
    /**
     * Zooms out the image at each click, centered on the clicked point, using the BUTTON zoom factor.
     * Repeats until the action is cancelled.
     */
    while (true) {
        const p = await waitForClick(renderer);
        if (p === null) break;
        renderer.zoomImage(ZoomDirection.OUT, ZoomFactor.BUTTON, p[0], p[1]);
    }
}

export async function addBoundingBox(renderer, canvasImage, getClass) {
    /**
     * Creates a bounding box from two clicks on the image, one for each opposite corner.
     * The class is taken through getClass() at the first click, and then kept even if the
     * chosen class changes.
     * Between the two clicks, a real time preview of the bounding box follows the mouse.
     * Returns the new bounding box (without id), or null if the action is cancelled.
     */
    const p0 = await waitForImageClick(renderer, canvasImage);
    if (p0 === null) return null;

    // Block the class at the first click
    const classSelected = getClass();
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
    const p1 = await waitForImageClick(renderer, canvasImage);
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

    return boundingBox;
}

export async function chooseBoundingBox(renderer, canvasImage, boundingBoxes) {
    /**
     * Waits for a click on the image near a vertex of a visible bounding box, ignoring the
     * clicks too far from every vertex, and choosing the closest bounding box to the clicked point.
     * Returns the choice (bounding box, vertex and clicked point), or null if the action
     * is cancelled.
     */
    const choice = {
        boundingBox: null,  // chosen bounding box
        vertex: null,       // chosen vertex of the bounding box
        clickedPoint: null  // actual image point clicked (not necessarily equal to the vertex)
    }
    while (true) {
        const p = await waitForImageClick(renderer, canvasImage);
        if (p === null) return null;

        const candidates = [];
        for (const boundingBox of boundingBoxes) {
            if (boundingBox.hide) continue;
            const vertex = boundingBox.getClosestVertex(p[0], p[1]);
            const distance = calculateDistance(p, vertex);
            
            if (distance < normalize(INTERACTION_DISTANCE, canvasImage.scale, renderer.dpr)) {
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
        choice.boundingBox = closestBoundingBox;
        choice.vertex = closestVertex;
        choice.clickedPoint = p;
        break;
    }
    return choice;
}

export async function editBoundingBox(renderer, canvasImage, choice) {
    /**
     * Edits the bounding box chosen with chooseBoundingBox, moving the chosen vertex with
     * the mouse while the opposite one stays fixed.
     * A real time preview of the edited bounding box follows the mouse,
     * until the next click on the image confirms the new position.
     * Returns the new corners [x1, y1, x2, y2], or null if the action is cancelled.
     * The bounding box itself is not modified.
     */
    const boundingBox = choice.boundingBox;
    const vertex = choice.vertex;
    const [x0, y0] = choice.clickedPoint;

    // We have to determine which vertex the user clicked
    const VertexType = Object.freeze({
        TOP_LEFT: "topLeft",
        TOP_RIGHT: "topRight",
        BOTTOM_RIGHT: "bottomRight",
        BOTTOM_LEFT: "bottomLeft",
    });

    let vertexType;
    let newBoundingBox;

    const [x1, y1] = [boundingBox.x1, boundingBox.y1];
    const [x2, y2] = [boundingBox.x2, boundingBox.y2];

    if (x1 === vertex[0] && y1 === vertex[1]) {
        newBoundingBox = new BoundingBox(x0, y0, x2, y2, boundingBox.classObj);
        vertexType = VertexType.TOP_LEFT;
    } else if (x2 === vertex[0] && y1 === vertex[1]) {
        newBoundingBox = new BoundingBox(x1, y0, x0, y2, boundingBox.classObj);
        vertexType = VertexType.TOP_RIGHT;
    } else if (x1 === vertex[0] && y2 === vertex[1]) {
        newBoundingBox = new BoundingBox(x0, y1, x2, y0, boundingBox.classObj);
        vertexType = VertexType.BOTTOM_LEFT;
    } else {
        newBoundingBox = new BoundingBox(x0, y0, x1, y1, boundingBox.classObj);
        vertexType = VertexType.BOTTOM_RIGHT;
    }

    newBoundingBox.highlight = true;
    renderer.temporaryBoundingBox = newBoundingBox;
    renderer.draw();
    
    function mousemoveHandler(e) {
        const [canvasX, canvasY] = renderer.pagePosToCanvasPos(e.pageX, e.pageY);
        const imageCoordinates = renderer.canvasPosToImagePos(canvasX, canvasY, canvasImage);
        if (imageCoordinates === null) return null;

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

    const p = await waitForImageClick(renderer, canvasImage);

    renderer.canvasContainer.removeEventListener("mousemove", mousemoveHandler);
    renderer.temporaryBoundingBox = null;
    if (p === null) return null;

    return [
        newBoundingBox.x1,
        newBoundingBox.y1,
        newBoundingBox.x2,
        newBoundingBox.y2
    ];
}