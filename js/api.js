"use strict";

export async function createWork(formData) {
    const response = await fetch("../api/create-work.php", {
        method: "POST",
        body: formData
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Unable to create work. Try again later.");
    }

    return data.work_id
}


export async function deleteWork(workId) {
    const formData = new FormData();
    formData.append("work_id", workId);

    const response = await fetch("../api/delete-work.php", {
        method: "POST",
        body: formData
    });

    if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Unable to delete the work.");
    }
}


export async function exportWork(workId, format) {
    const response = await fetch(`../api/export-work.php?work_id=${workId}&format=${format}`);

    if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Unable to export the work. Try again later.");
    }

    return await response.blob();
}


export async function getWorkIds() {
    const response = await fetch("../api/get-work-ids.php");
    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Unable to load works. Try again later.");
    }
    
    return data.work_ids;
}


export async function getWork(workId) {
    const response = await fetch(`../api/get-work.php?work_id=${workId}`);
    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Unable to load the work. Try again later.");
    }

    return data.work;
}


export async function getImagesMetadata(workId) {
    const response = await fetch(`../api/get-images-metadata.php?work_id=${workId}`);
    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Unable to load images. Try again later.");
    }

    return data.images_metadata;
}


export async function getImage(imageId) {
    const response = await fetch(`../api/get-image.php?image_id=${imageId}`);

    if (!response.ok) {
        throw new Error("Unable to load the image. Try again later.");
    }

    return await response.blob();
}

export async function loadImage(image, imageId) {
    let url;
    try {
        const blob = await getImage(imageId);

        url = URL.createObjectURL(blob);
        image.src = url;

        await image.decode();

    } catch (error) {
        throw error;
    } finally {
        if (url) {
            URL.revokeObjectURL(url);
        }
    }
}


export async function getAnnotation(imageId) {
    const response = await fetch(`../api/get-annotation.php?image_id=${imageId}`);

    if (!response.ok) {
        throw new Error("Unable to load the annotation. Try again later.");
    }

    const data = await response.json();
    return data.annotation;
}


export async function saveAnnotation(annotation) {
    const formData = new FormData();

    formData.append("image_id", annotation.imageId);
    formData.append("annotation", JSON.stringify(annotation));

    const response = await fetch("../api/save-annotation.php", {
        method: "POST",
        body: formData
    });

    if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Unable to delete the work.");
    }
}

export async function updateLastWorkedOn(workId, imageId) {
    const formData = new FormData();

    formData.append("work_id", workId);
    formData.append("image_id", imageId);

    const response = await fetch("../api/update-last-worked-on.php", {
        method: "POST",
        body: formData
    });

    if (!response.ok) {
        throw new Error(data.error || "Unable to update work informations. Try again later.");
    }
}