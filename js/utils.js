


export function darkenHexColor(hex, amount = 0.3) {
    const value = hex.replace("#", "");

    const r = parseInt(value.slice(0, 2), 16);
    const g = parseInt(value.slice(2, 4), 16);
    const b = parseInt(value.slice(4, 6), 16);

    const darken = (channel) => Math.round(channel * (1 - amount));

    return `#${darken(r).toString(16).padStart(2, "0")}${darken(g).toString(16).padStart(2, "0")}${darken(b).toString(16).padStart(2, "0")}`;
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

export function rgbToRgba(rgb, alpha = 0.3) {
    /*
    Converts a rgb color to a rgba one, with a given alpha value
    */
    const matches = rgb.match(/\d+/g);
    if (!matches) return rgb;
    
    const [r, g, b] = matches.map(Number);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}


export function normalize(value, imageScale, dpr) {
    return value * dpr / imageScale;
}

export function calculateDistance(A, B) {
    return Math.hypot(A[0] - B[0], A[1] - B[1]);
}