"use strict";

const MAX_CLASSES = 20;

function addNewClass() {
    const classesContainer = document.querySelector("#classes-container");
    let n = classesContainer.children.length;

    if (n > MAX_CLASSES) {
        return;
    }

    const classInput = document.createElement("div");
    classInput.classList.add("class-input");

    const classId = document.createElement("input");
    classId.type = "number";
    classId.name = `classes[${n}][id]`;
    classId.min = "0";
    classId.max = "20";
    classId.placeholder = "Id";

    const className = document.createElement("input");
    className.type = "text";
    className.name = `classes[${n}][nome]`;
    className.pattern = "^\\w+$"
    className.placeholder = "Class Name";
    className.required = true;

    const classDelete = document.createElement("button");
    classDelete.textContent = "X";

    const classP = document.createElement("p");

    classDelete.addEventListener("click", () => {
        classInput.remove();

        // Aggiorniamo l'array associativo
        for (let i = 0; i < classesContainer.children.length; i++) {
            const a = classesContainer.children[i];
            a.firstChild.name = `classes[${i}][id]`;
            a.firstChild.nextSibling.name = `classes[${i}][id]`;
        }
    });

    classInput.appendChild(classId);
    classInput.appendChild(className);
    classInput.appendChild(classDelete);
    classInput.appendChild(classP);

    classesContainer.appendChild(classInput);
}

document.addEventListener("DOMContentLoaded", () => {
    const classesContainer = document.querySelector("#classes-container");
    const addClassButton = document.querySelector("#add-class");

    addClassButton.addEventListener("click", addNewClass);
});