<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
require_once "../includes/utils.php";
session_start();


if (!isset($_SESSION["user"])) {
    errorResponse(401);
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    errorResponse(405);
}

$workId = $_POST["work_id"] ?? null;
if (!isValidIdFormat($workId)) {
    errorResponse(400);
}

if (
    isset($_SESSION["currently_working_on"]) &&
    (int)$workId === $_SESSION["currently_working_on"])
{
    errorResponse(409, "Unable to delete: you are currently working on that work.");
}

$userId = $_SESSION["user"]["id"];

$relativeWorkPath = getRelativeWorkPath($userId, $workId);

// ============================================================================
// 1) database
// Once the work is deleted from the database it doesn't exist anymore for the user,
// because they can't access it anymore.
// If something fails here the filesystem hasn't been touched yet, so the work is still complete,
// and there is nothing to restore.

try {
    $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    // ON DELETE CASCADE deletes automatically the connected images
    $stmt = $pdo->prepare("DELETE FROM Work WHERE id = ? AND owner_id = ?");
    $stmt->bindValue(1, $workId);
    $stmt->bindValue(2, $userId);
    $stmt->execute();

    if ($stmt->rowCount() === 0) {
        // Work doesn't exist or does not belong to the user
        errorResponse(404, "Work not found.");
    }

} catch (Throwable $e) {

    if ($e instanceof PDOException) {
        my_error_log("DB error in delete-work.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in delete-work.php: " . $e->getMessage());
    }

    errorResponse(500, "An error occurred while trying to delete the work. Try again later...");
}

// ============================================================================
// 2) filesystem
// The database is consistent and the user can't access the work anymore,
// so nobody can reach the files anymore.
// If they can't currently be deleted, they are saved in the pending cleanup log,
// and a routine will remove them later.

deleteWorkDirectoryOrRegister($relativeWorkPath, "delete-work request");

http_response_code(204);
exit;
