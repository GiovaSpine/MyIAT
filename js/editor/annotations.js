"use strict";

import { getImage, getAnnotation } from "../api.js";

function rgbToRgba(rgb, alpha = 0.2) {
    /*
    Converts a rgb color to a rgba one, with a given alpha value
    */
    const matches = rgb.match(/\d+/g);
    if (!matches) return rgb;
    
    const [r, g, b] = matches.map(Number);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}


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

    draw(ctx) {
        if (this.hide) return;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(this.x1, this.y1);
        ctx.lineTo(this.x2, this.y2);
        ctx.lineWidth = LINE_WIDTH;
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
        const line = new Line(obj.x1, obj.x2, obj.x2, obj.y2, obj.color);
        line.hide = obj.hide;
        return line;
    }
    
}


export class BoundingBox {
    constructor(x1, y1, x2, y2, classId) {
        this.x = (x1 + x2) / 2;
        this.y = (y1 + y2) / 2;
        this.width = Math.abs(x2 - x1);
        this.height = Math.abs(y2 - y1); 
        this.classId = classId;
        this.highlight = false;
        this.hide = false;
    }

    draw(ctx) {
        if (this.hide) return;
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.scale(this.width, this.height);

        ctx.beginPath();
        ctx.rect(0, 0, 1, 1);

        ctx.strokeStyle = "red";  // ?
        ctx.lineWidth = 1 / Math.max(this.width, this.height);

        ctx.stroke();
        if (this.highlight) {
            ctx.fillStyle = rgbToRgba("red"); // ?
            ctx.fill();
        }

        ctx.restore();
    }

    toJSON() {
        return {
            x: this.x, y: this.y,
            width: this.width, height: this.height,
            classId: this.classId,
            hide: this.hide,
        };
    }

    static fromJSON(obj) {
        const box = new BoundingBox(0, 0, 0, 0, obj.classId);
        box.x = obj.x;
        box.y = obj.y;
        box.width = obj.width;
        box.height = obj.height;
        box.hide = obj.hide;
        return box;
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

    draw(ctx) {
        if (this.hide) return;
        ctx.save();
        ctx.translate(this.x, this.y)
        ctx.scale(POINT_RADIUS, POINT_RADIUS)

        // circle
        ctx.fillStyle = this.highlight ? COLORS.highlight : this.color;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, 2*Math.PI);
        ctx.fill();

        // border
        ctx.strokeStyle = "black";
        ctx.lineWidth = 0.2;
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

}


export class Keypoint extends Point{
    constructor(x, y, v, id, color) {
        super(x, y, color);
        this.v = v;
        this.id = id;
    }

    toJSON() {
        return {
            ...super.toJSON(),
            v: this.v,
            id: this.id
        };
    }

    static fromJSON(obj) {
        const keypoint = new Keypoint(obj.x, obj.y, obj.v, obj.id, obj.color);
        keypoint.hide = obj.hide;
        keypoint.v = obj.v;
        keypoint.id = obj.id;
        return keypoint;
    }
}


export class Keypoints {
    constructor(classId) {
        this.classId = classId
        this.ind = 0;
        this.keypoints = [];
        this.boundingBox;
    }

    addKeypoint(x, y, v) {
        // limite...
        const keypoint = new Keypoint(x, y, v, this.ind, "red");  // ?
        this.keypoints.push(keypoint);
        this.ind++;
    }

    addBoundingBox(x1, y1, x2, y2) {
        this.boundingBox = new BoundingBox(x1, y1, x2, y2, this.classId);
    }

    draw(ctx) {
        for (let keypoint of this.keypoints) {
            keypoint.draw(ctx);
        }
        this.boundingBox.draw(ctx);
    }

    toJSON() {
        return {
            classId: this.classId,
            ind: this.ind,
            keypoints: this.keypoints,
            boundingBox: this.boundingBox,
        };
    }

    static fromJSON(obj) {
        const keypoints = new Keypoints(obj.classId);
        keypoints.ind = obj.ind;
        keypoints.keypoints = obj.keypoints.map(Keypoint.fromJSON);
        keypoints.boundingBox = BoundingBox.fromJSON(obj.boundingBox)
        return keypoints;
    }
}


export const ImageState = Object.freeze({
    LOADING: "loading",
    LOADED: "loaded",
    ERROR: "error",
});


class CanvasImage {
    constructor(imageId) {
        this.imageId = imageId;
        this.image = new Image();
        this.state = ImageState.LOADING;
        this.x = 0;  // Position of the top-left corner of the image on the canvas 
        this.y = 0;  
        this.scale = 1.0;
    }

    async loadImage() {
        try {
            const blob = await getImage(this.imageId);

            const url = URL.createObjectURL(blob);
            this.image.src = url;

            await this.image.decode();

            URL.revokeObjectURL(url);

            this.state = ImageState.LOADED;
            return true;
        } catch (error) {
            this.state = ImageState.ERROR;
            console.error(error);
            return false;
        }
    }

