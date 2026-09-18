"use strict";

export async function getWorkIds() {
    const response = await fetch("../api/get-work-ids.php");
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.error || "Unable to load works. Try later.");
    }

    return data.work_ids;
}


export async function getWork(workId) {
    const response = await fetch(
        `../api/get-work.php?id=${workId}`
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.error || "Unable to load the work. Try later.");
    }

    return data.work;
}


export async function getImageIds(workId) {
    const response = await fetch(`../api/get-image-ids.php?id=${workId}`);
    const data = await response.json();

    if (!response.ok || !data.success) {
        throw new Error(data.error || "Unable to load images. Try later.");
    }

    return data.image_ids;
}


export async function getImage(imageId) {
    const response = await fetch(`../api/get-image.php?id=${imageId}`);

    if (!response.ok) {
        throw new Error("Unable to load the image. Try later.");
    }

    return await response.blob();
}