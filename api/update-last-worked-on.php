<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
require_once "../includes/utils.php";
session_start();

if (!isset($_SESSION['user'])) {
    errorResponse(401);
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    errorResponse(405);
}

$workId = $_POST["work_id"] ?? null;;
if (!isValidIdFormat($workId)) {
    errorResponse(400);
}
$workId = (int)$workId;

$imageId = $_POST["image_id"] ?? null;
if (!isValidIdFormat($imageId)) {
    errorResponse(400);
}
$imageId = (int)$imageId;


try {
    $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $stmt = $pdo->prepare("
        UPDATE Work
        JOIN Image ON Image.id = ?
        SET Work.last_worked_on_image_id = Image.id
        WHERE Work.id = ?
            AND Work.owner_id = ?
            AND Image.work_id = Work.id  
    ");
    $stmt->bindValue(1, $imageId);
    $stmt->bindValue(2, $workId);
    $stmt->bindValue(3, $_SESSION['user']['id']);
    $stmt->execute();
    $image = $stmt->execute();

    http_response_code(204);
    exit;

} catch (Throwable $e) {
    if ($e instanceof PDOException) {
        my_error_log("DB error in update-last-worked-on.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in update-last-worked-on.php: " . $e->getMessage());
    }
    errorResponse(500, "An error occurred while updating the last worked on image id. Try again later...");
}