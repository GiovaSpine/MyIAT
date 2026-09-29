"use strict";

import { getWork, getImagesMetadata } from "../api.js";
import { Annotation } from "./annotations.js";

export let editorState = {
    /*
    Informations about the work being currently edited:
    - classes: list of {class id, class name, class color}
    - creation_date
    - id: work id
    - last_worked_on_image_id: image id of the last worked image
    - last_worked_on_image_index: relative position/index of the image within the uploaded set
                                  (between 0 and work.number_of_images - 1)
    - name: work name
    - number_of_images
    */
    work: null,
    
    // Current image index as relative position/index of the image within the uploaded set
    // (between 0 and work.number_of_images - 1)
    currentImageIndex: null,

    // Array of images metadata:
    // - id
    // - filename
    imagesMetadata: [],

    // Sliding window of windowSize annotations around the currentImageIndex
    windowSize: 5,
    half: 0,
    annotationWindow: [],

    // Callback called when the annotation and its image have finished loading.
    onLoadComplete: null,
    
    // ...
    annotationsLoading: new Map(),

    init() {
        if (this.windowSize % 2 === 0) this.windowSize += 1;
        this.half = Math.floor(this.windowSize / 2);

        window.addEventListener("pagehide", () => {
            /*
            Saves the editorState and annotations from the annotationWindow in the session 
            */
            sessionStorage.setItem("editorState", JSON.stringify(this));
            for (const annotation of this.annotationWindow) {
                annotation.sessionSave();
            }
        });
    },

    toJSON() {
        return {
            work: this.work,
            currentImageIndex: this.currentImageIndex,
            imagesMetadata: this.imagesMetadata
        }
    },

    async fromJSON(obj) {
        this.work = obj.work;
        this.currentImageIndex = obj.currentImageIndex;
        this.imagesMetadata = obj.imagesMetadata;
    },
    
    async fromServer(workId) {
        this.work = await getWork(workId);
        if (this.work.number_of_images < this.windowSize) {
            this.windowSize = 1;
        }
        this.currentImageIndex = parseInt(this.work.last_worked_on_image_index);
        this.imagesMetadata = await getImagesMetadata(workId);
    },

    mod(n, m) {
        // Modulo operation that handles correctly negative numbers.
        // for instance:
        //     -1 % 8 = -1
        //     mod(-1, 8) = 7
        return ((n % m) + m) % m;
    },

    getWindowIndices(imageIndex) {      
        const indices = [];

        for (let offset = -this.half; offset <= this.half; offset++) {
            indices.push(this.mod(imageIndex + offset, this.work.number_of_images));
        } 

        return indices;
    },

    async jumpToImage(imageIndex) {
        // The index can be outside from [0, number_of_images]
        imageIndex = this.mod(imageIndex, this.work.number_of_images);

        // Old window
        const oldAnnotationsByImageId  = new Map(
            this.annotationWindow.map(annotation => [annotation.imageId, annotation])
        );

        // New window
        const newWindowIndices = this.getWindowIndices(imageIndex);
        const newWindowEntries = newWindowIndices.map(i => ({
            index: i,
            id: this.imagesMetadata[i].id,
        }));
        const newWindowsIndicesSet = new Set(newWindowIndices);

        // Old annotations outside the new window need to be saved in the session
        for (const annotation of this.annotationWindow) {
            if (!newWindowsIndicesSet.has(annotation.imageIndex)) {
                annotation.sessionSave();
            }
        }

        // Build the new window
        const newAnnotationWindow = [];
        for (const { index, id } of newWindowEntries) {
            if (oldAnnotationsByImageId.has(id)) {
                // There is an overlap between the two windows:
                // the old annotation is kept in the new window
                newAnnotationWindow.push(oldAnnotationsByImageId.get(id));
                continue;
            }
            console.log("len:", this.annotationsLoading.size);
            // A new annotation from the session, server or from scratch has to be created
            if (this.annotationsLoading.has(id)) {
                const annotation = this.annotationsLoading.get(id);
                newAnnotationWindow.push(annotation);
            } else {
                const annotation = new Annotation(id, index);
                newAnnotationWindow.push(annotation);

                this.annotationsLoading.set(id, annotation);

                Promise.all([
                    annotation.loadAnnotation(),
                    annotation.canvasImage.loadImage(),
                ]).finally(() => {
                    this.onLoadComplete(annotation);
                    this.annotationsLoading.delete(id);
                });
            }
        }
        this.annotationWindow = newAnnotationWindow;

        this.currentImageIndex = imageIndex;
    },

    async nextImage() {
        await this.jumpToImage(this.currentImageIndex + 1);
    },

    async prevImage() {
        await this.jumpToImage(this.currentImageIndex - 1);
    },

    getCurrentAnnotation() {
        return this.annotationWindow[this.half];
    },

    getCurrentImageName() {
        return this.imagesMetadata[this.currentImageIndex].filename;
    },

    getAllAnnotations() {
        const annotations = [];
        for (const annotation of this.annotationWindow) {
            annotations.push(annotation);
        }
        for (let i = 0; i < sessionStorage.length; i++) {
            const key = sessionStorage.key(i);
            if (!key.startsWith("annotation-")) {
                continue;
            }
            const storedAnnotation = JSON.parse(sessionStorage.getItem(key));
            const annotation = new Annotation(storedAnnotation.imageId, storedAnnotation.imageIndex);
            annotation.fromJSON(storedAnnotation);
            annotations.push(annotation);
        }
        return annotations;
    }

}
