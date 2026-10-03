<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
require_once "../includes/utils.php";
session_start();


if (!isset($_SESSION['user'])) {
    errorResponse(401);
}

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    errorResponse(405);
}

$imageId = $_GET["image_id"] ?? null;
if (!isValidIdFormat($imageId)) {
    errorResponse(400);
}


try {
    $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $stmt = $pdo->prepare("
        SELECT annotation
        FROM Image 
        JOIN Work ON Image.work_id = Work.id 
        WHERE Image.id = ? AND Work.owner_id = ?
    ");
    $stmt->bindValue(1, $imageId);
    $stmt->bindValue(2, $_SESSION['user']['id']);
    $stmt->execute();
    $image = $stmt->fetch(PDO::FETCH_ASSOC);

    if ($image["annotation"] === null) {
        echo json_encode(["annotation" => null]);
        exit;
    }

    echo json_encode(["annotation" => json_decode($image["annotation"], true)]);
    exit;

} catch (Throwable $e) {
    if ($e instanceof PDOException) {  
        my_error_log("DB error in get-annotation.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in get-annotation.php: " . $e->getMessage());
    }
    errorResponse(500, "An error occurred while loading the images. Try again later...");
}


?>