<?php
// To remove <---
ini_set('display_errors', 1);
error_reporting(E_ALL);


// Uploads dir
define("UPLOAD_DIR", str_replace(DIRECTORY_SEPARATOR, "/", __DIR__) . "/uploads");


// Work limits
define("MAX_WORKS", 50);


// Class limits
define("MAX_CLASSES", 20);
define("MIN_CLASS_ID", 0);
define("MAX_CLASS_ID", 20);


// Image limits
define("MAX_IMAGES", 1000);
define("MAX_IMAGE_SIZE", 10 * 1024 * 1024); // 10 MB
define("VALID_EXTENSIONS", ["jpg", "jpeg", "png", "gif", "webp"]);
define("VALID_MIME_TYPES", [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp"
]);


// Regular Expressions for validation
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



define("CLASS_COLORS", [
    '#ff6347',
    '#ffa500',
    '#ffd700',
    '#adff2f',
    '#32cd32',
    '#00ff7f',
    '#00ffff',
    '#4682b4',
    '#6495ed',
    '#8a2be2',
    '#ff1493',
    '#ff69b4',
    '#ff4500',
    '#ff8c00',
    '#00ced1',
    '#00bfff',
    '#9370db',
    '#7b68ee',
    '#ffb6c1',
    '#ffe4b5',
]);


/*
define("CLASS_COLORS", [
    'rgb(255, 99, 71)',
    'rgb(255, 165, 0)',
    'rgb(255, 215, 0)',
    'rgb(173, 255, 47)',
    'rgb(50, 205, 50)',
    'rgb(0, 255, 127)',
    'rgb(0, 255, 255)',
    'rgb(70, 130, 180)',
    'rgb(100, 149, 237)',
    'rgb(138, 43, 226)',
    'rgb(255, 20, 147)',
    'rgb(255, 105, 180)',
    'rgb(255, 69, 0)',
    'rgb(255, 140, 0)',
    'rgb(0, 206, 209)',
    'rgb(0, 191, 255)',
    'rgb(147, 112, 219)',
    'rgb(123, 104, 238)',
    'rgb(255, 182, 193)',
    'rgb(255, 228, 181)',
]);
*/


define("MIN_IMAGE_SCALE", 0.1);
define("MAX_IMAGE_SCALE", 10);

define("MAX_BOUNDING_BOXES", 50);


// VALID KEYS FOR ANNOTATION JSON VALIDATION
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