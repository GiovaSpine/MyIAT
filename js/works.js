"use strict";
import * as config from "./config.js";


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
    className.pattern = config.CLASS_NAME_PATTERN;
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
            a.firstChild.nextSibling.name = `classes[${i}][id]`;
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

    const formData = new FormData(form);
    const messageBox = document.querySelector("#work-form-message");

    try {
        const res = await fetch("../api/create-work.php", {
            method: "POST",
            body: formData
        });
        const data = await res.json();

        if (!res.ok) {
            messageBox.textContent = data.error;
            messageBox.classList.add("error-message");
            return;
        }

        // Successo: reindirizza all'editor del nuovo work, o aggiorna la lista
        // window.location.href = `editor.php?id=${data.work_id}`;

    } catch (err) {
        messageBox.textContent = "Network error. Try again.";
    }
}


document.addEventListener("DOMContentLoaded", () => {
    
    // Create the first class-input of the form, as an indication for the user
    addNewClass();

    const addClassButton = document.querySelector("#add-class");
    addClassButton.addEventListener("click", addNewClass);

    const workCreationForm = document.getElementById("work-creation-form");
    workCreationForm.addEventListener("submit", workCreationSubmit);

    //getWorkList();

});