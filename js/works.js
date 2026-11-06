"use strict";

import { MIN_CLASS_ID, MAX_CLASS_ID, CLASS_COLORS, MAX_CLASSES, CLASS_NAME_PATTERN, MAX_IMAGES,
         MAX_IMAGE_SIZE, VALID_EXTENSIONS, VALID_MIME_TYPES, WORK_NAME_PATTERN, FILENAME_PATTERN,
         INVALID_FILENAME_MESSAGE, INVALID_CLASS_NAME_MESSAGE, INVALID_WORK_NAME_MESSAGE} from "./config.js";
import { createWork, deleteWork, getWorkIds, getWork, loadImage } from "./api.js"


// ============================================================================
// WORK CREATION FORM

function getFirstFreeClassId() {
    /**
     * Returns the smallest valid class id not already used in the form.
     */
    const usedIds = new Set();
    const inputIds = document.querySelectorAll("#classes-container .class-id-input");
    for (const inputId of inputIds) {
        if (inputId.value !== "") {
            usedIds.add(Number(inputId.value));
        }
    }
    for (let id = MIN_CLASS_ID; id <= MAX_CLASS_ID; id++) {
        if (!usedIds.has(id)) return id;
    }
    return "";
}


function getRandomHexColor(classesContainer) {
    /**
     * Returns a random unused color in the hex format.
     */
    const colorInputs = classesContainer.querySelectorAll(".class-color-input");

    // Convert both to upper case for confrontation
    const usedColors = new Set(
        [...colorInputs].map(input => input.value.toUpperCase())
    );
    const availableColors = CLASS_COLORS.filter(
        color => !usedColors.has(color.toUpperCase())
    );

    if (availableColors.length > 0) {
        return availableColors[Math.floor(Math.random() * availableColors.length)];
    }

    // Return a randomly generatore colore (shouldn't happen if CLASS_COLORS has enough colors)
    const value = Math.floor(Math.random() * 0x1000000);
    return "#" + value.toString(16).padStart(6, "0");
}


function updateClassInputNames() {
    /**
     * Updates the names of the class array in case of class deletion,
     * to respect the order: classes[0], classes[1], classes[2], ...
     */
    const classesContainer = document.querySelector("#classes-container");
    
    for (let i = 0; i < classesContainer.children.length; i++) {
        const classInput = classesContainer.children[i];
        classInput.querySelector(".class-id-input").name = `classes[${i}][id]`;
        classInput.querySelector(".class-name-input").name = `classes[${i}][name]`;
        classInput.querySelector(".class-color-input").name = `classes[${i}][color]`;
    }
}


function addNewClass() {
    /**
     * Adds a new class input (id, name, color, delete button) to the form.
     */
    const classesContainer = document.querySelector("#classes-container");
    const message = document.querySelector("#work-form-message");
    let n = classesContainer.children.length;

    if (n >= MAX_CLASSES) {
        message.textContent = `Warning: max amount of classes (${MAX_CLASSES}) was reached`;
        return;
    }

    const classInput = document.createElement("div");
    classInput.classList.add("class-input");

    const classId = document.createElement("input");
    classId.classList.add("class-id-input");
    classId.type = "number";
    classId.name = `classes[${n}][id]`;
    classId.min = MIN_CLASS_ID;
    classId.max = MAX_CLASS_ID;
    classId.placeholder = "Id";
    classId.required = true;
    classId.value = getFirstFreeClassId();
    classId.title = "Class ID";
    classId.addEventListener("change", () => {
        const classIdValue = Number(classId.value);
        if (classIdValue < MIN_CLASS_ID) classId.value = MIN_CLASS_ID;
        else if (classIdValue > MAX_CLASS_ID) classId.value = MAX_CLASS_ID;
        message.textContent = validateClassIds(classesContainer);
    });

    const className = document.createElement("input");
    className.classList.add("class-name-input");
    className.type = "text";
    className.name = `classes[${n}][name]`;
    className.pattern = CLASS_NAME_PATTERN.source;
    className.placeholder = "Class Name";
    className.required = true;
    className.addEventListener("change", () => {
        if (!className.validity.valid) {
            message.textContent = INVALID_CLASS_NAME_MESSAGE;
        } else {
            message.textContent = validateClassNames(classesContainer);
        }
    });


    const classColor = document.createElement("input");
    classColor.classList.add("class-color-input");
    classColor.type = "color";
    classColor.name = `classes[${n}][color]`;
    classColor.value = getRandomHexColor(classesContainer);
    classColor.title = "Class Color";

    const classDelete = document.createElement("button");
    classDelete.classList.add("delete-class");
    classDelete.type = "button";
    classDelete.textContent = "X";
    classDelete.title = "Delete Class";

    classDelete.addEventListener("click", () => {
        classInput.remove();
        message.textContent = "";
        updateClassInputNames();
    });

    classInput.appendChild(classId);
    classInput.appendChild(className);
    classInput.appendChild(classColor);
    if (n !== 0) {
        // Prevent the user to delete the only class, because at least one is required
        classInput.appendChild(classDelete);
    }

    classesContainer.appendChild(classInput);
}


