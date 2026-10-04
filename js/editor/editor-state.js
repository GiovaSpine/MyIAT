"use strict";

import { getWork, getImagesMetadata, saveAnnotation, updateLastWorkedOn } from "../api.js";
import { SESSION_FLUSH_THRESHOLD, SESSION_TARGET_SIZE } from "../config.js";
import { Annotation, LoadState } from "./annotations.js";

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

    // Bound event handler references.
    // Stored so the same function reference can be used with
    // addEventListener() and removeEventListener().
    boundAutoSessionSave: null,

    // Callback called when the annotation and its image have finished loading.
    onLoadComplete: null,
    
    // Map in the form (workId => annotation), that rapresents the annotations that are loading,
    // used to avoid sending more request for a same resource that is already being served.
    annotationsLoading: new Map(),

    // Amount ot annotations that are in the session storage,
    // used to prevent from having to many annotations in the session
    sessionAnnotationCount: 0,

    // Callback called when sessionSave fails because sessionStorage
    // has reached its storage limit.
    onSessionOverflow: null,

    init() {
        if (this.windowSize % 2 === 0) this.windowSize += 1;
        this.half = Math.floor(this.windowSize / 2);

        this.boundAutoSessionSave = () => {
            // Saves the editorState and annotations from the annotationWindow in the session 
            sessionStorage.setItem("editorState", JSON.stringify(this));
            for (const annotation of this.annotationWindow) {
                if (annotation.state === LoadState.LOADED) {
                    this.sessionSave(annotation);
                }
            }
        };

        this.setSessionAutosaveEnabled(true);
    },

    setSessionAutosaveEnabled(enabled) {
        if (enabled) {
            window.addEventListener("pagehide", this.boundAutoSessionSave);
        } else {
            window.removeEventListener("pagehide", this.boundAutoSessionSave);
        }
    },

    toJSON() {
        return {
            work: this.work,
            currentImageIndex: this.currentImageIndex,
            imagesMetadata: this.imagesMetadata,
            windowSize: this.windowSize,
            half: this.half
        }
    },

    async fromJSON(obj) {
        this.work = obj.work;
        this.currentImageIndex = obj.currentImageIndex;
        this.imagesMetadata = obj.imagesMetadata;
        this.windowSize = obj.windowSize;
        this.half = obj.half;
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
        /**
         * Modulo operation that handles correctly negative numbers.
         * For instance:
         *      -1 % 8 = -1
         *      mod(-1, 8) = 7 
         */
        return ((n % m) + m) % m;
    },

    getWindowIndices(imageIndex) {
        /**
         * Returns the image indices of the window centered on imageIndex
         * The indices wrap around, so the window after the last image
         * continues from the first one (and vice versa).
         */
        const indices = [];
        for (let offset = -this.half; offset <= this.half; offset++) {
            indices.push(this.mod(imageIndex + offset, this.work.number_of_images));
        } 
        return indices;
    },

    async jumpToImage(imageIndex) {
        /**
         * Moves the annotation window to the new imageIndex position
         * (wrapped around if outside [0, number_of_images - 1]):
         *  - the loaded annotations leaving the window are saved in the session storage
         *  - the annotations in both the old and the new window are kept
         *  - for the new indices, the annotation is taken from annotationsLoading if already
         *    loading, otherwise a new one is created and its data and image start loading
         * The loading is not awaited: onLoadComplete is called when both the annotation and
         * its image have finished loading (with success or error).
         */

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
            if (
                !newWindowsIndicesSet.has(annotation.imageIndex) &&
                annotation.state === LoadState.LOADED
            ) {
                this.sessionSave(annotation);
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
            //console.log("len:", this.annotationsLoading.size);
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

    async sessionSave(annotation) {
        /**
         * Saves the annotation in the session storage, updating sessionAnnotationCount if it
         * was not already stored.
         * Since the size of the session storage is limited and differs between browsers
         * (usually around 5 MB), if it is full handleSessionOverflow is called to free some
         * space, and then the save is tried again.
         */
        const key = annotation.storageKey();
        const isNew = sessionStorage.getItem(key) === null;

        try {
            sessionStorage.setItem(key, JSON.stringify(annotation.toSessionJSON()));
        } catch (e) {
            if (e.name === 'QuotaExceededError') {
                // No space left in the session
                await this.handleSessionOverflow();
                sessionStorage.setItem(key, JSON.stringify(annotation.toSessionJSON()));
            }
        }
        if (isNew) this.sessionAnnotationCount += 1;
    },

    sessionRemove(annotation) {
        const key = annotation.storageKey();
        const exists = sessionStorage.getItem(key) !== null;
        sessionStorage.removeItem(key);
        if (exists) this.sessionAnnotationCount -= 1;
    },

    getSessionAnnotations() {
        const sessionSaved = [];
        const sessionUnsaved = [];
        for (let i = 0; i < sessionStorage.length; i++) {
            const key = sessionStorage.key(i);
            if (!key.startsWith("annotation-")) {
                continue;
            }
            const storedAnnotation = JSON.parse(
                sessionStorage.getItem(key)
            );
            const annotation = new Annotation(
                storedAnnotation.imageId,
                storedAnnotation.imageIndex
            );
            annotation.fromJSON(storedAnnotation);
            if (annotation.hasUnsavedChanges) {
                sessionUnsaved.push(annotation);
            } else {
                sessionSaved.push(annotation);
            }
        }
        return [sessionSaved, sessionUnsaved];
    },

    getAllUnsavedAnnotations() {
        const unsavedAnnotations = []
        const [_, sessionUnsaved] = this.getSessionAnnotations();
        for (const annotation of this.annotationWindow) {
            if (annotation.hasUnsavedChanges) {
                unsavedAnnotations.push(annotation);
            }
        }
        unsavedAnnotations.push(...sessionUnsaved);
        return unsavedAnnotations;
    },

    sortAnnotations(annotations) {
        /**
         * Returns a copy of the annotations sorted based on how far they are from the current
         * annotation. The further away, the earlier in the array: the first annotations are
         * the best ones to remove from the session storage, as they are the least likely to
         * be needed soon.
         */
        const sorted = [...annotations].sort((a, b) => {
            const distA = Math.abs(a.imageIndex - this.currentImageIndex);
            const distB = Math.abs(b.imageIndex - this.currentImageIndex);
            return distB - distA;
        });
        return sorted
    },

    async handleSessionOverflow() {
        /**
         * Frees space in the session storage when it is full, removing about half of the
         * stored annotations, starting from the furthest from the current one:
         *  - if there are enough saved annotations, they are removed silently
         *  - otherwise an autosave is needed: all the unsaved annotations (in the window and
         *    in the session storage) are saved on the server, then the furthest ones are
         *    removed from the session storage and the others are kept as saved
         * The user is notified of the autosave through onSessionOverflow.
         */
        const numberToRemove = Math.round(this.sessionAnnotationCount / 2);

        const [sessionSaved, sessionUnsaved] = this.getSessionAnnotations();

        if (sessionSaved.length >= numberToRemove) {
            // We can remove the annotations silently
            const sortedAnnotations = this.sortAnnotations(sessionSaved);
            for (const annotation of sortedAnnotations.slice(0, numberToRemove)) {
                this.sessionRemove(annotation);
            }
        } else {
            // We need an autosave
            const sortedAnnotations = this.sortAnnotations(sessionUnsaved);
            let removed = 0;

            this.onSessionOverflow?.("Autosaving...");
            try {
                for (const annotation of this.annotationWindow) {
                    if (!annotation.hasUnsavedChanges) continue;
                    await saveAnnotation(annotation);
                    annotation.hasUnsavedChanges = false;
                }
                for (const annotation of sortedAnnotations) {
                    await saveAnnotation(annotation);
                    if (removed < numberToRemove) {
                        this.sessionRemove(annotation);
                        removed++;
                    } else {
                        annotation.hasUnsavedChanges = false;
                        this.sessionSave(annotation);
                    }
                }
                this.onSessionOverflow?.("Autosaved");
            } catch (error) {
                console.error(error);
                this.onSessionOverflow?.("Autosave failed");
                return;
            }
        }
    },

    async onSaveClick() {
        /**
         * Saves on the server all the unsaved annotations, both in the window and in the
         * session storage, and updates the last image worked on.
         * If the session storage contains at least SESSION_FLUSH_THRESHOLD annotations,
         * the furthest ones are removed, down to SESSION_TARGET_SIZE.
         * Returns the message to show to the user ("Saved" or "Save failed").
         */
        const [sessionSaved, sessionUnsaved] = this.getSessionAnnotations();
        try {
            for (const annotation of this.annotationWindow) {
                if (!annotation.hasUnsavedChanges) continue;
                await saveAnnotation(annotation);
                annotation.hasUnsavedChanges = false;
            }
            for (const annotation of sessionUnsaved) {
                await saveAnnotation(annotation);
                annotation.hasUnsavedChanges = false;
                this.sessionSave(annotation);
            }

            await updateLastWorkedOn(
                this.work.id,
                this.getCurrentAnnotation().imageId
            );

            if (this.sessionAnnotationCount >= SESSION_FLUSH_THRESHOLD) {
                // Remove some old annotations to make room for others
                const numberToRemove = this.sessionAnnotationCount - SESSION_TARGET_SIZE;
                const sortedAnnotations = this.sortAnnotations([...sessionSaved, ...sessionUnsaved]);
                for (const annotation of sortedAnnotations.slice(0, numberToRemove)) {
                    this.sessionRemove(annotation);
                }
            }

            return "Saved";
        } catch (error) {
            console.error(error);
            return "Save failed";
        }
    },

}
