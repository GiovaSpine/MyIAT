<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
require_once "../includes/utils.php";
session_start();

header("Content-Type: application/json");


function validateClasses($input) {

    if (empty($input) || !is_array($input)) {
        return [false, "At least one class is required."];
    }

    if (count($input) > MAX_CLASSES) {
        return [false, "You can have at most " . MAX_CLASSES . " classes."];
    }

    $classes = [];
    $usedIds = [];

    foreach ($input as $class) {
        // Every class must contain an ID and a name.
        if (!is_array($class) || !isset($class["id"]) || !isset($class["name"])) {
            return [false, "Invalid class data."];
        }

        $classId = filter_var($class["id"], FILTER_VALIDATE_INT);

        // Check that the ID is a valid integer.
        if ($classId === false) {
            return [false, "Invalid class ID."];
        }

        // Check that the ID is within the allowed range.
        if ($classId < MIN_ID || $classId > MAX_ID) {
            return [false, "Class ID must be between " . MIN_ID . " and " . MAX_ID . "."];
        }

        $className = trim($class["name"]);

        // Check the class name.
        if (!preg_match(CLASS_NAME_PATTERN, $className)) {
            return [false, "Invalid class name."];
        }

        // Check for duplicate IDs.
        if (in_array($classId, $usedIds, true)) {
            return [false, "Class ID: $classId has been used more than once."];
        }

        $usedIds[] = $classId;

        $classes[] = [
            "id" => $classId,
            "name" => $className
        ];
    }

    return [true, $classes];
}

function validateImages($files) {

    if (!isset($files["name"]) || !is_array($files["name"])) {
        return [false, "No images were provided."];
    }

    $imageCount = count($files["name"]);

    if ($imageCount === 0) {
        return [false, "At least one image is required."];
    }

    if ($imageCount > MAX_IMAGES) {
        return [false, "You can upload at most " . MAX_IMAGES . " images."];
    }    

    $images = [];

    $ind = 0;
    for ($i = 0; $i < $imageCount; $i++) {
        $fileName = $files["name"][$i];

        if (!preg_match(FILENAME_PATTERN, $fileName)) {
            return [false, "Invalid filename: '" . $fileName . "'."];
        }

        if ($files["error"][$i] !== UPLOAD_ERR_OK) {
            return [false, "An error occurred while uploading '" . $fileName . "'."];
        }

        if ($files["size"][$i] > MAX_IMAGE_SIZE) {
            return [false, "Image '" . $fileName . "' is too large."];
        }

        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mimeType = $finfo->file($files["tmp_name"][$i]);
        $extension = strtolower(pathinfo($fileName, PATHINFO_EXTENSION));

        if (!in_array($mimeType, VALID_MIME_TYPES) || !in_array($extension, VALID_EXTENSIONS)) {
            return [false, "Invalid image type for '" . $fileName . "'."];
        }

        // Verify that PHP can actually read it as an image.
        $imageInfo = getimagesize($files["tmp_name"][$i]);

        if ($imageInfo === false) {
            return [false, "'" . $fileName . "' is not a valid image."];
        }

        $images[] = [
            "tmp_name" => $files["tmp_name"][$i],
            "name" => $files["name"][$i],
            "mime_type" => $mimeType,
            "extension" => $extension,
            "width" => $imageInfo["0"],
            "height" => $imageInfo["1"],
            "upload_order" => $ind++
        ];
    }

    return [true, $images];
}

// ------------------------------------------------------------------

if (!isset($_SESSION["user"])) {
    http_response_code(401);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    exit;
}

$workName = trim($_POST["work_name"] ?? "");
if (!preg_match(WORK_NAME_PATTERN, $workName)) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid work name."]);
    exit;
}

// classes is an array formed by array elements in the form: [id, name]
[$valid, $result] = validateClasses($_POST["classes"] ?? null);
if (!$valid) {
    http_response_code(400);
    echo json_encode(["error" => $result]);
    exit;
}
$classes = $result;


// images is an array of images
[$valid, $result] = validateImages($_FILES["work_images"] ?? null);
if (!$valid) {
    http_response_code(400);
    echo json_encode(["error" => $result]);
    exit;
}
$images = $result;


try {
    $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $userId = $_SESSION["user"]["id"];

    // Count how many works the user already has
    $stmt = $pdo->prepare("SELECT COUNT(*) FROM Work WHERE owner_id = ?");
    $stmt->bindValue(1, $userId);
    $stmt->execute();
    $workCount = $stmt->fetchColumn();

    if ($workCount >= MAX_WORKS) {
        http_response_code(403);
        echo json_encode(
            ["error" => "You have reached the maximum number of works (" . MAX_WORKS . ")."]
        );
        exit;
    }

    $pdo->beginTransaction();

    $stmt = $pdo->prepare("INSERT INTO Work (owner_id, name, classes) VALUES (?, ?, ?)");
    $stmt->bindValue(1, $userId);
    $stmt->bindValue(2, $workName);
    $stmt->bindValue(3, json_encode($classes));
    $stmt->execute();

    $workId = $pdo->lastInsertId();

    // The new work directory
    $workFolderName = bin2hex(random_bytes(16));
    $workFolderUrl = UPLOAD_URL . "/" . $userId . "/" . $workFolderName;
    $workFolderDir = UPLOAD_DIR . "/" . $userId . "/" . $workFolderName;
    if (!mkdir($workDirPath, 0755, true)) {
        throw new Exception("Failed to create directory: $workDirPath");
    }

    $stmt = $pdo->prepare(
        "INSERT INTO Image (work_id, filename, path, upload_order, width, height)
        VALUES (?, ?, ?, ?, ?, ?)"
    );

    // Save the image to a permanent location on the server
    foreach ($images as $image) {
        $extension = $image["extension"];
        $randomFileName = bin2hex(random_bytes(16)) . "." . $extension;
        $path = $workDirPath . "/" . $randomFileName;

        if (move_uploaded_file($image["tmp_name"], $path)) {
            $stmt->execute([
                $workId,
                $image["name"],
                $path,
                $image["upload_order"],
                $image["width"],
                $image["height"]
            ]);
        } else {
            throw new Exception("Error while saving: " . $image["name"]);
        }
    }

    $pdo->commit();

    echo json_encode(["success" => true, "work_id" => $workId]);
    exit;
    

} catch (PDOException $e) {
    $error_message = "DB error: " . $e->getMessage();
    error_log($error_message);

} catch (Exception $e) {
    $error_message = "File system error: " . $e->getMessage();
    error_log($error_message);

} catch (Throwable $e) {
    // There was an error in the database or filesystem
    // either way we have to undo the changes

    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }

    if (isset($workDirPath) && is_dir($workDirPath)) {
        deleteDirectory($workDirPath);
    }

    http_response_code(500);
    echo json_encode(["error" => "An error occurred while creating the work. Try again later."]);

    if (!isset($error_message)) {
        // The error wasn't from the DB or filesystem
        error_log("Critical error in create-work.php: " . $e->getMessage());
    }
}
    
    