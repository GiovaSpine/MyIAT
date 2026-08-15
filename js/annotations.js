
export class BoundingBox {
    constructor(x, y, width, height) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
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
        ctx.fillStyle = this.highlight ? HIGHLIGHT_COLOR : this.color;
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
    constructor(x, y, v, id) {
        super(x, y, KEYPOINT_COLOR);
        this.v = v;
        this.id = id;
    }
}

class Keypoints {
    constructor() {
        this.keypoints = [];
    }

    add(keypoint) {
        this.keypoints.push(keypoint);
    }
}

class Annotation {
    constructor(id, filename) {
        this.id = id;
        this.filename = filename;
        this.boundingBoxes = [];
        this.keypoints = [];
    }
}