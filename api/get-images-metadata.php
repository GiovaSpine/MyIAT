<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
require_once "../includes/utils.php";
session_start();

header("Content-Type: application/json");

if (!isset($_SESSION["user"])) {
    errorResponse(401);
}

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    errorResponse(405);
}

$workId = $_GET["work_id"] ?? null;
if (!isValidIdFormat($workId)) {
    errorResponse(400);
}

try {
    $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $userId = $_SESSION["user"]["id"];

    $stmt = $pdo->prepare("
        SELECT Image.id, filename
        FROM Image 
        JOIN Work ON Image.work_id = Work.id 
        WHERE Work.id = ? AND Work.owner_id = ?
        ORDER BY upload_order ASC
    ");
    $stmt->bindValue(1, $workId);
    $stmt->bindValue(2, $_SESSION['user']['id']);
    $stmt->execute();
    $images = $stmt->fetchAll(PDO::FETCH_ASSOC);

    foreach ($images as &$image) {
        $image["id"] = (int)$image["id"];
    }

    echo json_encode(["images_metadata" => $images]);
    exit;

} catch (Throwable $e) {
    
    if ($e instanceof PDOException) {
        my_error_log("DB error in get-image-ids.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in get-image-ids.php: " . $e->getMessage());
    }

    errorResponse(500, "An error occurred while loading the images. Try again later...");
}