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

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    http_response_code(405);
    exit;
}

try {
    $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $userId = $_SESSION["user"]["id"];

    $stmt = $pdo->prepare("
        SELECT id
        FROM Work
        WHERE owner_id = ?
        ORDER BY creation_date DESC
    ");
    $stmt->bindValue(1, $userId);
    $stmt->execute();

    $workIds = array_map("intval", $stmt->fetchAll(PDO::FETCH_COLUMN));

    echo json_encode(["success" => true, "work_ids" => $workIds]);
    exit;

} catch (Throwable $e) {
    
    if ($e instanceof PDOException) {
        my_error_log("DB error in get-work-ids.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in get-work-ids.php: " . $e->getMessage());
    }

    http_response_code(500);
    echo json_encode(["error" => "An error occurred while loading the works. Try again later..."]);
    exit;
}