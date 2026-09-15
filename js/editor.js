import { getWork, getImage } from "./utils.js";


const editor = {
    windowSize: 5,
    halfWindow: Math.floor(this.windowSize / 2),
    currentId: null,
    images: [],
    currentImage: null,
    annotations: null,
}

// ============================================================================

function disableEditor(message) {
    /*
    Disables theeEditor
    */
    const canvasMessage = document.getElementById("canvas-message");
    canvasMessage.textContent = message;
    canvasMessage.classList.add("canvas-message-error");

    // Disable buttons...
}

document.addEventListener("DOMContentLoaded", async () => {

    // The workId was written in the main element
    const main = document.querySelector("main");
    const workId = main.dataset.workId;
    console.log(workId);

    let work;
    const storedWork = sessionStorage.getItem(`work-${workId}`);
    if (storedWork !== null) {
        work = JSON.parse(storedWork);
    } else {
        try {
            work = await getWork(workId);
            sessionStorage.setItem(`work-${workId}`, JSON.stringify(work));
        } catch (error) {
            console.error(error);
            disableEditor(error.message || "An error occurred. Try later.");
        }
    }
    console.log(work);

    // Update the image navigation topbar
    document.getElementById("image-index").value = parseInt(work.upload_order) + 1;
    document.getElementById("image-count").textContent += work.number_of_images;

    /*
    document.getElementById("prev-image").addEventListener("click", (e) => {
        changeImage(e, "prev");
    });
    document.getElementById("next-image").addEventListener("click", (e) => {
        changeImage(e, "next");
    });
    */

    // Load the editor variable




});