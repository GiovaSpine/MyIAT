<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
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
        SELECT annotation
        FROM Image 
        JOIN Work ON Image.work_id = Work.id 
        WHERE Image.id = ? AND Work.owner_id = ?
    ");
    $stmt->bindValue(1, $imageId);
    $stmt->bindValue(2, $_SESSION['user']['id']);
    $stmt->execute();
    $image = $stmt->fetch(PDO::FETCH_ASSOC);

    usleep(rand(100000, 500000));

    if ($image["annotation"] === null) {
        echo json_encode(["success" => true, "annotation" => null]);
        exit;
    }

    echo json_encode(["success" => true, "annotation" => json_decode($image["annotation"], true)]);
    exit;

} catch (Throwable $e) {
    if ($e instanceof PDOException) {  
        my_error_log("DB error in get-annotation.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in get-annotation.php: " . $e->getMessage());
    }
    http_response_code(500);
    exit;
}


?>