<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
require_once "../includes/utils.php";
session_start();

header("Content-Type: application/json");

function validateClasses($classesInput) {

    if (empty($classesInput) || !is_array($classesInput)) {
        return [false, "At least one class is required."];
    }

    if (count($classesInput) > MAX_CLASSES) {
        return [false, "You can have at most " . MAX_CLASSES . " classes."];
    }

    // The new class array built from classesInput
    $classes = [];

    $usedIds = [];
    $usedNames = [];
    foreach ($classesInput as $class) {
        // Every class must contain an ID and a name.
        if (
            !is_array($class) ||
            !isset($class["id"]) ||
            !isset($class["name"]) ||
            !isset($class["color"])
        ) {
            return [false, "Invalid class data."];
        }

        // Check that the ID is a valid integer.
        if (!is_string($class["id"]) || !ctype_digit($class["id"])) {
            return [false, "Invalid class ID."];
        }
        $classId = (int)$class["id"];

        // Check that the ID is within the allowed range.
        if ($classId < MIN_CLASS_ID || $classId > MAX_CLASS_ID) {
            return [false, "Class ID must be between ".MIN_CLASS_ID." and ".MAX_CLASS_ID."."];
        }

        if (!is_string($class["name"])) {
            return [false, "Invalid class name."];
        }
        $className = $class["name"];

        // Check the class name.
        if (!preg_match(CLASS_NAME_PATTERN, $className)) {
            return [false, "Invalid class name."];
        }

        // Check for duplicate class names and ids.
        if (in_array($classId, $usedIds, true)) {
            return [false, "Class ID: $classId has been used more than once."];
        }
        if (in_array($className, $usedNames, true)) {
            return [false, "Class name: $className has been used more than once."];
        }

        $usedIds[] = $classId;
        $usedNames[] = $className;

        // Check the class color
        if (!is_string($class["color"]) || !preg_match(HEX_COLOR_PATTERN, $class["color"])) {
            return [false, "Invalid class color."];
        }
        $classColor = hexToRgbString($class["color"]);

        $classes[] = [
            "id" => $classId,
            "name" => $className,
            "color" => $classColor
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

        if ($files["error"][$i] !== UPLOAD_ERR_OK) {
            return [false, "An error occurred while uploading '" . $fileName . "'."];
        }

        if (!is_string($fileName) || !preg_match(FILENAME_PATTERN, $fileName)) {
            return [false, "Invalid filename: '" . $fileName . "'."];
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

        // Verify that PHP can actually read it as an image, and retrieve width and height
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

// ============================================================================

if (!isset($_SESSION["user"])) {
    errorResponse(401);
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    errorResponse(405);
}

$workName = $_POST["work_name"] ?? "";
if (!is_string($workName) || !preg_match(WORK_NAME_PATTERN, $workName)) {
    errorResponse(400, "Invalid work name.");
}

// "classes" is an array formed by array elements in the form: [id, name, color]
[$valid, $result] = validateClasses($_POST["classes"] ?? null);
if (!$valid) errorResponse(400, $result);
$classes = $result;

// "images" is an array of images
[$valid, $result] = validateImages($_FILES["work_images"] ?? null);
if (!$valid) errorResponse(400, $result);
$images = $result;

$userId = $_SESSION["user"]["id"];

try {
    $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    // Count how many works the user already has
    $stmt = $pdo->prepare("SELECT COUNT(*) FROM Work WHERE owner_id = ?");
    $stmt->bindValue(1, $userId);
    $stmt->execute();
    $workCount = $stmt->fetchColumn();
    if ($workCount >= MAX_WORKS) {
        errorResponse(403, "You have reached the maximum number of works (" . MAX_WORKS . ").");
    }

    // Check if the name is already used
    $stmt = $pdo->prepare("SELECT id FROM Work WHERE name = ? AND owner_id = ?");
    $stmt->bindValue(1, $workName);
    $stmt->bindValue(2, $userId);
    $stmt->execute();
    $existingWork = $stmt->fetch(PDO::FETCH_ASSOC);
    if ($existingWork) {
        errorResponse(403, "The work name \"$workName\" was already used.");
    }

    $pdo->beginTransaction();

    $stmt = $pdo->prepare("
        INSERT INTO Work (owner_id, name, classes, number_of_images)
        VALUES (?, ?, ?, ?)
    ");
    $stmt->bindValue(1, $userId);
    $stmt->bindValue(2, $workName);
    $stmt->bindValue(3, json_encode($classes));
    $stmt->bindValue(4, count($images));
    $stmt->execute();

    $workId = $pdo->lastInsertId();

    // The new work directory
    $relativeWorkPath = getRelativeWorkPath($userId, $workId);
    $absoluteWorkPath = getAbsoluteWorkPath($relativeWorkPath);

    if (!mkdir($absoluteWorkPath, 0755, true)) {
        throw new RuntimeException("Failed to create directory: $absoluteWorkPath");
    }

    $stmt = $pdo->prepare("
        INSERT INTO Image (work_id, filename, path, upload_order, width, height)
        VALUES (?, ?, ?, ?, ?, ?)
    ");

    foreach ($images as $image) {
        $extension = $image["extension"];
        $randomImageName = bin2hex(random_bytes(16)) . "." . $extension;
        
        if (move_uploaded_file($image["tmp_name"], "$absoluteWorkPath/$randomImageName")) {
            $stmt->execute([
                $workId,
                $image["name"],
                "$relativeWorkPath/$randomImageName",
                $image["upload_order"],
                $image["width"],
                $image["height"]
            ]);
        } else {
            throw new RuntimeException("Error while saving: " . $image["name"]);
        }
    }

    $pdo->commit();

    echo json_encode(["work_id" => $workId]);
    exit;
    
} catch (Throwable $e) {
    // There was an error in the database or filesystem
    // either way we have to undo the changes

    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }

    // The database doesn't reference the work directory anymore, so we can delete it,
    // and if that's not possible save it in the pending cleanup log.
    if (isset($relativeWorkPath)) {
        deleteWorkDirectoryOrRegister($relativeWorkPath, "create-work filesystem rollback");
    }

    if ($e instanceof PDOException) {
        my_error_log("DB error in create-work.php: " . $e->getMessage());
    } elseif ($e instanceof RuntimeException) {
        my_error_log("File system error in create-work.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in create-work.php: " . $e->getMessage());
    }

    errorResponse(500, "An error occurred while creating the work. Try again later.");
}
    