function validateClassIds(classesContainer) {
    /**
     * Checks if every class input has a different id.
     * Returns the error message if an id has been used more than once.
     */
    const usedIds = new Set();
    for (const classInput of classesContainer.children) {
        let classId = classInput.querySelector(".class-id-input").value;
        if (classId === "") continue;
        if (usedIds.has(classId)) {
            return `Class ID: ${classId} has been used more than once.`;
        }
        usedIds.add(classId);
    }
    return null;
}
function validateClassNames(classesContainer) {
    /**
     * Checks if every class input has a different name.
     * Returns the error message if a name has been used more than once.
     */
    const usedNames = new Set();
    for (const classInput of classesContainer.children) {
        const className = classInput.querySelector(".class-name-input").value;
        if (className === "") continue;
        if (usedNames.has(className)) {
            return `Class name: '${className}' has been used more than once.`;
        }
        usedNames.add(className);
    }
    return null;
}


function validateClasses(classesContainer) {
    /**
     * Checks if every class input has a different id and name.
     * Returns an error message if a name or id has been used more than once.
     */
    const error1 = validateClassIds(classesContainer);
    if (error1 !== null) return error1;
    const error2 = validateClassNames(classesContainer);
    if (error2 !== null) return error2;
    return null;
}


function validateImageFiles(files) {
    /**
     * Checks the filename, number, extension, mime type and size of the selected image files.
     * Returns an error message if the files are not valid or null otherwise.
     */
    if (files.length === 0) {
        return "At least one image is required.";
    }
    if (files.length > MAX_IMAGES) {
        return `You can upload at most ${MAX_IMAGES} images.`;
    }

    for (const file of files) {
        if (!FILENAME_PATTERN.test(file.name)) {
            return `${INVALID_FILENAME_MESSAGE} '${file.name}' provided. `;
        }

        const extension = file.name.includes(".")
            ? file.name.split(".").pop().toLowerCase()
            : "";
        if (!VALID_EXTENSIONS.includes(extension)) {
            return `Invalid image extension for '${file.name}'. ` +
                `Valid extensions: ${VALID_EXTENSIONS.join(", ")}.`;
        }

        if (!VALID_MIME_TYPES.includes(file.type)) {
            return `Invalid image MIME type for '${file.name}'. ` +
                `Valid MIME types: ${VALID_MIME_TYPES.join(", ")}.`;
        }

        // Convert from bytes to MB
        const maxImageSizeMB = MAX_IMAGE_SIZE / (1024 * 1024);
        if (file.size > MAX_IMAGE_SIZE) {
            return `Image '${file.name}' is too large (max ${maxImageSizeMB} MB).`;
        }
    }

    return null;
}


