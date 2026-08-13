<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
require_once "../includes/utils.php";
session_start();

header("Content-Type: application/json");

if (!isset($_SESSION["user"])) {
    http_response_code(401);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    exit;
}

try {
    $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $userId = $_SESSION["user"]["id"];

    $stmt = $pdo->prepare("
        SELECT id, name, creation_date, classes, last_worked_on, number_of_images
        FROM Work
        WHERE owner_id = ?
    ");
    $stmt->bindValue(1, $userId);
    $stmt->execute();

    $works = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $result = [];  // notice that works can be empty

    // Grab the id of the thumbnail image to show
    foreach ($works as $work) {

        if ($work["last_worked_on"] === null) {
            // The user didn't start the work yet (grab the first uploaded)
            $stmt = $pdo->prepare("
                SELECT id
                FROM Image
                WHERE work_id = ? AND upload_order = 0
            ");
            $stmt->bindValue(1, $work["id"]);
            $stmt->execute();
            $imageId = $stmt->fetchColumn();
        } else {
            $imageId = $work["last_worked_on"];
        }
        
        if ($imageId === false) {
            // Inconsistency of the database
            throw new Exception(
                "DB inconsistency: Thumbnail image not found for work id: " . $work["id"]
            );
        }
        
        $result[] = [
            "id" => $work["id"],
            "name" => $work["name"],
            "creation_date" => $work["creation_date"],
            "classes" => json_decode($work["classes"], true),
            "number_of_images" => $work["number_of_images"],
            "thumbnail_id" => $imageId
        ];
    }

    echo json_encode(["success" => true, "works" => $result]);
    exit;

} catch (Throwable $e) {
    
    if ($e instanceof PDOException) {
        my_error_log("DB error in get-works.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in get-works.php: " . $e->getMessage());
    }

    http_response_code(500);
    echo json_encode(["error" => "An error occurred. Try later..."]);
    exit;
}