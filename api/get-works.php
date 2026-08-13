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

    foreach ($works as $work) {
        $thumbnailContent = null;
        $thumbnailMime = null;

        $stmt;
        if ($work["last_worked_on"] === null) {
            // The user didn't start the work yet (grab the first uploaded)
            $stmt = $pdo->prepare("
                SELECT path
                FROM Image
                WHERE work_id = ? AND upload_order = 0
            ");
            $stmt->bindValue(1, $work["id"]);
        } else {
            $stmt = $pdo->prepare("
                SELECT path
                FROM Image
                WHERE id = ? AND work_id = ?
            ");
            $stmt->bindValue(1, $work["last_worked_on"]);
            $stmt->bindValue(2, $work["id"]);
        }
        $stmt->execute();
        $relativePath = $stmt->fetchColumn();

        if ($relativePath !== false) {
            $absolutePath = UPLOAD_DIR . "/" . $relativePath;

            if (is_file($absolutePath) && is_readable($absolutePath)) {
                $thumbnailMime = mime_content_type($absolutePath);
                if ($thumbnailMime === false) {
                    throw new Exception("Failed to determine MIME type: $absolutePath");
                }

                $fileContent = file_get_contents($absolutePath);
                if ($fileContent === false) {
                    throw new Exception("Failed to read thumbnail: $absolutePath");
                }
                
                // Encode the file in base64 to use it in JSON
                $thumbnailContent = base64_encode($fileContent);
            } else {
                throw new Exception(
                    "Thumbnail file missing or unreadable: $absolutePath (work id: {$work['id']}"
                );
            }
        } else {
            // Inconsistency of the database
            throw new Exception(
                "DB inconsistency: Thumbnail not found for work id: " . $work["id"]
            );
        }
        
        $result[] = [
            "id" => $work["id"],
            "name" => $work["name"],
            "creation_date" => $work["creation_date"],
            "classes" => json_decode($work["classes"], true),
            "number_of_images" => $work["number_of_images"],
            "thumbnail_mime" => $thumbnailMime,
            "thumbnail_content" => $thumbnailContent
        ];
    }

    echo json_encode(["success" => true, "works" => $result]);
    exit;

} catch (Throwable $e) {
    
    if ($e instanceof PDOException) {
        my_error_log("DB error in get-works.php: " . $e->getMessage());
    } elseif ($e instanceof Exception) {
        my_error_log("File system error in get-works.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in get-works.php: " . $e->getMessage());
    }

    http_response_code(500);
    echo json_encode(["error" => "An error occurred. Try later..."]);
    exit;
}