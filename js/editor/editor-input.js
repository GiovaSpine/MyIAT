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
