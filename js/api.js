"use strict";

export async function createWork(formData) {
    let response, data;
    try {
        response = await fetch("../api/create-work.php", {
            method: "POST",
            body: formData
        });
        data = await response.json();
    } catch (error) {
        console.error(error);
        throw new Error("Unable to create the work. Try again later.");
    }

    if (!response.ok) {
        throw new Error(data.error || "Unable to create the work. Try again later.");
    }

    return data.work_id;
}


export async function deleteWork(workId) {
    const formData = new FormData();
    formData.append("work_id", workId);

    let response, data;
    try {
        response = await fetch("../api/delete-work.php", {
            method: "POST",
            body: formData
        });
        if (!response.ok) {
            data = await response.json();
        }
    } catch (error) {
        console.error(error);
        throw new Error("Unable to delete the work. Try again later.");
    }

    if (data) {
        throw new Error(data.error || "Unable to delete the work. Try again later.");
    }
}


export async function exportWork(workId, format) {
    let response, data;
    try {
        response = await fetch(`../api/export-work.php?work_id=${workId}&format=${format}`);
        if (!response.ok) {
            data = await response.json();
        }
    } catch (error) {
        console.error(error);
        throw new Error("Unable to export the work. Try again later.");
    }

    if (data) {
        throw new Error(data.error || "Unable to export the work. Try again later.");
    }

    return await response.blob();
}


export async function getWorkIds() {
    let response, data;
    try {
        response = await fetch("../api/get-work-ids.php");
        data = await response.json();
    } catch (error) {
        console.error(error);
        throw new Error("Unable to load works. Try again later.");
    }

    if (!response.ok) {
        throw new Error(data.error || "Unable to load works. Try again later.");
    }

    return data.work_ids;
}


export async function getWork(workId) {
    let response, data;
    try {
        response = await fetch(`../api/get-work.php?work_id=${workId}`);
        data = await response.json();
    } catch (error) {
        console.error(error);
        throw new Error("Unable to load the work. Try again later.");
    }

    if (!response.ok) {
        throw new Error(data.error || "Unable to load the work. Try again later.");
    }

    return data.work;
}


export async function getImagesMetadata(workId) {
    let response, data;
    try {
        response = await fetch(`../api/get-images-metadata.php?work_id=${workId}`);
        data = await response.json();
    } catch (error) {
        console.error(error);
        throw new Error("Unable to load images. Try again later.");
    }

    if (!response.ok) {
        throw new Error(data.error || "Unable to load images. Try again later.");
    }

    return data.images_metadata;
}


export async function getImage(imageId) {
    let response, data;
    try {
        response = await fetch(`../api/get-image.php?image_id=${imageId}`);
        if (!response.ok) {
            data = await response.json();
        }
    } catch (error) {
        console.error(error);
        throw new Error("Unable to load the image. Try again later.");
    }

    if (data) {
        throw new Error(data.error || "Unable to load the image. Try again later.");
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
        console.error(error);
        throw error;
    } finally {
        if (url) {
            URL.revokeObjectURL(url);
        }
    }
}


export async function getAnnotation(imageId) {
    let response, data;
    try {
        response = await fetch(`../api/get-annotation.php?image_id=${imageId}`);
        data = await response.json();
    } catch (error) {
        console.error(error);
        throw new Error("Unable to load the annotation. Try again later.");
    }

    if (!response.ok) {
        throw new Error(data.error || "Unable to load the annotation. Try again later.");
    }

    return data.annotation;
}


export async function saveAnnotation(annotation) {
    const formData = new FormData();

    formData.append("image_id", annotation.imageId);
    formData.append("annotation", JSON.stringify(annotation));

    let response, data;
    try {
        response = await fetch("../api/save-annotation.php", {
            method: "POST",
            body: formData
        });
        if (!response.ok) {
            data = await response.json();
        }
    } catch (error) {
        console.error(error);
        throw new Error("Unable to save the annotation. Try again later.");
    }

    if (data) {
        throw new Error(data.error || "Unable to save the annotation. Try again later.");
    }
}


export async function updateLastWorkedOn(workId, imageId) {
    const formData = new FormData();

    formData.append("work_id", workId);
    formData.append("image_id", imageId);

    let response, data;
    try {
        response = await fetch("../api/update-last-worked-on.php", {
            method: "POST",
            body: formData
        });
        if (!response.ok) {
            data = await response.json();
        }
    } catch (error) {
        console.error(error);
        throw new Error("Unable to update work informations. Try again later.");
    }

    if (data) {
        throw new Error(data.error || "Unable to update work informations. Try again later.");
    }
}
