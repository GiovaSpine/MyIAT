<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
require_once "../includes/utils.php";
session_start();

if (!isset($_SESSION['user'])) {
    errorResponse(401);
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    errorResponse(405);
}

$imageId = $_POST["image_id"] ?? null;;
if (!isValidIdFormat($imageId)) {
    errorResponse(400);
}
$imageId = (int)$imageId;

$annotation = $_POST["annotation"] ?? null;
if (empty($annotation) || !is_string($annotation)) {
    errorResponse(400);
}
if (strlen($annotation) > MAX_ANNOTATION_SIZE) {
    errorResponse(400, "Annotation too large.");
}
try {
    $annotation = json_decode($annotation, true, 16, JSON_THROW_ON_ERROR);
} catch (JsonException $e) {
    errorResponse(400, "Invalid JSON.");
}


function assertOnlyKeys($array, $allowedKeys, $context) {
    /*
    Throws error if $array contains any key not in $allowedKeys.
    */
    $extraKeys = array_diff(array_keys($array), $allowedKeys);
    if (!empty($extraKeys)) {
        throw new InvalidArgumentException("$context has unexpected keys");
    }
}

function validateAnnotation($annotation, $classes, $width, $height, $upload_order) {
    /*
    Throws error if $annotation is not the correct format.
    */
    global $imageId;

    if (!is_array($annotation)) {
        throw new InvalidArgumentException("annotation must be an associative array.");
    }

    assertOnlyKeys($annotation, ANNOTATION_KEYS, "Annotation");

    $isNumber = function ($value) {
        return (is_int($value) || is_float($value)) && is_finite($value);
    };

    // Image id and index
    if (
        !isset($annotation["imageId"]) ||
        !is_int($annotation["imageId"]) ||
        $annotation["imageId"] !== $imageId
    ) {
        throw new InvalidArgumentException("invalid imageId");
    }

    if (
        !isset($annotation["imageIndex"]) ||
        !is_int($annotation["imageIndex"]) ||
        $annotation["imageIndex"] !== $upload_order
    ) {
        throw new InvalidArgumentException("invalid imageIndex");
    }

    if (!isset($annotation["canvasImage"]) || !is_array($annotation["canvasImage"])) {
        throw new InvalidArgumentException("invalid canvasImage");
    }

    // Canvas Image
    $canvasImage = $annotation["canvasImage"];
    assertOnlyKeys($canvasImage, CANVAS_IMAGE_KEYS, "Canvas image");
    if (
        !isset($canvasImage["imageId"]) ||
        !is_int($canvasImage["imageId"]) ||
        $canvasImage["imageId"] !== $imageId
    ) {
        throw new InvalidArgumentException("invalid canvasImage.imageId");
    }
    foreach (["x", "y", "scale"] as $field) {
        if (!isset($canvasImage[$field]) || !$isNumber($canvasImage[$field])) {
            throw new InvalidArgumentException("invalid canvasImage.$field");
        }
    }
    if ($canvasImage["scale"] < MIN_IMAGE_SCALE || $canvasImage["scale"] > MAX_IMAGE_SCALE) {
        throw new InvalidArgumentException("invalid canvasImage.scale");
    }

    // Bounding box id and bounding boxes
    if (
        !isset($annotation["boundingBoxId"]) ||
        !is_int($annotation["boundingBoxId"]) ||
        $annotation["boundingBoxId"] < 0
    ) {
        throw new InvalidArgumentException("invalid boundingBoxId");
    }
    if (
        !isset($annotation["boundingBoxes"]) ||
        !is_array($annotation["boundingBoxes"]) ||
        count($annotation["boundingBoxes"]) > MAX_BOUNDING_BOXES
    ) {
        throw new InvalidArgumentException("invalid boundingBoxes");
    }

    // Bounding Boxes
    foreach ($annotation["boundingBoxes"] as $box) {
        if (!is_array($box)) {
            throw new InvalidArgumentException("invalid boundingBox");
        }

        assertOnlyKeys($box, BOUNDING_BOX_KEYS, "Bounding box");

        // x1, y1, x2, y2
        foreach (["x1", "x2"] as $field) {
            if (
                !isset($box[$field]) ||
                !$isNumber($box[$field]) ||
                $box[$field] < 0 ||
                $box[$field] > $width
            ) {
                throw new InvalidArgumentException("invalid boundingBox.$field");
            }
        }
        foreach (["y1", "y2"] as $field) {
            if (
                !isset($box[$field]) ||
                !$isNumber($box[$field]) ||
                $box[$field] < 0 ||
                $box[$field] > $height
            ) {
                throw new InvalidArgumentException("invalid boundingBox.$field");
            }
        }
        if (!isset($box["id"]) || !is_int($box["id"]) || $box["id"] > $annotation["boundingBoxId"]) {
            throw new InvalidArgumentException("invalid boundingBox.id");
        }

        // Class
        if (!isset($box["classObj"]) || !is_array($box["classObj"])) {
            throw new InvalidArgumentException("invalid classObj");
        }

        $classObj = $box["classObj"];
        assertOnlyKeys($classObj, CLASS_KEYS, "Class");

        if (!isset($classObj["id"]) || !is_int($classObj["id"])) {
            throw new InvalidArgumentException("invalid classObj.id");
        }
        $validClass = null;
        foreach ($classes as $class) {
            if ($class["id"] === $classObj["id"]) {
                $validClass = $class;
                break;
            }
        }
        if ($validClass === null) {
            throw new InvalidArgumentException("invalid classObj.id");
        }
        if (!isset($classObj["name"]) || $classObj["name"] !== $validClass["name"]) {
            throw new InvalidArgumentException("invalid classObj.name");
        }
        if (!isset($classObj["color"]) || $classObj["color"] !== $validClass["color"]) {
            throw new InvalidArgumentException("invalid classObj.color");
        }
        // Hide
        if (!isset($box["hide"]) || !is_bool($box["hide"])) {
            throw new InvalidArgumentException("invalid boundingBox.hide");
        }
    }
    // Canvas dimension
    if (
        !isset($annotation["canvasDim"]) ||
        !is_array($annotation["canvasDim"]) ||
        count($annotation["canvasDim"]) !== 2 ||
        !is_int($annotation["canvasDim"][0]) ||
        !is_int($annotation["canvasDim"][1])
    ) {
        throw new InvalidArgumentException("invalid canvasDim");
    }
}


try {
    $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $stmt = $pdo->prepare("
        SELECT width, height, upload_order, classes
        FROM Image
        JOIN Work ON Image.work_id = Work.id
        WHERE Image.id = ? AND Work.owner_id = ?
    ");
    $stmt->bindValue(1, $imageId);
    $stmt->bindValue(2, $_SESSION['user']['id']);
    $stmt->execute();
    $image = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$image) {
        errorResponse(404);
    }

    try {
        validateAnnotation(
            $annotation,
            json_decode($image["classes"], true),
            (int)$image["width"],
            (int)$image["height"],
            (int)$image["upload_order"]
        );
    } catch (InvalidArgumentException $e) {
        errorResponse(422, $e->getMessage());
    }

    $stmt = $pdo->prepare("
        UPDATE Image
        SET annotation = ?
        WHERE id = ?
    ");
    $stmt->bindValue(1, json_encode($annotation));
    $stmt->bindValue(2, $imageId);
    $stmt->execute();

    http_response_code(204);
    exit;

} catch (Throwable $e) {
    if ($e instanceof PDOException) {
        my_error_log("DB error in save-annotation.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in save-annotation.php: " . $e->getMessage());
    }
    errorResponse(500, "An error occurred while saving the annotation. Try again later...");
}