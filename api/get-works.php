<?php
require_once "../includes/dbaccess.php";
session_start();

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

    $stmt = $pdo->prepare(
        "SELECT id, name, creation_date, classes, last_worked_on
        FROM Work
        WHERE owner_id = ?"
    );
    $stmt->bindValue(1, $userId);
    $stmt->execute();
    $result = $stmt->fetch();

    if (!$result) {
        // User didn't have any works
    }

    $stmt = $pdo->prepare("SELECT path FROM Image WHERE id = ?");
    $stmt->bindValue(1, $imageId);
    $stmt->execute();
    $path = $stmt->fetchColumn();

    mime_content_type(__DIR__ . "/../" . $path);
    readfile($path);


} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["error" => "An error occurred. Try later..."]);
    error_log("error DB in create-work.php: " . $e->getMessage());
}

?>