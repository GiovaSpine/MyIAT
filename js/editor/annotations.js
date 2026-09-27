"use strict";

import { COLORS, ANNOTATION_LIMITS } from "../config.js";
import { loadImage, getAnnotation } from "../api.js";

/*
function rgbToRgba(rgb, alpha = 0.3) {
    const matches = rgb.match(/\d+/g);
    if (!matches) return rgb;
    
    const [r, g, b] = matches.map(Number);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
*/

function normalize(value, imageScale, dpr) {
    return value * dpr / imageScale;
}

export function hexToRgba(hex, alpha = 0.3) {
    /*
    Converts a hex color to an rgba one, with a given alpha value
    */
    const value = hex.replace("#", "");

    const r = parseInt(value.slice(0, 2), 16);
    const g = parseInt(value.slice(2, 4), 16);
    const b = parseInt(value.slice(4, 6), 16);

    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const LINE_THICKNESS = 3;
const BOUNDING_BOX_THICKNESS = 3;
const POINT_RADIUS = 3.5
const BORDER_POINT_THICKNESS = 0.6;

const INTERACTION_DISTANCE = 50;
const CLASS_NAME_FONT_SIZE = 18;
const CLASS_NAME_PADDING = 3;
const CLASS_NAME_BORDER_WIDTH = 3;

export class Line {
    constructor(x1, y1, x2, y2, color) {
        this.x1 = x1;
        this.y1 = y1;
        this.x2 = x2;
        this.y2 = y2;
        this.color = color;
        this.highlight = false;
        this.hide = false;
    }

    draw(ctx, imageScale, dpr) {
        if (this.hide) return;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(this.x1, this.y1);
        ctx.lineTo(this.x2, this.y2);
        ctx.lineWidth = normalize(LINE_THICKNESS, imageScale, dpr);
        ctx.strokeStyle = this.highlight ? COLORS.highlight : this.color;
        ctx.stroke();
        ctx.restore();
    }

    toJSON() {
        return {
            x1: this.x1,
            y1: this.y1,
            x2: this.x2,
            y2: this.y2,
            color: this.color,
            hide: this.hide,
        };
    }

    static fromJSON(obj) {
        const line = new Line(obj.x1, obj.y1, obj.x2, obj.y2, obj.color);
        line.hide = obj.hide;
        return line;
    }

    isClose(x, y, imageScale, dpr) {
        const scaledInteractionDistance  = normalize(INTERACTION_DISTANCE, imageScale, dpr);

        const candidates = [
            [this.x1, this.y1],
            [this.x2, this.y2]
        ];
        
        const deltaX = this.x2 - this.x1;
        const deltaY = this.y2 - this.y1;

        const lengthSquared = deltaX * deltaX + deltaY * deltaY;
        if (lengthSquared !== 0) {
            const t = ((x - this.x1) * deltaX + (y - this.y1) * deltaY) / lengthSquared;
            if (t >= 0 && t <= 1) {
                candidates.push([this.x1 + t * deltaX, this.y1 + t * deltaY]);
            }
        }
        let closestPoint = null;
        let closestDistance = Infinity;
        for (const point of candidates) {
            const distance = Math.hypot(x - point[0], y - point[1]);
            if (distance < closestDistance) {
                closestDistance = distance;
                closestPoint = point;
            }
        }
        if (closestDistance <= scaledInteractionDistance ) {
            return [closestDistance, closestPoint];
        }
        return null;
    }
    
}


export class BoundingBox {
    constructor(x1, y1, x2, y2, classObj) {
        this.x1 = x1;
        this.y1 = y1;
        this.x2 = x2;
        this.y2 = y2 ;
        this.classObj = classObj;
        this.highlight = false;
        this.hide = false;
        this.showName = false;
    }

    draw(ctx, imageScale, dpr) {
        if (this.hide) return;
        ctx.save();
        ctx.translate(this.x1, this.y1);

        ctx.beginPath();
        ctx.rect(
            0,
            0,
            this.x2 - this.x1,
            this.y2 - this.y1
        );

        ctx.strokeStyle = this.classObj.color;
        ctx.lineWidth = normalize(BOUNDING_BOX_THICKNESS, imageScale, dpr);

        ctx.stroke();
        if (this.highlight) {
            ctx.fillStyle = hexToRgba(this.classObj.color);
            ctx.fill();
        }

        if (this.showName) {
            const fontSize = normalize(CLASS_NAME_FONT_SIZE, imageScale, dpr);
            const radius = normalize(BOUNDING_BOX_THICKNESS, imageScale, dpr);
            const padding = normalize(CLASS_NAME_PADDING, imageScale, dpr);
            const x = -radius;
            const y = -radius - padding;

            ctx.font = `${fontSize}px sans-serif`;
            ctx.textBaseline = "bottom";
            ctx.strokeStyle = COLORS.textBorderColor;
            ctx.lineWidth = normalize(CLASS_NAME_BORDER_WIDTH, imageScale, dpr);
            ctx.strokeText(this.classObj.name, x, y);
            ctx.fillStyle = this.classObj.color;
            ctx.fillText(this.classObj.name, x, y);
        }

        ctx.restore();
    }

    toJSON() {
        return {
            x1: this.x1, y1: this.y1,
            x2: this.x2, y2: this.y2,
            classObj: this.classObj,
            hide: this.hide,
        };
    }

    static fromJSON(obj) {
        const box = new BoundingBox(obj.x1, obj.y1, obj.x2, obj.y2, obj.classObj);
        box.hide = obj.hide;
        return box;
    }

    isClose(x, y, imageScale, dpr) {
        const lines = [
            new Line(this.x1, this.y1, this.x2, this.y1),
            new Line(this.x2, this.y1, this.x2, this.y2),
            new Line(this.x2, this.y2, this.x1, this.y2),
            new Line(this.x1, this.y2, this.x1, this.y1)
        ]

        let closestPoint = null;
        let closestDistance = Infinity;

        for (const line of lines) {
            const result = line.isClose(x, y, imageScale, dpr);

            if (result !== null && result[0] < closestDistance) {
                closestDistance = result[0];
                closestPoint = result[1];
            }
        }

        if (closestPoint !== null) {
            return [closestDistance, closestPoint];
        }

        return null;
    }
}


export class Point {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.highlight = false;
        this.hide = false;
    }

    draw(ctx, imageScale, dpr) {
        if (this.hide) return;
        ctx.save();
        ctx.translate(this.x, this.y)
        ctx.scale(2, 2)

        // circle
        ctx.fillStyle = this.highlight ? COLORS.highlight : this.color;
        ctx.beginPath();
        ctx.arc(0, 0, normalize(POINT_RADIUS, imageScale, dpr), 0, 2*Math.PI);
        ctx.fill();

        // border
        ctx.strokeStyle = "black";
        ctx.lineWidth = normalize(BORDER_POINT_THICKNESS, imageScale, dpr);
        ctx.stroke();

        ctx.restore();
    }

    toJSON() {
        return {
            x: this.x,
            y: this.y,
            color: this.color,
            hide: this.hide,
        };
    }

    static fromJSON(obj) {
        const point = new Point(obj.x, obj.y, obj.color);
        point.hide = obj.hide;
        return point;
    }

    isClose(x, y, imageScale, dpr) {
        const scaledInteractionDistance = normalize(INTERACTION_DISTANCE, imageScale, dpr);
        const distance = Math.hypot(
            x - this.x,
            y - this.y
        );
        if (distance <= scaledInteractionDistance) {
            return [distance, [this.x, this.y]];
        }
        return null;
    }

}

