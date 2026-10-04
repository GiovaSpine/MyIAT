<?php

// ================================================================================================
// UPLOADS DIRECTORY

// The uploads directory where a folder for each user, containing their works, will be created
define("UPLOAD_DIR", str_replace(DIRECTORY_SEPARATOR, "/", __DIR__) . "/uploads");

function getRelativeWorkPath($userId, $workId) {
    /**
     * Returns a relative path from the UPLOAD_DIR to the directory
     * corresponding to the specified user's work.
     */
    return "user_$userId/work_$workId";
}

function getAbsoluteWorkPath($relativeWorkPath) {
    /**
     * Returns the absolute path to a work directory from its relative path.
     */
    return UPLOAD_DIR . "/" . $relativeWorkPath;
}

// ================================================================================================
// LOGS

// Errors log file
define("ERRORS_LOG", str_replace(DIRECTORY_SEPARATOR, "/", __DIR__) . "/logs/errors.log");

// Log file listing relative work directories that are no longer referenced by the database,
// and could not be deleted from the filesystem
// A routine/operator will use this file to clean up the filesystem
define(
    "PENDING_WORK_CLEANUP_FILE",
    str_replace(DIRECTORY_SEPARATOR, "/", __DIR__) . "/logs/pending-work-cleanup.jsonl"
);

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
define("MAX_IMAGE_SIZE", 10 * 1024 * 1024);  // 10 MB expressed in bytes
define("VALID_EXTENSIONS", ["jpg", "jpeg", "png", "gif", "webp"]);
define("VALID_MIME_TYPES", [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp"
]);

// ================================================================================================
// REGULAR EXPRESSION FOR VALIDATION WITH ERROR MESSAGES

define("USERNAME_PATTERN", '/^[\w\-]{3,20}$/');
define("INVALID_USERNAME_MESSAGE",
    "Username must be 3-20 characters long, and contain only letters, " .
    "numbers, underscores and dashes.");

define('PASSWORD_PATTERN', '/^\S{5,64}$/');
define("INVALID_PASSWORD_MESSAGE",
    "Password must be 5-64 characters long and not contain whitespace.");

define('CLASS_NAME_PATTERN', '/^[\w\-]{1,15}$/');
define("INVALID_CLASS_NAME_MESSAGE",
    "Invalid class name: class name must be 1-15 characters long, " .
    "and contain only letters, numbers, underscores and dashes.");

define('WORK_NAME_PATTERN', '/^[\w\-]{4,30}$/');
define("INVALID_WORK_NAME_MESSAGE",
    "Invalid work name: work name must be 4-30 characters long, " .
    "and contain only letters, numbers, underscores and dashes.");

define("FILENAME_PATTERN", '/^[\w.\- ]{4,60}$/');
define("INVALID_FILENAME_MESSAGE",
    "Invalid filename: filename must be 4-60 characters long, " .
    "and contain only letters, numbers, spaces, dots, underscores and dashes.");

define("HEX_COLOR_PATTERN", '/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/');
define("INVALID_CLASS_COLOR_MESSAGE",
    "Invalid class color: must be a hex #ABC or #ABCDEF.");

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

// Valid keys for an annotation array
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

// ================================================================================================
// EXPORT FORMATS

// Available formats for the labels when exporting
define("EXPORT_FORMATS", ["yolo", "coco"]);

?>