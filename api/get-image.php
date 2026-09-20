<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";

// By default, session_start() sends PHP's own cache-control headers,
// which can prevent the browser from caching the response.
// Disable the automatic session cache headers so we can set our own.
session_cache_limiter('');
session_start();


if (!isset($_SESSION['user'])) {
    http_response_code(401);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    http_response_code(405);
    exit;
}

$imageId = $_GET["id"] ?? null;
if (empty($imageId) || !is_string($imageId) || !ctype_digit($imageId) || (int)$imageId < 1) {
    http_response_code(400);
    exit;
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
        http_response_code(404);
        exit;
    }

    // Leggiamo il file vero
    $absolutePath = UPLOAD_DIR . "/" . $image["path"];

    if (!is_file($absolutePath) || !is_readable($absolutePath)) {
        my_error_log(
            "Image file missing or unreadable: " . $absolutePath . " (image id: $imageId)"
        );
        http_response_code(404);
        exit;
    }

    $mimeType = mime_content_type($absolutePath);

    if ($mimeType === false) {
        my_error_log(
            "Failed to determine MIME type for: " . $absolutePath . " (image id: $imageId)"
        );
        http_response_code(500);
        exit;
    }

    // Send the actual image contents, not the path.
    header("Content-Type: " . $mimeType);
    header("Content-Length: " . filesize($absolutePath));
    header("Cache-Control: private, max-age=3600, immutable");

    $bytesRead = readfile($absolutePath);

    if ($bytesRead === false) {
        my_error_log("Failed to read image file: " . $absolutePath);
    }

    exit;

} catch (Throwable $e) {
    if ($e instanceof PDOException) {  
        my_error_log("DB error in get-image.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in get-image.php: " . $e->getMessage());
    }
    http_response_code(500);
    exit;
}


?>