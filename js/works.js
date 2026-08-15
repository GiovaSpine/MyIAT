"use strict";
import * as config from "./config.js";
import {enableFetchDebug} from "./debug.js";


function addNewClass() {
    /*
    ...
    */
    const classesContainer = document.querySelector("#classes-container");
    let n = classesContainer.children.length;

    if (n >= config.MAX_CLASSES) {
        classesContainer.nextElementSibling.textContent =
            `Warning: max amount of classes (${config.MAX_CLASSES}) was reached`;
        return;
    }
    
    const classInput = document.createElement("div");
    classInput.classList.add("class-input");

    const classId = document.createElement("input");
    classId.type = "number";
    classId.name = `classes[${n}][id]`;
    classId.min = config.MIN_ID;
    classId.max = config.MAX_ID;
    classId.placeholder = "Id";

    const className = document.createElement("input");
    className.type = "text";
    className.name = `classes[${n}][name]`;
    className.pattern = config.CLASS_NAME_PATTERN.source;
    className.placeholder = "Class Name";
    className.required = true;

    const classDelete = document.createElement("button");
    classDelete.textContent = "X";

    const classP = document.createElement("p");

    classDelete.addEventListener("click", () => {
        classInput.remove();
        classesContainer.nextElementSibling.textContent = "";

        // Update the IDs of the class array (it needs to be in order)
        for (let i = 0; i < classesContainer.children.length; i++) {
            const a = classesContainer.children[i];
            a.firstChild.name = `classes[${i}][id]`;
            a.firstChild.nextSibling.name = `classes[${i}][name]`;
        }
    });

    classInput.appendChild(classId);
    classInput.appendChild(className);
    if (n !== 0)  // The first class-input is required (can't be deleted)
        classInput.appendChild(classDelete);
    classInput.appendChild(classP);

    classesContainer.appendChild(classInput);
}


async function workCreationSubmit(e) {
    e.preventDefault();

    const formData = new FormData(e.target);
    /*
    console.log('=== FORM DATA STRUCTURE ===');
    for (let [key, value] of formData.entries()) {
        if (value instanceof File) {
            console.log(`${key}:`, {
                name: value.name,
                size: value.size + ' bytes',
                type: value.type
            });
        } else {
            console.log(`${key}:`, value);
        }
    }
    console.log('=== END FORM DATA ===');
    */
    const messageBox = document.querySelector("#work-form-message");
    const workList = document.getElementById("work-list");

    try {
        const response = await fetch("../api/create-work.php", {
            method: "POST",
            body: formData
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(
                data.error || "Unable to create work. Try again later."
            );
        }

        const workId = data.work_id;

        // Retrieve the newly created work
        const workResponse = await fetch(
            `../api/get-work.php?id=${workId}`
        );

        const workData = await workResponse.json();

        if (!workResponse.ok || !workData.success) {
            throw new Error(
                workData.error || "Unable to load the created work. Try again later."
            );
        }

        // Create and display as the first child the new work item
        const workItem = await createWorkItem(workData.work);
        workList.prepend(workItem);

        messageBox.textContent = "Work created successfully.";

    } catch (error) {
        console.error(error);
        messageBox.textContent = error.message;
    }
}

// ============================================================================

async function deleteWork(e) {
    const message = document.getElementById("work-list-message");
    const workItem = e.currentTarget.closest(".work-item");
    const workId = workItem.dataset.workId;

    try {
        const formData = new FormData();
        formData.append("id", workId);

        const response = await fetch("../api/delete-work.php", {
            method: "POST",
            body: formData
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(
                data.error || "Unable to delete work. Try again later."
            );
        }

        workItem.remove();

    } catch (error) {
        console.error(error);
        console.log(message);
        message.textContent = error.message;
    }
}

async function createWorkItem(work) {
    /*
    Creates the single work item and returns it.
    */

    const workItem = document.createElement("li");
    workItem.classList.add("work-item");

    // Specify the id of the work on the element
    workItem.dataset.workId = work.id;

    // Thumbnail
    const image = document.createElement("img");
    image.alt = work.name;

    const imageResponse = await fetch(
        `../api/get-image.php?id=${work.thumbnail_id}`
    );

    if (!imageResponse.ok) {
        throw new Error(
            `Failed to load thumbnail for work ${work.id}`
        );
    }

    const imageBlob = await imageResponse.blob();
    image.src = URL.createObjectURL(imageBlob);

    // Name
    const name = document.createElement("p");
    name.textContent = `Name: ${work.name}`;

    // Creation date
    const creationDate = document.createElement("p");
    creationDate.textContent = `Creation-date: ${work.creation_date}`;

    // Classes
    const classes = document.createElement("p");
    let classText = "";

    for (let i = 0; i < work.classes.length; i++) {
        classText += `(${work.classes[i].id}: ${work.classes[i].name})`;

        if (i < work.classes.length - 1) {
            classText += ", ";
        }
    }

    classes.textContent = `Classes: ${classText}`;

    // Number of images
    const numberOfImages = document.createElement("p");
    numberOfImages.textContent = `Images: ${work.number_of_images}`;

    // Button to start the work
    const startButton = document.createElement("button");
    startButton.textContent = "Edit";
    startButton.addEventListener("click", () => {
        window.location.href = `editor.php?work_id=${work.id}`;
    });

    // Button to delete the work
    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", deleteWork);

    // Add everything to the work
    workItem.appendChild(image);
    workItem.appendChild(name);
    workItem.appendChild(creationDate);
    workItem.appendChild(classes);
    workItem.appendChild(numberOfImages);
    workItem.appendChild(startButton);
    workItem.appendChild(deleteButton);

    return workItem;
}


async function createWorkList(workIds) {
    const workList = document.getElementById("work-list");

    // Some works might fail to load
    let failed = 0;

    for (const workId of workIds) {
        try {
            const response = await fetch(
                `../api/get-work.php?id=${workId}`
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.error || "Unable to load work. Try later.");
            }

            const workItem = await createWorkItem(data.work);
            workList.appendChild(workItem);

        } catch (error) {
            failed++;
            console.error(error);
        }
    }

    if (failed > 0) {
        // Some works failed to load
        if (failed == 1) {
            throw new Error("Unable to load a work. Try again later.");
        } else {
            throw new Error(`Unable to load ${failed}/${workIds.length} works. Try again later.`);
        }
    }
}


async function getWorkIds() {
    const response = await fetch("../api/get-work-ids.php");
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.error || "Unable to load works. Try later.");
    }

    return data.work_ids;
}

// ============================================================================

document.addEventListener("DOMContentLoaded", async () => {

    // Add the regexp pattern specified in the config file
    const workName = document.getElementById("work-name");
    workName.pattern = config.WORK_NAME_PATTERN.source;
    
    // Create the first class-input of the form, as an indication for the user
    addNewClass();

    const addClassButton = document.querySelector("#add-class");
    addClassButton.addEventListener("click", addNewClass);

    const workCreationForm = document.getElementById("work-creation-form");
    workCreationForm.addEventListener("submit", workCreationSubmit);

    const message = document.getElementById("work-list-message");

    try {
        const workIds = await getWorkIds();
        await createWorkList(workIds);
    } catch (error) {
        console.error(error);
        message.textContent = error.message || "An error occurred. Try later.";
    }

});