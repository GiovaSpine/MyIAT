<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
session_start();

può fare si GET che POST ? ci sono problemi a fare GET ? si vedrebbe id nel url
ci sarebbe un enorme via vai di url nel browser utente ?

if (!isset($_SESSION['user'])) {
    http_response_code(401);
    exit;
}

$imageId = filter_input(INPUT_GET, "id", FILTER_VALIDATE_INT);

if ($imageId === false || $imageId === null || $imageId < 1) {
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
        my_error_log("Image file missing or unreadable: " . $absolutePath . " (image id: $imageId)");
        http_response_code(404);
        exit;
    }

    $mimeType = mime_content_type($absolutePath);

    if ($mimeType === false) {
        my_error_log("Failed to determine MIME type for: " . $absolutePath . " (image id: $imageId)");
        http_response_code(500);
        exit;
    }

    // Send the actual image contents, not the path.
    header("Content-Type: " . $mimeType);
    header("Content-Length: " . filesize($absolutePath));

    $bytesRead = readfile($absolutePath);

    if ($bytesRead === false) {
        my_error_log("Failed to read image file: " . $absolutePath);
    }

    exit;

} catch (PDOException $e) {
    my_error_log("DB error in get-image.php: " . $e->getMessage());
    http_response_code(500);
    exit;
} catch (Throwable $e) {
    my_error_log("Unexpected error in get-image.php: " . $e->getMessage());
    http_response_code(500);
    exit;
}
?>