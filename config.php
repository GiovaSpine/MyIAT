<?php
// To remove
ini_set('display_errors', 1);
error_reporting(E_ALL);


// Uploads dir
define("UPLOAD_DIR", str_replace(DIRECTORY_SEPARATOR, "/", __DIR__) . "/uploads");


// Work limits
define("MAX_WORKS", 50);


// Class limits
define("MAX_CLASSES", 20);
define("MIN_ID", 0);
define("MAX_ID", 20);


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

define('CLASS_NAME_PATTERN', '/^[\w\-]{1,20}$/');
define('WORK_NAME_PATTERN', '/^[\w\-]{1,30}$/');

define("FILENAME_PATTERN", '/^[\w.\- ]{1,60}$/');

?>