export const Visibility = Object.freeze({
    VISIBLE: 2,
    OCCLUDED: 1,
    ABSENT: 0,
});

export class Keypoint extends Point{
    constructor(x, y, v, id, classObj) {
        super(x, y, classObj.color);
        this.v = v;
        this.id = id;
        this.classObj = classObj;
        this.showName = false;
    }

    toJSON() {
        return {
            ...super.toJSON(),
            v: this.v,
            id: this.id,
            classObj: this.classObj
        };
    }

    static fromJSON(obj) {
        const keypoint = new Keypoint(obj.x, obj.y, obj.v, obj.id, obj.classObj);
        keypoint.hide = obj.hide;
        return keypoint;
    }

    changeClass(classObj) {
        this.classObj = classObj;
        this.color = classObj.color;
    }

    draw(ctx, imageScale, dpr) {
        super.draw(ctx, imageScale, dpr);
       
        if (this.showName) {
            ctx.save();
            const fontSize = normalize(CLASS_NAME_FONT_SIZE, imageScale, dpr);
            const radius = normalize(POINT_RADIUS, imageScale, dpr);
            const padding = normalize(CLASS_NAME_PADDING, imageScale, dpr);
            const x = this.x - radius - padding;
            const y = this.y - radius - padding;

            ctx.font = `${fontSize}px sans-serif`;
            ctx.textBaseline = "bottom";
            ctx.strokeStyle = COLORS.textBorderColor;
            ctx.lineWidth = normalize(CLASS_NAME_BORDER_WIDTH, imageScale, dpr);
            const text = `${this.classObj.name} id:${this.id}`;
            ctx.strokeText(text, x, y);
            ctx.fillStyle = this.classObj.color;
            ctx.fillText(text, x, y);
            ctx.restore();
        }
    }
}


