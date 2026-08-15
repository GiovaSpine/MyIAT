import { getWork, getImage } from "./utils.js";

let work;


/*
function nextImage(e, direction) {
    if (direction === "prev") {

    } elseif (direction === "next") {

    } else {
        return;
    }
}
*/

function disableEditor(message) {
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


});