function onImageFilesChange(e) {
    /**
     * Validates the image files and shows an error message if they are not valid.
     */
    const message = document.getElementById("work-form-message");
    const error = validateImageFiles(e.target.files);
    if (error !== null) {
        message.textContent = error;
    } else {
        message.textContent = "";
    }
    
}


async function workCreationSubmit(e) {
    /**
     * Creates a new work through the API and adds it to the work list.
     */
    e.preventDefault();

    const form = e.target;
    const submitButton = form.querySelector("#create-work-button");
    const classContainer = form.querySelector("#classes-container");

    const formData = new FormData(form);
    const workFormMessage = document.getElementById("work-form-message");
    const workListMessage = document.getElementById("work-list-message");
    const workList = document.getElementById("work-list");

    // Don't send the request if the classes or the images are not valid
    const classesError = validateClasses(classContainer);
    if (classesError !== null) {
        workFormMessage.textContent = classesError;
        return;
    }
    const imagesError = validateImageFiles(form.querySelector("#work-images").files);
    if (imagesError !== null) {
        workFormMessage.textContent = imagesError;
        return;
    }

    submitButton.disabled = true;

    try {
        const workId = await createWork(formData);
        workFormMessage.textContent = "Work created successfully.";

        // Reset the form
        classContainer.replaceChildren();
        form.reset();
        addNewClass()

        try {
            const work = await getWork(workId);
            
            // Create and display as the first child the new work item
            const workItem = await createWorkItem(work);
            workList.prepend(workItem);

            updateWorkListMessage(workList.children.length);

        } catch (error) {
            console.error(error);
            workListMessage.textContent = error.message;
        }

    } catch (error) {
        console.error(error);
        workFormMessage.textContent = error.message;
    } finally {
        submitButton.disabled = false;
    }

}

// ============================================================================
// WORK ITEM LIST

function updateWorkListMessage(workCount) {
    /**
     * Updates the work list message with a positive message based on the number of works.
     */
    const message = document.getElementById("work-list-message");

    if (workCount > 1) {
        message.textContent = `All ${workCount} works were loaded successfully.`;
    } else if (workCount === 1) {
        message.textContent = `Work loaded successfully.`;
    } else {
        message.textContent = "No works were created yet.";
    }
}


async function handleDeleteWork(workItem, workName, workId, deleteButton) {
    /**
     * Asks the user for confirmation, then deletes the work through the API and removes its HTML item.
     */

    if (!window.confirm(
        `Are you sure you want to delete the work: ${workName}? This action cannot be undone.`
    )) return;

    const message = document.getElementById("work-list-message");

    deleteButton.disabled = true;
    try {
        await deleteWork(workId);
        workItem.remove();
        message.textContent = "Work deleted successfully."
    } catch (error) {
        console.error(error);
        message.textContent = error.message;
    } finally {
        deleteButton.disabled = false;
    }
}


function createInfoField(label, value=null) {
    /**
     * Creates a highlighted label followed by the value.
     */
    const field = document.createElement("div");
    field.classList.add("work-info-field");

    const labelSpan = document.createElement("span");
    labelSpan.classList.add("work-info-label");
    labelSpan.textContent = label;
    field.appendChild(labelSpan);

    if (value !== null) {
        const valueSpan = document.createElement("span");
        valueSpan.textContent = value;
        field.appendChild(valueSpan);
    }

    return field;
}