export class KeypointDetection {
    constructor(classObj) {
        this.classObj = classObj;
        this.keypoints = [];
        this.boundingBox = null;
    }

    isKeypointsFull() {
        return this.keypoints.length >= ANNOTATION_LIMITS.keypoints;
    }

    changeClass(classObj) {
        this.classObj = classObj;
        for (const keypoint of this.keypoints) {
            keypoint.changeClass(classObj);
        }
        if (this.boundingBox !== null) {
            this.boundingBox.classObj = classObj;
        }
    }

    addKeypoint(x, y) {
        if (this.isKeypointsFull()) return;
        const id = this.keypoints.length;
        const keypoint = new Keypoint(x, y, Visibility.VISIBLE, id, this.classObj);
        this.keypoints.push(keypoint);
    }

    draw(ctx, imageScale, dpr) {
        if (this.boundingBox !== null) {
            this.boundingBox.draw(ctx, imageScale, dpr);
        }
        for (let keypoint of this.keypoints) {
            keypoint.draw(ctx, imageScale, dpr);
        }
    }

    toJSON() {
        return {
            classObj: this.classObj,
            keypoints: this.keypoints,
            boundingBox: this.boundingBox,
        };
    }

    static fromJSON(obj) {
        const keypointDetection = new KeypointDetection(obj.classObj);
        keypointDetection.keypoints = obj.keypoints.map(Keypoint.fromJSON);
        if (obj.boundingBox !== null) {
            keypointDetection.boundingBox = BoundingBox.fromJSON(obj.boundingBox);
        } else {
            keypointDetection.boundingBox = null;
        }
        return keypointDetection;
    }
}


export const LoadState = Object.freeze({
    LOADING: "loading",
    LOADED: "loaded",
    ERROR: "error",
});


class CanvasImage {
    constructor(imageId) {
        this.imageId = imageId;
        this.image = new Image();
        this.state = LoadState.LOADING;
        this.x = 0;  // Position of the top-left corner of the image on the canvas 
        this.y = 0;  
        this.scale = 1.0;
    }

    async loadImage() {
        try {
            await loadImage(this.image, this.imageId);
            this.state = LoadState.LOADED;
        } catch (error) {
            this.state = LoadState.ERROR;
            throw error;
        }
    }

    resetPositionAndScale(canvasWidth, canvasHeight) {
        if (this.state != LoadState.LOADED) return;
        this.scale = Math.min(
            1.0,
            canvasWidth / this.image.width,
            canvasHeight / this.image.height
        );
        this.x = (canvasWidth - this.image.width * this.scale) / 2;
        this.y = (canvasHeight - this.image.height * this.scale) / 2;
    }

    realign(oldWidth, oldHeight, newWidth, newHeight) {
        if (this.state !== LoadState.LOADED) return;

        const drawnWidth = this.image.width * this.scale;
        const drawnHeight = this.image.height * this.scale;

        const centerXFraction = (this.x + drawnWidth / 2) / oldWidth;
        const centerYFraction = (this.y + drawnHeight / 2) / oldHeight;

        this.x = centerXFraction * newWidth - drawnWidth / 2;
        this.y = centerYFraction * newHeight - drawnHeight / 2;
    }

    draw(ctx) {
        if (this.state != LoadState.LOADED) return;
        ctx.drawImage(this.image, 0, 0, this.image.width, this.image.height);
    }

    toJSON() {
        return {
            imageId: this.imageId,
            x: this.x,
            y: this.y,
            scale: this.scale
        }
    }

