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

$workRelativePath = "user_$userId/work_$workId";
$workAbsolutePath = UPLOAD_DIR . "/" . $workRelativePath;
$workCopyAbsolutePath = "$workAbsolutePath.copy";

// Flag used in catch to know at what state we are
$deletionAttempted = false;  // Whether deletion of the original work directory was attempted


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

    if (!is_dir($workAbsolutePath)) {
        throw new LogicException("Work directory not found for existing work: $workId");
    }

    // Create a copy directory of the work, in case deleteDirectory failed
    if (file_exists($workCopyAbsolutePath)) {
        throw new RuntimeException("Backup directory already exists: $workCopyAbsolutePath");
    }
    if (!mkdir($workCopyAbsolutePath, 0755, true)) {
        throw new RuntimeException("Failed to create backup directory: $workCopyAbsolutePath");
    }
    if (!copyDirectory($workAbsolutePath, $workCopyAbsolutePath)) {
        throw new RuntimeException("Failed to back up: $workAbsolutePath");
    }

    $pdo->beginTransaction();

    // ON DELETE CASCADE deletes automatically the connected images
    $stmt = $pdo->prepare("DELETE FROM Work WHERE id = ? AND owner_id = ?");
    $stmt->bindValue(1, $workId);
    $stmt->bindValue(2, $userId);
    $stmt->execute();

    // Delete the work
    $deletionAttempted = true;
    if (!deleteDirectory($workAbsolutePath)) {
        throw new RuntimeException("Failed to delete directory: $workAbsolutePath");
    }

    $pdo->commit();

    // Delete the copy
    if (!deleteDirectory($workCopyAbsolutePath)) {
        // It's not a bad error, since the original work folder was deleted
        my_error_log("Failed to delete leftover backup: $workCopyAbsolutePath");
    }

    echo json_encode(["success" => true]);
    exit;

} catch (Throwable $e) {
    // There was an error in the database or filesystem
    // either way we have to undo the changes

    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }

    // Clean up the backup
    if (!$deletionAttempted && is_dir($workCopyAbsolutePath)) {
        // The copy folder was created, but never used
        if (!deleteDirectory($workCopyAbsolutePath)) {
            my_error_log("Failed to delete the backup: $workCopyAbsolutePath");
        }
    }

    // Filesystem recovery
    if ($deletionAttempted) {
        if (!copyDirectory($workCopyAbsolutePath, $workAbsolutePath)) {
            my_error_log(
                "Failed to restore $workAbsolutePath from backup " .
                "$workCopyAbsolutePath (work id: $workId). Recovery required."
            );
        } else {
            if (!deleteDirectory($workCopyAbsolutePath)) {
                my_error_log(
                    "Failed to delete backup after restore: " .
                    "$workCopyAbsolutePath (work id: $workId)"
                );
            }
        }
    }

    if ($e instanceof PDOException) {
        my_error_log("DB error in delete-work.php: " . $e->getMessage());
    } elseif ($e instanceof RuntimeException) {
        my_error_log("File system error in delete-work.php: " . $e->getMessage());
    } elseif ($e instanceof LogicException) {
        my_error_log("File system inconsistency in delete-work.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in delete-work.php: " . $e->getMessage());
    }

    http_response_code(500);
    echo json_encode(
        ["error" => "An error occurred while trying to delete the work. Try again later..."]
    );
    exit;
}