    resetPositionAndScale(canvasWidth, canvasHeight) {
        if (this.state != ImageState.LOADED) return false;
        this.scale = Math.min(
            1.0,
            canvasWidth / this.image.width,
            canvasHeight / this.image.height
        );
        this.x = (canvasWidth - this.image.width * this.scale) / 2;
        this.y = (canvasHeight - this.image.height * this.scale) / 2;
        return true;
    }

    realign(oldWidth, oldHeight, newWidth, newHeight) {
        if (this.state !== ImageState.LOADED) return false;

        const drawnWidth = this.image.width * this.scale;
        const drawnHeight = this.image.height * this.scale;

        const centerXFraction = (this.x + drawnWidth / 2) / oldWidth;
        const centerYFraction = (this.y + drawnHeight / 2) / oldHeight;

        this.x = centerXFraction * newWidth - drawnWidth / 2;
        this.y = centerYFraction * newHeight - drawnHeight / 2;

        return true;
    }

    draw(ctx) {
        if (this.state != ImageState.LOADED) return false;
        ctx.drawImage(
            this.image,
            this.x,
            this.y,
            this.image.width * this.scale,
            this.image.height * this.scale
        );
        return true;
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

export const AnnotationState = Object.freeze({
    LOADING: "loading",
    LOADED: "loaded",
    ERROR: "error",
});

export class Annotation {
    constructor(imageId, imageIndex) {
        this.imageId = imageId;
        this.imageIndex = imageIndex;
        this.state = AnnotationState.LOADING;

        this.image = new CanvasImage(imageId)

        this.boundingBoxes = [];
        this.keypoints = [];
        this.constructionPoints = [];
        this.constructionLines = [];

        // Indicates the last dimension of the canvas where the image was drawn
        this.canvasDim = null;
    }

    addKeypoints(keypoints) {
        // limite...
        this.keypoints.push(keypoints);
    }

    addBoundingBox(boundingBox) {
        // limite...
        this.boundingBoxes.push(boundingBox);
    }

    draw(uctx, lctx) {
        if (this.state !== AnnotationState.LOADED) return;
        
        this.image.draw(lctx);

        /*
        switch (this.image.state) {
            case ImageState.LOADING:
                break;

            case ImageState.LOADED:
                this.image.draw(lctx);
                break;

            default:
                break;
        }
                */
        
        for (let boundingBox of this.boundingBoxes) {
            boundingBox.draw(uctx);
        }
        for (let kps of this.keypoints) {
            kps.draw(uctx);
        }
        for (let constructionLine of this.constructionLines) {
            constructionLine.draw(lctx);
        }
        for (let constructionPoint of this.constructionPoints) {
            constructionPoint.draw(lctx);
        }
    }

    toJSON() {
        return {
            imageId: this.imageId,
            imageIndex: this.imageIndex,
            image: this.image,
            boundingBoxes: this.boundingBoxes,
            keypoints: this.keypoints,
            constructionPoints: this.constructionPoints,
            constructionLines: this.constructionLines,
            canvasDim: this.canvasDim
        }
    }

    /*
    static fromJSON(obj) {
        const annotation = new Annotation(obj.imageId, obj.imageIndex);
        annotation.image = CanvasImage.fromJSON(obj.image);
        annotation.boundingBoxes = obj.boundingBoxes.map(BoundingBox.fromJSON);
        annotation.keypoints = obj.keypoints.map(Keypoints.fromJSON);
        annotation.constructionPoints = obj.constructionPoints.map(Point.fromJSON);
        annotation.constructionLines = obj.constructionLines.map(Line.fromJSON);
        annotation.canvasDim = obj.canvasDim;
        return annotation;
    }
        */

    static storageKey(imageId, imageIndex) {
        return `annotation:${imageId}-${imageIndex}`
    }

    sessionSave() {
        const key = Annotation.storageKey(this.imageId, this.imageIndex);
        sessionStorage.setItem(key, JSON.stringify(this));
    }

    async serverSave() {
        // ...
    }

    fromJSON(obj) {
        this.image = CanvasImage.fromJSON(obj.image);
        this.boundingBoxes = obj.boundingBoxes.map(BoundingBox.fromJSON);
        this.keypoints = obj.keypoints.map(Keypoints.fromJSON);
        this.constructionPoints = obj.constructionPoints.map(Point.fromJSON);
        this.constructionLines = obj.constructionLines.map(Line.fromJSON);
        this.canvasDim = obj.canvasDim;
    }

    async loadAnnotation() {
        const key = Annotation.storageKey(this.imageId, this.imageIndex);
        const storedAnnotation = sessionStorage.getItem(key);

        // storedAnnotation !== null
        if (false) {
            console.log("è nella sessione");
            this.fromJSON(JSON.parse(storedAnnotation));
            sessionStorage.removeItem(key);
            this.state = AnnotationState.LOADED;
        } else {
            try {
                const data = await getAnnotation(this.imageId);
                if (data !== null) {
                    console.log("è nel server");
                    this.fromJSON(data);
                } else {
                    console.log("creiamo da 0");
                }
                this.state = AnnotationState.LOADED;
            } catch (error) {
                this.state = AnnotationState.ERROR;
                console.error(error);
            }
        }

    }

}