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

$workId = $_POST["id"] ?? null;
if (empty($workId) || !is_string($workId) || !ctype_digit($workId) || (int)$workId < 1) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid work id."]);
    exit;
}

$userId = $_SESSION["user"]["id"];

try {
    $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    // Check if the work exists and belongs to the user
    $stmt = $pdo->prepare("SELECT id FROM Work WHERE id = ? AND owner_id = ?");
    $stmt->bindValue(1, $workId);
    $stmt->bindValue(2, $userId);
    $stmt->execute();
    $work = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$work) {
        // Work doesn't exists or does not belong to the user
        http_response_code(404);
        echo json_encode(["error" => "Work not found."]);
        exit;
    }

    $pdo->beginTransaction();

    // ON DELETE CASCADE deletes automatically the connected images
    $stmt = $pdo->prepare("DELETE FROM Work WHERE id = ? AND owner_id = ?");
    $stmt->bindValue(1, $workId);
    $stmt->bindValue(2, $userId);
    $stmt->execute();

    $workRelativePath = "user_$userId/work_$workId";
    $workAbsolutePath = UPLOAD_DIR . "/" . $workRelativePath;
    if (!deleteDirectory($workAbsolutePath)) {
        throw new Exception("Failed to delete directory: $workAbsolutePath");
    }

    $pdo->commit();

    echo json_encode(["success" => $workAbsolutePath]);
    exit;

} catch (Throwable $e) {
    // There was an error in the database or filesystem
    // either way we have to undo the changes

    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }

    if ($e instanceof PDOException) {
        my_error_log("DB error in delete-work.php: " . $e->getMessage());
    } elseif ($e instanceof Exception) {
        my_error_log("File system error in delete-work.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in delete-work.php: " . $e->getMessage());
    }

    http_response_code(500);
    echo json_encode(
        ["error" => "An error occurred while trying to delete the work. Try later..."]
    );
    exit;
}