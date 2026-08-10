<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
session_start();

header("Content-Type: application/json");  ???

function validateClasses($input) {
    if (!is_array($input) || empty($input)) {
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
            return [false, "Class ID $classId has been used more than once."];
        }

        $usedIds[] = $classId;

        $classes[] = [
            "id" => $classId,
            "name" => $className
        ];
    }

    return [true, $classes];
}

function validateImages($files)
{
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

    foreach ($files as $fileKey => $fileArray) {
        $fileName = $fileArray["name"];

        if ($fileArray["error"] !== UPLOAD_ERR_OK) {
            return [false, "An error occurred while uploading " . $fileName . "."];
        }

        if ($fileArray["size"] > MAX_IMAGE_SIZE) {
            return [false, "Image '" . $fileName . "' is too large."];
        }

        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mimeType = $finfo->file($fileArray["tmp_name"]);
        $extension = strtolower(pathinfo($fileArray["name"], PATHINFO_EXTENSION));

        if (!in_array($mimeType, VALID_MIME_TYPES) || !in_array($extension, VALID_EXTENSIONS)) {
            return [false, "Invalid image type for '" . $fileName . "'."];
        }

        // Verify that PHP can actually read it as an image.
        $imageInfo = getimagesize($fileArray["tmp_name"]);

        if ($imageInfo === false) {
            return [false, "'" . $fileName . "' is not a valid image."];
        }

        $images[] = [
            "tmp_name" => $fileArray["tmp_name"],
            "name" => $fileArray["name"],
            "size" => $fileArray["size"],
            "mime_type" => $mimeType,
            "width" => $imageInfo["width"],
            "height" => $imageInfo["height"]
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
$classesInput = $_POST["classes"] ?? null;
[$valid, $result] = validateClasses($classesInput);
if (!$valid) {
    http_response_code(400);
    echo json_encode(["error" => $result]);
    exit;
}
$classes = $result;

// images....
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


    $stmt = $pdo->prepare("INSERT INTO Work (owner_id, name, classes) VALUES (?, ?, ?)");
    $stmt->bindValue(1, $userId);
    $stmt->bindValue(2, $workName);
    $stmt->bindValue(3, json_encode($classes));
    $stmt->execute();

    $workId = $pdo->lastInsertId();

    // TODO: gestione upload immagini (prossimo passo)

    echo json_encode(["success" => true, "work_id" => $workId]);

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["error" => "An error occurred. Try later..."]);
    error_log("error DB in create-work.php: " . $e->getMessage());
}