    static fromJSON(obj) {
        const canvasImage = new CanvasImage(obj.imageId);
        canvasImage.x = obj.x;
        canvasImage.y = obj.y;
        canvasImage.scale = obj.scale;
        return canvasImage;
    }
}

export class Annotation {
    constructor(imageId, imageIndex) {
        this.imageId = imageId;
        this.imageIndex = imageIndex;
        this.state = LoadState.LOADING;

        this.canvasImage = new CanvasImage(imageId)

        this.boundingBoxes = [];
        this.keypointDetections = [];
        this.constructionPoints = [];
        this.lines = [];

        // Indicates the last dimension of the canvas where the image was drawn
        this.canvasDim = null;
    }

    isBoundingBoxesFull() {
        return this.boundingBoxes.length >= ANNOTATION_LIMITS.boundingBoxes;
    }
    isKeypointDetectionsFull() {
        return this.keypointDetections.length >= ANNOTATION_LIMITS.keypointDetections;
    }
    isConstructionPointsFull() {
        return this.constructionPoints.length >= ANNOTATION_LIMITS.constructionPoints;
    }
    isLinesFull() {
        return this.lines.length >= ANNOTATION_LIMITS.lines;
    }

    addBoundingBox(boundingBox) {
        if (this.isBoundingBoxesFull()) return;
        this.boundingBoxes.push(boundingBox);
    }
    addKeypointDetection(keypointDetection) {
        if (this.isKeypointDetectionsFull()) return;
        this.keypointDetections.push(keypointDetection);
    }
    addConstructionPoint(constructionPoint) {
        if (this.isConstructionPointsFull()) return;
        this.constructionPoints.push(constructionPoint);
    }
    addLine(line) {
        if (this.isLinesFull()) return;
        this.lines.push(line);
    }

    draw(uctx, lctx, imageScale, dpr) {
        if (this.state !== LoadState.LOADED) return;
        
        this.canvasImage.draw(lctx);

        for (let boundingBox of this.boundingBoxes) {
            boundingBox.draw(uctx, imageScale, dpr);
        }
        for (let keypointDetection of this.keypointDetections) {
            keypointDetection.draw(uctx, imageScale, dpr);
        }
        for (let line of this.lines) {
            line.draw(lctx, imageScale, dpr);
        }
        for (let constructionPoint of this.constructionPoints) {
            constructionPoint.draw(lctx, imageScale, dpr);
        }
    }

    toJSON() {
        return {
            imageId: this.imageId,
            imageIndex: this.imageIndex,
            image: this.canvasImage,
            boundingBoxes: this.boundingBoxes,
            keypointDetections: this.keypointDetections,
            constructionPoints: this.constructionPoints,
            lines: this.lines,
            canvasDim: this.canvasDim
        }
    }

    static storageKey(imageId, imageIndex) {
        return `annotation:${imageId}-${imageIndex}`
    }

    sessionSave() {
        if (this.state !== LoadState.LOADED) return;
        const key = Annotation.storageKey(this.imageId, this.imageIndex);
        sessionStorage.setItem(key, JSON.stringify(this));
    }

    async serverSave() {
        // ...
    }

    fromJSON(obj) {
        this.canvasImage = CanvasImage.fromJSON(obj.image);
        this.boundingBoxes = obj.boundingBoxes.map(BoundingBox.fromJSON);
        this.keypointDetections = obj.keypointDetections.map(KeypointDetection.fromJSON);
        this.constructionPoints = obj.constructionPoints.map(Point.fromJSON);
        this.lines = obj.lines.map(Line.fromJSON);
        this.canvasDim = obj.canvasDim;
    }

    async loadAnnotation() {
        const key = Annotation.storageKey(this.imageId, this.imageIndex);
        const storedAnnotation = sessionStorage.getItem(key);

        if (storedAnnotation !== null) {
            console.log("è nella sessione");
            this.fromJSON(JSON.parse(storedAnnotation));
            sessionStorage.removeItem(key);
            this.state = LoadState.LOADED;
        } else {
            try {
                const data = await getAnnotation(this.imageId);
                if (data !== null) {
                    console.log("è nel server");
                    this.fromJSON(data);
                } else {
                    console.log("creiamo da 0");
                }
                this.state = LoadState.LOADED;
            } catch (error) {
                this.state = LoadState.ERROR;
                throw error;
            }
        }

    }

}