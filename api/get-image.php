<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
require_once "../includes/utils.php";


// The cache limiter defines which cache control HTTP headers are sent to the client
// by default (in php.ini): session.cache_limiter = nocache

// session_cache_limiter() gets and/or sets the current cache limiter
// Setting the cache limiter to '' will turn off automatic sending of cache headers entirely. 

// The cache limiter is reset to the default value stored in session.cache_limiter at request startup time.
// Thus, you need to call session_cache_limiter() for every request (and before session_start() is called)
session_cache_limiter('');

session_start();


if (!isset($_SESSION['user'])) {
    errorResponse(401);
}

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    errorResponse(401);
}

$imageId = $_GET["image_id"] ?? null;
if (!isValidIdFormat($imageId)) {
    errorResponse(400);
}


try {
    $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $stmt = $pdo->prepare("
        SELECT path 
        FROM Image 
        JOIN Work ON Image.work_id = Work.id 
        WHERE Image.id = ? AND Work.owner_id = ?
    ");
    $stmt->bindValue(1, $imageId);
    $stmt->bindValue(2, $_SESSION['user']['id']);
    $stmt->execute();
    $image = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$image) {
        // Image does not exist or does not belong to the user.
        errorResponse(404, "Image not found");
    }

    // Leggiamo il file vero
    $absolutePath = UPLOAD_DIR . "/" . $image["path"];
    if (!is_file($absolutePath) || !is_readable($absolutePath)) {
        my_error_log(
            "Image file missing or unreadable: " . $absolutePath . " (image id: $imageId)"
        );
        errorResponse(404, "Image not found");
    }

    $mimeType = mime_content_type($absolutePath);
    if ($mimeType === false) {
        my_error_log(
            "Failed to determine MIME type for: " . $absolutePath . " (image id: $imageId)"
        );
        errorResponse(500);
    }

    $fileSize = filesize($absolutePath);
    if ($fileSize === false || $fileSize === 0) {
        my_error_log(
            "Unable to read image file: " . $absolutePath . " (image id: $imageId)"
        );
        errorResponse(500);
    }

    // Send the actual image contents, not the path.
    header("Content-Type: " . $mimeType);
    header("Content-Length: " . $fileSize);
    header("Cache-Control: private, max-age=3600, immutable");

    $bytesRead = readfile($absolutePath);
    if ($bytesRead === false) {
        my_error_log("Failed to read image file: " . $absolutePath);
    } else if ($bytesRead !== $fileSize) {
        my_error_log("Unable to send the whole image: sent $bytesRead / $fileSize");
    }

    exit;

} catch (Throwable $e) {
    if ($e instanceof PDOException) {  
        my_error_log("DB error in get-image.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in get-image.php: " . $e->getMessage());
    }
    errorResponse(500);
}


?>