async function createWorkItem(work) {
    /**
     * Creates and returns a single work item based of the work input.
     */
    const workItem = document.createElement("li");
    workItem.classList.add("work-item");

    const image = document.createElement("img");
    image.alt = work.name;
    await loadImage(image, work.last_worked_on_image_id);

    const workInfo = document.createElement("div");
    workInfo.classList.add("work-info");

    const name = createInfoField("Name:", work.name);
    const creationDate = createInfoField("Creation date:", work.creation_date);

    const classesLabel = createInfoField("Classes:");
    const classes = document.createElement("ul");
    classes.classList.add("class-list");
    for (const classObj of work.classes) {
        const classItem = document.createElement("li");

        const id = document.createElement("span");
        id.classList.add("class-id");
        id.textContent = classObj.id;

        const name = document.createElement("span");
        name.classList.add("class-name");
        name.textContent = classObj.name;

        const color = document.createElement("span");
        color.classList.add("class-color");
        color.style.backgroundColor = classObj.color;

        classItem.append(id, name, color);
        classes.appendChild(classItem);
    }

    const numberOfImages = createInfoField("Images:", work.number_of_images);

    const workButtons = document.createElement("div");
    workButtons.classList.add("work-buttons");

    const startButton = document.createElement("button");
    startButton.textContent = "Edit";
    startButton.addEventListener("click", () => {
        window.location.href = `editor.php?work_id=${work.id}`;
    });

    const deleteButton = document.createElement("button");
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", () => handleDeleteWork(workItem, work.name, work.id, deleteButton));

    const exportForm = document.createElement("form");
    exportForm.method = "GET";
    exportForm.action = "./export.php";
    const exportWorkId = document.createElement("input");
    exportWorkId.type = "hidden";
    exportWorkId.name = "work_id";
    exportWorkId.value = work.id;
    const exportButton = document.createElement("button");
    exportButton.type = "submit";
    exportButton.textContent = "Export";

    exportForm.appendChild(exportWorkId);
    exportForm.appendChild(exportButton);

    workButtons.appendChild(startButton);
    workButtons.appendChild(deleteButton);
    workButtons.appendChild(exportForm);

    workInfo.appendChild(name);
    workInfo.appendChild(creationDate);
    workInfo.appendChild(classesLabel);
    workInfo.appendChild(classes);
    workInfo.appendChild(numberOfImages);
    workInfo.appendChild(workButtons);

    workItem.appendChild(workInfo);
    workItem.appendChild(image);
    
    return workItem;
}


async function createWorkList(workIds) {
    /**
     * Creates the work list from the given workIds, by getting each work through the API,
     * and using them to create the html work items.
     */
    const workList = document.getElementById("work-list");

    // Some works might fail to load
    let failed = 0;

    for (const workId of workIds) {
        try {
            const work = await getWork(workId);
            const workItem = await createWorkItem(work);

            workList.appendChild(workItem);
        } catch (error) {
            failed++;
        }
    }
    if (failed > 0) {
        if (failed === 1) {
            throw new Error(`Unable to load a work. Try again later.`);
        } else {
            throw new Error(`Unable to load ${failed}/${workIds.length} works. Try again later.`);
        }
    }
    
    updateWorkListMessage(workIds.length);
}


// ============================================================================

document.addEventListener("DOMContentLoaded", async () => {
    
    // Create the first class-input of the form, as an indication for the user
    addNewClass();

    const addClassButton = document.querySelector("#add-class");
    addClassButton.addEventListener("click", addNewClass);

    const workImages = document.getElementById("work-images");
    workImages.accept = VALID_MIME_TYPES.join(",");
    workImages.addEventListener("change", onImageFilesChange);

    const workCreationForm = document.getElementById("work-creation-form");
    workCreationForm.addEventListener("submit", workCreationSubmit);

    const formMessage = document.getElementById("work-form-message");

    const workName = document.getElementById("work-name");
    workName.pattern = WORK_NAME_PATTERN.source;
    workName.addEventListener("change", () => {
        if (!workName.validity.valid) {
            formMessage.textContent = INVALID_WORK_NAME_MESSAGE;
        } else {
            formMessage.textContent = "";
        }
    });

    try {
        const workIds = await getWorkIds();
        await createWorkList(workIds);
    } catch (error) {
        console.error(error);
        const listMessage = document.getElementById("work-list-message");
        listMessage.textContent = error.message || "An error occurred. Try later.";
    }
});