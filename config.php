<?php
// To remove <---
ini_set('display_errors', 1);
error_reporting(E_ALL);

// ================================================================================================
// UPLOADS DIRECTORY
define("UPLOAD_DIR", str_replace(DIRECTORY_SEPARATOR, "/", __DIR__) . "/uploads");


// ================================================================================================
// WORK LIMITS
define("MAX_WORKS", 50);

// ================================================================================================
// CLASS LIMITS
define("MAX_CLASSES", 20);
define("MIN_CLASS_ID", 0);
define("MAX_CLASS_ID", 19);

// ================================================================================================
// IMAGE LIMITS
define("MAX_IMAGES", 1000);
define("MAX_IMAGE_SIZE", 10 * 1024 * 1024); // 10 MB
define("VALID_EXTENSIONS", ["jpg", "jpeg", "png", "gif", "webp"]);
define("VALID_MIME_TYPES", [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp"
]);

// ================================================================================================
// REGULAR EXPRESSION FOR VALIDATION WITH ERROR MESSAGES

define("USERNAME_MIN_LENGTH", 3);
define("USERNAME_MAX_LENGTH", 20);
define("USERNAME_PATTERN", '/^[\w\-]{3,20}$/');
define(
    "INVALID_USERNAME_MESSAGE",
    "Username must be " . USERNAME_MIN_LENGTH . "-" . USERNAME_MAX_LENGTH .
        " characters long, and contain only letters, numbers, underscores and dashes."
);

define("PASSWORD_MIN_LENGTH", 5);
define("PASSWORD_MAX_LENGTH", 64);
define('PASSWORD_PATTERN', '/^.{5,64}$/');
define(
    "INVALID_PASSWORD_MESSAGE",
    "Password must be " . PASSWORD_MIN_LENGTH . "-" . PASSWORD_MAX_LENGTH . " characters long."
);

define('CLASS_NAME_PATTERN', '/^[\w\-]{1,15}$/');
define('WORK_NAME_PATTERN', '/^[\w\-]{1,30}$/');

define("FILENAME_PATTERN", '/^[\w.\- ]{1,60}$/');

// ================================================================================================
// AVAILABLE COLORS TO IDENTIFY CLASSES

define("CLASS_COLORS", [
    "rgb(220, 50, 47)",
    "rgb(56, 105, 220)",
    "rgb(40, 170, 90)",
    "rgb(220, 140, 30)",
    "rgb(150, 60, 190)",
    "rgb(20, 160, 170)",
    "rgb(137,51,32)",
    "rgb(133, 186, 46)",
    "rgb(112, 59, 191)",
    "rgb(163, 81, 45)",   
    "rgb(160, 33, 77)",
    "rgb(128, 128, 128)",
    "rgb(65, 79, 35)",
    "rgb(0, 0, 255)",
    "rgb(87, 113, 33)",
    "rgb(130, 50, 150)",
    "rgb(30, 150, 130)",
    "rgb(60, 60, 60)",
    "rgb(60, 90, 170)",
    "rgb(170, 60, 100)",
]);



// ================================================================================================
// MIN AND MAX IMAGE SCALE (ZOOM)
define("MIN_IMAGE_SCALE", 0.1);
define("MAX_IMAGE_SCALE", 10);

// ================================================================================================
// MAX AMOUNT OF BOUNDING BOXES PER IMAGE
define("MAX_BOUNDING_BOXES", 50);

// ================================================================================================
// ANNOTATION JSON VALIDATION

// A bounding box has a size smaller than 200 bytes.
// Given the max number of bounding boxes, and approximating to 0 the size of the other elements,
// the max annotation size in bytes is:
define("MAX_ANNOTATION_SIZE", MAX_BOUNDING_BOXES * 200);  // bytes

// valid keys
define("ANNOTATION_KEYS", [
    "imageId", "imageIndex", "canvasImage", "boundingBoxId", "boundingBoxes", "canvasDim"
]);
define("CANVAS_IMAGE_KEYS", [
    "imageId", "x", "y", "scale"
]);
define("BOUNDING_BOX_KEYS", [
    "x1", "y1", "x2", "y2", "id", "classObj", "hide"
]);
define("CLASS_KEYS", [
    "id", "name", "color"
]);

?>