<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
require_once "../includes/utils.php";
session_start();


if (!isset($_SESSION["user"])) {
    errorResponse(401);
}

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    errorResponse(405);
}

$workId = $_GET["work_id"] ?? null;
if (!isValidIdFormat($workId)) {
    errorResponse(400);
}

$format = $_GET["format"] ?? null;
if (!is_string($format) || !in_array($format, EXPORT_FORMATS, true)) {
    errorResponse(400, "Invalid export format.");
}

function getBoundingBoxes($image) {
    /*
    Returns the bounding boxes of the image as [classId, xMin, yMin, xMax, yMax].
    An image without annotation has no bounding boxes.
    */
    if ($image["annotation"] === null) {
        return [];
    }
    $annotation = json_decode($image["annotation"], true);

    $boxes = [];
    foreach ($annotation["boundingBoxes"] as $box) {
        // x1 (y1) can be greater than x2 (y2), depending on how the box was drawn
        $boxes[] = [
            $box["classObj"]["id"],
            min($box["x1"], $box["x2"]),
            min($box["y1"], $box["y2"]),
            max($box["x1"], $box["x2"]),
            max($box["y1"], $box["y2"])
        ];
    }
    return $boxes;
}


function toYolo($classes, $images) {
    /*
    Returns the files of the YOLO format as [filename => content], with 2 types of content:
        - labels/image_name.txt, where each row rapresents a bounding box in the format:
            (class_id x_center y_center width height) all normalized respect to the image dimensions
        - data.yaml with the class ids and names.
    */
    $files = [];

    foreach ($images as $image) {
        $width = (int)$image["width"];
        $height = (int)$image["height"];

        $lines = [];
        foreach (getBoundingBoxes($image) as [$classId, $xMin, $yMin, $xMax, $yMax]) {
            $lines[] = sprintf(
                "%d %.6f %.6f %.6f %.6f",
                $classId,
                (($xMin + $xMax) / 2) / $width,
                (($yMin + $yMax) / 2) / $height,
                ($xMax - $xMin) / $width,
                ($yMax - $yMin) / $height
            );
        }
        $name = pathinfo($image["filename"], PATHINFO_FILENAME);
        $files["labels/$name.txt"] = implode("\n", $lines);
    }

    // The ids chosen by the user are kept, even if they are not contiguous
    usort($classes, fn($a, $b) => $a["id"] <=> $b["id"]);
    $yaml = "names:\n";
    foreach ($classes as $class) {
        $yaml .= "  {$class["id"]}: {$class["name"]}\n";
    }
    $files["data.yaml"] = $yaml;

    return $files;
}


function toCoco($classes, $images) {
    /*
    Returns the files of the COCO format as [filename => content]:
        There is only one file content, annotations.json that containes all the annotations,
        with categories (classes), images and annotations.
        Each bounding box is rapresented as (left_x, upper_y, width, height),
        where left_x and upper_y are the coordinates of the top left corner
    */
    $cocoImages = [];
    $cocoAnnotations = [];

    $categories = [];
    foreach ($classes as $class) {
        $categories[] = [
            "id" => $class["id"],
            "name" => $class["name"]
        ];
    }
    
    $imageId = 1;
    $boundingBoxId = 1;
    foreach ($images as $image) {
        $cocoImages[] = [
            "id" => $imageId,
            "width" => (int)$image["width"],
            "height" => (int)$image["height"],
            "file_name" => $image["filename"]
        ];

        foreach (getBoundingBoxes($image) as [$classId, $xMin, $yMin, $xMax, $yMax]) {
            $width = $xMax - $xMin;
            $height = $yMax - $yMin;
            $cocoAnnotations[] = [
                "id" => $boundingBoxId,
                "image_id" => $imageId,
                "category_id" => $classId,
                "bbox" => [$xMin, $yMin, $width, $height],
                "area" => $width * $height,
            ];
            $boundingBoxId++;
        }
        $imageId++;
    }

    $coco = [
        "categories" => $categories,
        "images" => $cocoImages,
        "annotations" => $cocoAnnotations
    ];

    return ["annotations.json" => json_encode($coco, JSON_PRETTY_PRINT)];
}

$zipPath = null;

try {
    $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $stmt = $pdo->prepare("
        SELECT name, classes
        FROM Work
        WHERE id = ? AND owner_id = ?
    ");
    $stmt->bindValue(1, $workId);
    $stmt->bindValue(2, $_SESSION["user"]["id"]);
    $stmt->execute();
    $work = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$work) {
        // Work doesn't exists or does not belong to the user
        errorResponse(404, "Work not found.");
    }

    $stmt = $pdo->prepare("
        SELECT id, filename, width, height, annotation
        FROM Image
        WHERE work_id = ?
        ORDER BY upload_order ASC
    ");
    $stmt->bindValue(1, $workId);
    $stmt->execute();
    $images = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $classes = json_decode($work["classes"], true);

    $files = [];
    if ($format === "yolo") {
        $files = toYolo($classes, $images);
    } else if ($format === "coco") {
        $files = toCoco($classes, $images);
    }

    // Create the zip in a temporary file
    $zipPath = tempnam(sys_get_temp_dir(), "export");
    if ($zipPath === false) {
        throw new RuntimeException("Failed to create the temporary zip file");
    }

    $zip = new ZipArchive();
    $res = $zip->open($zipPath, ZipArchive::OVERWRITE);
    if ($res !== true) {
        throw new RuntimeException("Failed to open the zip file: $zipPath; code: $res");
    }
    foreach ($files as $filename => $content) {
        $zip->addFromString($filename, $content);
    }
    // All modifications are performed in memory and only written to disk when the close is called.
    // As a result, errors related to file system operations will surface at close time
    if (!$zip->close()) {
        throw new RuntimeException("Failed to write the zip file: $zipPath; code: $zip->status");
    }

    // If the archive contains no files, the file is completely removed by default
    $zipSize = filesize($zipPath);
    if ($zipSize === false) {
        throw new RuntimeException("Zip file missing: $zipPath");
    }
    
    header("Content-Type: application/zip");
    header("Content-Disposition: attachment; filename=\"{$work["name"]}_$format.zip\"");
    header("Content-Length: " . $zipSize);

    $bytesRead = readfile($zipPath);
    if ($bytesRead === false) {
        my_error_log("Failed to read the zip file: " . $zipPath);
    } else if ($bytesRead !== $zipSize) {
        my_error_log("Unable to send the whole zip: sent $bytesRead / $zipSize");
    }

    unlink($zipPath);
    exit;

} catch (Throwable $e) {
    if ($zipPath !== null && $zipPath !== false && file_exists($zipPath)) {
        unlink($zipPath);
    }

    if ($e instanceof PDOException) {
        my_error_log("DB error in export-work.php: " . $e->getMessage());
    } elseif ($e instanceof RuntimeException) {
        my_error_log("File system error in export-work.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in export-work.php: " . $e->getMessage());
    }

    errorResponse(500, "An error occurred while exporting the work. Try again later...");
}
