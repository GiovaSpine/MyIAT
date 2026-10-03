"use strict";

import { exportWork } from "./api.js";


function downloadBlob(blob, filename) {
    /**
     * Makes the browser download the blob as a file with the given name.
     */
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
}


async function exportSubmit(e) {
    /**
     * Exports the work through the API in the selected format and downloads the zip.
     */
    e.preventDefault();

    // The work id and name were written on the main element
    const main = document.querySelector("main");
    const workId = main.dataset.workId;
    const workName = main.dataset.workName;

    const format = document.getElementById("export-format").value;
    const exportButton = document.getElementById("export-submit-button");
    const message = document.getElementById("export-message");

    exportButton.disabled = true;
    message.textContent = "Exporting...";

    try {
        const zip = await exportWork(workId, format);
        downloadBlob(zip, `${workName}_${format}.zip`);
        message.textContent = "Export completed.";
    } catch (error) {
        console.error(error);
        message.textContent = error.message;
    } finally {
        exportButton.disabled = false;
    }
}


document.addEventListener("DOMContentLoaded", () => {
    const exportForm = document.getElementById("export-form");
    exportForm.addEventListener("submit", exportSubmit);
});
