import { renderer } from "./renderer.js";


/**
 * ...
 */
export let cancelWaitForClick = null;

export function waitForClick() {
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


export async function waitForImageClick(canvasImage) {
    /**
     * 
     */
    let result;
    while (true) {
        const p0 = await waitForClick();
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


export const SnapMode = Object.freeze({
    NONE: "none",
    POINT_TO_LINE: "point_to_line",
    LINE_TO_POINT: "line_to_point",
});


export async function waitForImageSnapClick(annotation, snapMode, getCtrlKeydown) {
    /**
     * 
     */
    if (snapMode === SnapMode.NONE) return null;

    // Array of (distance, point) pairs,
    // - distance: distance between the mouse and the target
    // - point: closest point of the target
    let snapResults = [];

    // Array of targets to snap to
    let snapTargets = [];
    if (snapMode === SnapMode.POINT_TO_LINE) {
        snapTargets = [...annotation.lines];
    } else if (snapMode === SnapMode.LINE_TO_POINT) {
        snapTargets = [...annotation.constructionPoints];
        for (const keypointDetection of annotation.keypointDetections) {
            snapTargets.push(...keypointDetection.keypoints);
        }
    }

    let lastMouseEvent = null;
    function keyHandler(e) {
        if (e.key === "Control" && lastMouseEvent !== null) {
            updateSnapResults(lastMouseEvent);
        }
    }

    const canvasImage = annotation.canvasImage;
    function updateSnapResults(e) {
        /**
         * ...
         */
        lastMouseEvent = e;
        snapResults = [];
        const canvasCoordinates = renderer.pagePosToCanvasPos(e.pageX, e.pageY, false);
        let imageCoordinates
        if (canvasCoordinates === null) {
            imageCoordinates = null;
        } else {
            const [canvasX, canvasY] = canvasCoordinates
            imageCoordinates = renderer.canvasPosToImagePos(canvasX, canvasY, canvasImage);
        }
        if (imageCoordinates === null) {
            for (const target of snapTargets) {
                // Reset highlight if the mouse is outside the canvas or the image
                target.highlight = false;
            }
            renderer.draw();
            return;
        }
        const [x, y] = imageCoordinates;
        for (const target of snapTargets) {
            const result = target.isClose(x, y, canvasImage.scale, renderer.dpr);
            if (result === null || !getCtrlKeydown()) {
                target.highlight = false;
            } else {
                target.highlight = true;
                snapResults.push(result);
            } 
        }
        renderer.draw();
    }
    
    document.addEventListener("mousemove", updateSnapResults);
    renderer.canvasContainer.addEventListener("wheel", updateSnapResults, { passive: false });
    document.addEventListener("keydown", keyHandler);
    document.addEventListener("keyup", keyHandler);

    let p = await waitForImageClick(canvasImage);

    document.removeEventListener("mousemove", updateSnapResults);
    renderer.canvasContainer.removeEventListener("wheel", updateSnapResults);
    document.removeEventListener("keydown", keyHandler);
    document.removeEventListener("keyup", keyHandler);

    for (const target of snapTargets) {
        // Reset highlight in case the operation was cancelled while close to a target
        target.highlight = false;
    }
    renderer.draw();

    if (p !== null) {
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
            p = closestPoint;
        }
    }

    return p;
}
