

function createAnnotationItem() {
    const annotationItem = document.createElement("div");
    annotationItem.classList.add("annotation-item");

    const details = document.createElement("div");
    details.classList.add("annotation-item-details");

    const actions = document.createElement("div");
    actions.classList.add("annotation-item-actions");

    annotationItem.appendChild(details);
    annotationItem.appendChild(actions);

    return {
        annotationItem,
        details,
        actions
    };
}

function createButton(iconName, alt, action) {
    const button = document.createElement("button");
    const image = document.createElement("img");
    image.alt = alt;
    const iconPath = "../../images/" + iconName;
    image.src = iconPath;
    button.addEventListener("click", action);
    button.appendChild(image);
    return button;
}

function createClassSelect(classes, action) {
    const select = document.createElement("select");
    for (const classObject of classes) {
        const option = document.createElement("option");
        option.value = classObject.id;
        option.textContent = classObject.name;
        select.appendChild(option);
    }
    select.addEventListener("change", action);
    return select;
}

function createBoundingBoxItem(boundingBox, classes) {
    const { annotationItem, details, actions } = createAnnotationItem();

    const span = document.createElement("span");
    span.textContent = "Bounding Box";

    const classSelect = createClassSelect(
        classes,
        (e) => {
            const classId = Number(e.target.value);
            boundingBox.classObj = classes.find(
                classObj => classObj.id === classId
            );
        }
    );
    
    details.appendChild(span);
    details.appendChild(classSelect);

    actions.appendChild(
        createButton(
            "visibility.svg",
            "Visibility",
            () => toggleVisibility(boundingBox)
        )
    );
    actions.appendChild(
        createButton(
            "delete.svg",
            "Delete",
            () => deleteBoundingBox(boundingBox)
        )
    );
    actions.appendChild(
        createButton(
            "edit.svg",
            "Edit",
            () => editBoundingBox(boundingBox)
        )
    );

    annotationItem.appendChild(details);
    annotationItem.appendChild(actions);

    return annotationItem;
}



function createKeypointDetectionItem(keypointDetection, classes) {
    const { annotationItem, details, actions } = createAnnotationItem();

    const span = document.createElement("span");
    span.textContent = "Keypoint Detection";

    const classSelect = createClassSelect(
        classes,
        (e) => {
            const classId = Number(e.target.value);
            keypointDetection.changeClass(
                classes.find(classObj => classObj.id === classId)
            ); 
        }
    );

    details.appendChild(span);
    details.appendChild(classSelect);

    actions.appendChild(
        createButton(
            "visibility.svg",
            "Visibility",
            () => toggleVisibility(keypointDetection)
        )
    );
    actions.appendChild(
        createButton(
            "delete.svg",
            "Delete",
            () => deleteKeypointDetection(keypointDetection)
        )
    );

    annotationItem.appendChild(details);
    annotationItem.appendChild(actions);

    return annotationItem;
}


function createConstructionPointItem(constructionPoint) {
    const { annotationItem, details, actions } = createAnnotationItem();

    const span = document.createElement("span");
    span.textContent = "Construction Point";

    details.appendChild(span);

    actions.appendChild(
        createButton(
            "visibility.svg",
            "Visibility",
            () => toggleVisibility(constructionPoint)
        )
    );
    actions.appendChild(
        createButton(
            "delete.svg",
            "Delete",
            () => deleteConstructionPoint(constructionPoint)
        )
    );
    actions.appendChild(
        createButton(
            "editPoint.svg",
            "Edit",
            () => editConstructionPoint(constructionPoint)
        )
    );

    annotationItem.appendChild(details);
    annotationItem.appendChild(actions);

    return annotationItem;
}

function createLineItem(line) {
    const { annotationItem, details, actions } = createAnnotationItem();

    const span = document.createElement("span");
    span.textContent = "Line";

    details.appendChild(span);

    actions.appendChild(
        createButton(
            "visibility.svg",
            "Visibility",
            () => toggleVisibility(line)
        )
    );
    actions.appendChild(
        createButton(
            "delete.svg",
            "Delete",
            () => deleteLine(line)
        )
    );
    actions.appendChild(
        createButton(
            "editLine.svg",
            "Edit",
            () => editLine(line)
        )
    );

    annotationItem.appendChild(details);
    annotationItem.appendChild(actions);

    return annotationItem;
}

export function createAnnotationList(annotationList, annotation, classes) {

    for (let i = 0; i < annotation.boundingBoxes.length; i++) {
        const item = createBoundingBoxItem(annotation.boundingBoxes[i], classes);
        annotationList.appendChild(item);
    }

    for (let i = 0; i < annotation.keypointDetections.length; i++) {
        const item = createKeypointDetectionItem(annotation.keypointDetections[i], classes);
        annotationList.appendChild(item);
    }

    for (let i = 0; i < annotation.constructionPoints.length; i++) {
        const item = createConstructionPointItem(annotation.constructionPoints[i]);
        annotationList.appendChild(item);
    }
    

    for (let i = 0; i < annotation.lines.length; i++) {
        const item = createLineItem(annotation.lines[i]);
        annotationList.appendChild(item);
    }
}
