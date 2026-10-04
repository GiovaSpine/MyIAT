"use strict";

// ================================================================================================
// CLASS LIMITS
export const MAX_CLASSES = 20;
export const MIN_CLASS_ID = 0;
export const MAX_CLASS_ID = 19;

// ================================================================================================
// // REGULAR EXPRESSION FOR VALIDATION WITH ERROR MESSAGES

export const USERNAME_PATTERN = /^[\w\-]{3,20}$/;
export const INVALID_USERNAME_MESSAGE =
    "Username must be 3-20 characters long, " +
    "and contain only letters, numbers, underscores and dashes.";

export const PASSWORD_PATTERN = /^\S{5,64}$/;
export const INVALID_PASSWORD_MESSAGE =
    "Password must be 5-64 characters long and not contain whitespace.";

export const CLASS_NAME_PATTERN = /^[\w\-]{1,15}$/;
export const INVALID_CLASS_NAME_MESSAGE =
    "Invalid class name: class name must be 1-15 characters long, " +
    "and contain only letters, numbers, underscores and dashes.";

export const WORK_NAME_PATTERN = /^[\w\-]{4,30}$/;
export const INVALID_WORK_NAME_MESSAGE =
    "Invalid work name: work name must be 4-30 characters long, " +
    "and contain only letters, numbers, underscores and dashes.";

export const FILENAME_PATTERN = /^[\w.\- ]{4,60}$/;
export const INVALID_FILENAME_MESSAGE =
    "Invalid filename: filename must be 4-60 characters long, " +
    "and contain only letters, numbers, spaces, dots, underscores and dashes.";

// ================================================================================================
// IMAGE LIMITS
 export const MAX_IMAGES = 1000;
 export const MAX_IMAGE_SIZE = 10 * 1024 * 1024;  // 10 MB expressed in bytes
 export const VALID_EXTENSIONS = ["jpg", "jpeg", "png", "gif", "webp"];
 export const VALID_MIME_TYPES = [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp"
];

// ================================================================================================
// MIN AND MAX IMAGE SCALE (ZOOM)
export const MIN_IMAGE_SCALE = 0.1;
export const MAX_IMAGE_SCALE =  10;

// ================================================================================================
// COLORS

export const DRAWING_COLORS = {
    textBorderColor: "#000000"
};

export const CLASS_COLORS = [
    "#DC322F",
    "#3869DC",
    "#28AA5A",
    "#DC8C1E",
    "#963CBE",
    "#14A0AA",
    "#893320",
    "#85BA2E",
    "#703BBF",
    "#A3512D",
    "#A0214D",
    "#808080",
    "#414F23",
    "#0000FF",
    "#577121",
    "#823296",
    "#1E9682",
    "#3C3C3C",
    "#3C5AAA",
    "#AA3C64",
];

// ================================================================================================
// MAX AMOUNT OF BOUNDING BOXES PER IMAGE
export const MAX_BOUNDING_BOXES = 50;

// ================================================================================================
// DRAWING MEASUREMENTS
export const DRAWING_MEASUREMENTS = {
    boundingBoxBorderLineWidth: 4,
    boundingBoxLineWidth: 3,
    fontSize: 18,
    textPadding: 3,
    textBorderWidth: 3,
};

// ================================================================================================
// INTERACTION DISTANCE FOR EDITING
export const INTERACTION_DISTANCE = 30;

// ================================================================================================
// SESSION STORAGE POLICY

// When the user saves annotations to the server, the system checks if the number of annotations
// is above SESSION_FLUSH_THRESHOLD;
// if so the system removes some annotations from the session to reach SESSION_TARGET_SIZE
export const SESSION_FLUSH_THRESHOLD = 20;
export const SESSION_TARGET_SIZE = 10;