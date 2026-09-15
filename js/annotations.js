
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

}


export class BoundingBox {
    constructor(x1, y1, x2, y2, classe) {
        this.x = (x1 + x2) / 2;
        this.y = (y1 + y2) / 2;
        this.width = Math.abs(x2 - x1);
        this.height = Math.abs(y2 - y1); 
        this.classe = classe;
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

        ctx.strokeStyle = COLORS[this.classe];
        ctx.lineWidth = 1 / Math.max(this.width, this.height);

        ctx.stroke();
        if (this.highlight) {
            ctx.fillStyle = rgbToRgba(COLORS[classe]);
            ctx.fill();
        }

        ctx.restore();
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
}

export class Keypoint extends Point{
    constructor(x, y, v, id, color) {
        this.classe = classe;
        super(x, y, color);
        this.v = v;
        this.id = id;
    }
}

class Keypoints {
    constructor(classe) {
        this.classe = classe
        this.ind = 0;
        this.keypoints = [];
        this.boundingBox;
    }

    addKeypoint(x, y, v) {
        // limite...
        const keypoint = new Keypoint(x, y, v, this.ind, COLORS[this.classe]);
        this.keypoints.push(keypoint);
    }

    addBoundingBox(x1, y1, x2, y2) {
        this.boundingBox = new BoundingBox(x1, y1, x2, y2, this.classe);
    }

    draw() {
        for (let keypoint of this.keypoints) {
            keypoint.draw();
        }
        this.boundingBox.draw();
    }
}

class Annotation {
    constructor(id, filename) {
        this.id = id;
        this.filename = filename;
        this.boundingBoxes = [];
        this.keypoints = [];
    }

    addKeypoints(keypoints) {
        // limite...
        this.keypoints.push(keypoints);
    }

    addBoundingBox(boundingBox) {
        // limite...
        this.boundingBoxes.push(boundingBox);
    }
}