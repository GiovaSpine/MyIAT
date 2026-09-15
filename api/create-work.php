<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
require_once "../includes/utils.php";
session_start();

header("Content-Type: application/json");

// colors to assign to each class
$colors = [
    'rgb(255, 99, 71)',
    'rgb(255, 165, 0)',
    'rgb(255, 215, 0)',
    'rgb(173, 255, 47)',
    'rgb(50, 205, 50)',
    'rgb(0, 255, 127)',
    'rgb(0, 255, 255)',
    'rgb(70, 130, 180)',
    'rgb(100, 149, 237)',
    'rgb(138, 43, 226)',
    'rgb(255, 20, 147)',
    'rgb(255, 105, 180)',
    'rgb(255, 69, 0)',
    'rgb(255, 140, 0)',
    'rgb(0, 206, 209)',
    'rgb(0, 191, 255)',
    'rgb(147, 112, 219)',
    'rgb(123, 104, 238)',
    'rgb(255, 182, 193)',
    'rgb(255, 228, 181)',
];
shuffle($colors);

function validateClasses($input) {
    global $colors;

    if (empty($input) || !is_array($input)) {
        return [false, "At least one class is required."];
    }

    if (count($input) > MAX_CLASSES) {
        return [false, "You can have at most " . MAX_CLASSES . " classes."];
    }

    $classes = [];
    $usedIds = [];
    $usedNames = [];

    foreach ($input as $class) {
        // Every class must contain an ID and a name.
        if (!is_array($class) || !isset($class["id"]) || !isset($class["name"])) {
            return [false, "Invalid class data."];
        }

        // Check that the ID is a valid integer.
        if (
            (empty($class["id"]) && $class["id"] !== "0") ||
            !is_string($class["id"]) ||
            !ctype_digit($class["id"])
        ) {
            return [false, "Invalid class ID."];
        }
        $classId = (int)$class["id"];

        // Check that the ID is within the allowed range.
        if ($classId < MIN_ID || $classId > MAX_ID) {
            return [false, "Class ID must be between " . MIN_ID . " and " . MAX_ID . "."];
        }

        if (!is_string($class["name"])) {
            return [false, "Invalid class name."];
        }
        $className = $class["name"];

        // Check the class name.
        if (!preg_match(CLASS_NAME_PATTERN, $className)) {
            return [false, "Invalid class name."];
        }

        // Check for duplicate IDs.
        if (in_array($classId, $usedIds, true)) {
            return [false, "Class ID: $classId has been used more than once."];
        }

        // Check for duplicate class names.
        if (in_array($className, $usedNames, true)) {
            return [false, "Class name: $className has been used more than once."];
        }

        $usedIds[] = $classId;
        $usedNames[] = $className;

        $classes[] = [
            "id" => $classId,
            "name" => $className,
            "color" => array_pop($colors)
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

if (isset($_POST["work_name"]) && is_string($_POST["work_name"])) {
    $workName = $_POST["work_name"];
} else {
    $workName = "";
}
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
        http_response_code(403);
        echo json_encode(
            ["error" => "You have reached the maximum number of works (" . MAX_WORKS . ")."]
        );
        exit;
    }

    // Check if the name is already used
    $stmt = $pdo->prepare("SELECT id FROM Work WHERE name = ? AND owner_id = ?");
    $stmt->bindValue(1, $workName);
    $stmt->bindValue(2, $userId);
    $stmt->execute();
    $existingWork = $stmt->fetch(PDO::FETCH_ASSOC);
    if ($existingWork) {
        http_response_code(403);
        echo json_encode(["error" => "The work name \"$workName\" was already used."]);
        exit;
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
    // it's a relative path from the "uploads" folder
    $workRelativePath = "user_$userId/work_$workId";
    $workAbsolutePath = UPLOAD_DIR . "/" . $workRelativePath;
    if (!mkdir($workAbsolutePath, 0755, true)) {
        throw new RuntimeException("Failed to create directory: $workAbsolutePath");
    }

    $stmt = $pdo->prepare("
        INSERT INTO Image (work_id, filename, path, upload_order, width, height)
        VALUES (?, ?, ?, ?, ?, ?)
    ");

    foreach ($images as $image) {
        $extension = $image["extension"];
        $randomImageName = bin2hex(random_bytes(16)) . "." . $extension;
        
        if (move_uploaded_file($image["tmp_name"], "$workAbsolutePath/$randomImageName")) {
            $stmt->execute([
                $workId,
                $image["name"],
                "$workRelativePath/$randomImageName",
                $image["upload_order"],
                $image["width"],
                $image["height"]
            ]);
        } else {
            throw new RuntimeException("Error while saving: " . $image["name"]);
        }
    }

    $pdo->commit();

    echo json_encode(["success" => true, "work_id" => $workId]);
    exit;
    
} catch (Throwable $e) {
    // There was an error in the database or filesystem
    // either way we have to undo the changes

    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }

    if (isset($workAbsolutePath) && is_dir($workAbsolutePath)) {
        if (!deleteDirectory($workAbsolutePath)) {
            my_error_log("Failed to clean up directory: $workAbsolutePath");
        }
    }

    if ($e instanceof PDOException) {
        my_error_log("DB error in create-work.php: " . $e->getMessage());
    } elseif ($e instanceof RuntimeException) {
        my_error_log("File system error in create-work.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in create-work.php: " . $e->getMessage());
    }

    http_response_code(500);
    echo json_encode(["error" => "An error occurred while creating the work. Try again later."]);
    exit;
}
    