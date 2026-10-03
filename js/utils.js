

export function rgbToRgba(rgb, alpha = 0.35) {
    /**
     * Converts a rgb color to a rgba one, with a given alpha value
     */
    const matches = rgb.match(/\d+/g);
    if (!matches) return rgb;
    
    const [r, g, b] = matches.map(Number);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}


export function darkenRgbColor(rgb, amount=0.4) {
    /**
     * Darkens an RGB color by the given amount.
     * The amount must be between 0 and 1.
     */
    const matches = rgb.match(/\d+/g);
    if (!matches) return rgb;

    const [r, g, b] = matches.map(Number);
    const factor = 1 - Math.max(0, Math.min(1, amount));

    return `rgb(
        ${Math.round(r * factor)},
        ${Math.round(g * factor)},
        ${Math.round(b * factor)}
    )`;
}


export function normalize(value, imageScale, dpr) {
    /**
     * Converts a value from image coordinates to screen coordinates,
     * keeping its visual size independent from the image scale and
     * device pixel ratio.
     */
    return value * dpr / imageScale;
}


export function calculateDistance(A, B) {
    /**
     * Calculates the euclidean distance between point A and B.
     */
    return Math.hypot(A[0] - B[0], A[1] - B[1]);
}