<?php


function my_error_log($message) {
    $timestamp = date('Y-m-d H:i:s');
    error_log("[$timestamp] $message\n", 3, __DIR__ . '/../logs/errors.log');
}

function isValidIdFormat($id) {
    return !empty($id) && is_string($id) && ctype_digit($id) && (int)$id >= 1;
}

function errorResponse($statusCode, $message=null) {
    if ($message === null) {
        $message = match ($statusCode) {
            400 => "Bad request.",
            401 => "Unauthorized.",
            403 => "Forbidden.",
            404 => "Not found.",
            405 => "Method not allowed.",
            500 => "Internal server error.",
            default => "Unknown error."
        };
    }

    header('Content-Type: application/json; charset=utf-8');
    http_response_code($statusCode);

    echo json_encode(["error" => $message]);
    exit;
}


function deleteDirectory($dir) {
    /*
    Deletes recursively a folder and its content.
    Returns true only if it was able to delete everything.
    */
    if (!file_exists($dir)) {
        return true;   // It doesn't exits (considered already deleted)
    }

    if (!is_dir($dir)) {
        return false;  // It's not a folder
    }

    // Scan the content of the folder
    $items = scandir($dir);
    if ($items === false) {
        my_error_log("deleteDirectory: can't read the content of $dir");
        return false;
    }

    $success = true;

    foreach ($items as $item) {
        if ($item === '.' || $item === '..') {
            continue;
        }

        $path = $dir . DIRECTORY_SEPARATOR . $item;

        if (is_dir($path)) {
            // If a subfolder fails, the whole operation fails
            if (!deleteDirectory($path)) {
                $success = false;
            }
        } else {
            if (!unlink($path)) {
                my_error_log("deleteDirectory: can't delete file $path");
                $success = false;
            }
        }
    }

    // If at least one element was not removed rmdir would fail 
    if (!$success) {
        return false;
    }

    if (!rmdir($dir)) {
        my_error_log("deleteDirectory: can't delete folder $dir");
        return false;
    }

    return true;
}


function copyDirectory($source, $destination) {
    /*
    Copies recursively the content of $source into $destination.
    $destination is created if it doesn't already exist.
    Returns true only if the whole content was copied successfully.
    */
    if (!is_dir($source)) {
        my_error_log("copyDirectory: source is not a folder: $source");
        return false;
    }

    if (!is_dir($destination)) {
        if (!mkdir($destination, 0755, true)) {
            my_error_log("copyDirectory: can't create destination folder $destination");
            return false;
        }
    }

    $items = scandir($source);
    if ($items === false) {
        my_error_log("copyDirectory: can't read the content of $source");
        return false;
    }

    $success = true;

    foreach ($items as $item) {
        if ($item === '.' || $item === '..') {
            continue;
        }

        $sourcePath = $source . DIRECTORY_SEPARATOR . $item;
        $destinationPath = $destination . DIRECTORY_SEPARATOR . $item;

        if (is_dir($sourcePath)) {
            // Recursion for subfolders
            if (!copyDirectory($sourcePath, $destinationPath)) {
                $success = false;
            }
        } else {
            if (!copy($sourcePath, $destinationPath)) {
                my_error_log("copyDirectory: can't copy file $sourcePath to $destinationPath");
                $success = false;
            }
        }
    }

    return $success;
}


function hexToRgbString($hex) {
    /*
     * Converts a HEX string color to a RGB one.
     */
    // Remove the initial #
    $hexDigits = substr($hex, 1);

    if (strlen($hexDigits) === 3) {
        // The shortened ABC format --> AABBCC
        $r = hexdec($hexDigits[0] . $hexDigits[0]);
        $g = hexdec($hexDigits[1] . $hexDigits[1]);
        $b = hexdec($hexDigits[2] . $hexDigits[2]);
    } else {
        // The normal ABCDEF format
        $r = hexdec($hexDigits[0] . $hexDigits[1]);
        $g = hexdec($hexDigits[2] . $hexDigits[3]);
        $b = hexdec($hexDigits[4] . $hexDigits[5]);
    }
    return "rgb($r, $g, $b)";
}

?>