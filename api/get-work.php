<?php

use BcMath\Number;

require_once "../config.php";
require_once "../includes/dbaccess.php";
require_once "../includes/utils.php";
session_start();

header("Content-Type: application/json");

if (!isset($_SESSION["user"])) {
    http_response_code(401);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    http_response_code(405);
    exit;
}

$workId = $_GET["id"] ?? null;
if (empty($workId) || !is_string($workId) || !ctype_digit($workId) || (int)$workId < 1) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid work id."]);
    exit;
}


try {
    $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $stmt = $pdo->prepare("
        SELECT id, name, creation_date, classes, last_worked_on_image_id, number_of_images
        FROM Work 
        WHERE id = ? AND owner_id = ? 
    ");
    $stmt->bindValue(1, $workId);
    $stmt->bindValue(2, $_SESSION['user']['id']);
    $stmt->execute();
    $work = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$work) {
        // Work does not exist or does not belong to the user.
        http_response_code(404);
        echo json_encode(["error" => "Work not found."]);
        exit;
    }

    // Grab the id and upload-order/index of the last image worked on,
    // that will become the thumbail of the work
    if ($work["last_worked_on_image_id"] === null) {
        // The user didn't start the work yet (grab the first uploaded)
        $stmt = $pdo->prepare("
            SELECT id
            FROM Image
            WHERE work_id = ? AND upload_order = 0
        ");
        $stmt->bindValue(1, $work["id"]);
        $stmt->execute();
        $lastWorkedOnImageId = $stmt->fetchColumn();
        $lastWorkedOnImageIndex = "0";
    } else {
        // The user already worked on the work
        $stmt = $pdo->prepare("
            SELECT upload_order
            FROM Image
            WHERE work_id = ? AND id = 0
        ");
        $stmt->bindValue(1, $work["last_worked_on_image_id"]);
        $stmt->execute();
        $lastWorkedOnImageIndex = $stmt->fetchColumn();
        $lastWorkedOnImageId = $work["last_worked_on_image_id"];
    }

    if ($lastWorkedOnImageId === false || !$lastWorkedOnImageIndex === false) {
        // Inconsistency of the database
        throw new LogicException("Thumbnail image not found for work id: " . $work["id"]);
    }

    echo json_encode(["success" => true, "work" => [
        "id" => (int)$work["id"],
        "name" => $work["name"],
        "creation_date" => $work["creation_date"],
        "classes" => json_decode($work["classes"], true),
        "number_of_images" => (int)$work["number_of_images"],
        "last_worked_on_image_id" => (int)$lastWorkedOnImageId,
        "last_worked_on_image_index" => (int)$lastWorkedOnImageIndex
    ]]);
    exit;

} catch (Throwable $e) {
    if ($e instanceof PDOException) {  
        my_error_log("DB error in get-work.php: " . $e->getMessage());
    } else if ($e instanceof LogicException) {
        my_error_log("DB inconsistency in get-work.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in get-work.php: " . $e->getMessage());
    }
    http_response_code(500);
    echo json_encode([
        "error" => "An error occurred while loading the work:" . $work["id"] . " Try again later..."
    ]);
    exit;
}

?>