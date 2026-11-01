<?php
require_once "../config.php";


function hexToRgbString($hex) {
    /*
     * Converts a HEX string color to a RGB one.
     */

    if (!is_string($hex) || !preg_match(HEX_COLOR_PATTERN, $hex)) {
        my_error_log("hexToRgbString: color input not in the hex format");
        return "rgb(0, 0, 0)";
    }
    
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


function my_error_log($message) {
    /**
     * Appends the message, preceded by the current timestamp, to the ERRORS_LOG file.
     */
    $timestamp = date('Y-m-d H:i:s');
    error_log("[$timestamp] $message\n", 3, ERRORS_LOG);
}


function isValidIdFormat($id) {
    /**
     * Checks if the id is a string containing only digits and representing an integer >= 1.
     */
    return !empty($id) && is_string($id) && ctype_digit($id) && (int)$id >= 1;
}


function errorResponse($statusCode, $message=null) {
    /**
     * Sends a JSON error response in the form {"error": message} with the given
     * HTTP status code, and terminates the script.
     * If no message is given, a default one based on the status code is used.
     */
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
    /**
     * Deletes recursively a folder and its content.
     * Returns true if it was able to delete everything.
     */
    
    // unlink(filename) removes a file
    // rmdir(dirname) removes empty directories

    if (!file_exists($dir)) {
        return true;   // It doesn't exits (considered already deleted)
    }
    if (!is_dir($dir)) {
        return false;  // It's not a folder
    }

    // Get the array of files and directories from the directory
    $items = scandir($dir);
    if ($items === false) {
        my_error_log("deleteDirectory: can't read the content of $dir");
        return false;
    }

    $success = true;

    foreach ($items as $item) {
        // Ignore the special directory entries for the current and parent directories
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

    // If at least one element was not removed rmdir would fail, because it removes empty foldes
    if (!$success) {
        return false;
    }

    if (!rmdir($dir)) {
        my_error_log("deleteDirectory: can't delete folder $dir");
        return false;
    }

    return true;
}


function registerPendingCleanup($relativeWorkPath, $reason) {
    /**
     * Appends an entry to the pending cleanup log.
     * Each entry corresponds to a work that is not referenced by the database anymore,
     * but it could not be removed from the filesystem, so it must be deleted later.
     */
    $entry = json_encode([
        "time" => date('Y-m-d H:i:s'),
        "path" => $relativeWorkPath,
        "reason" => $reason
    ]);

    // LOCK_EX acquires an exclusive lock on the file while proceeding to the writing.
    if (file_put_contents(PENDING_WORK_CLEANUP_FILE, $entry."\n", FILE_APPEND | LOCK_EX) === false) {
        my_error_log(
            "PENDING_WORK_CLEANUP_FILE WRITE FAILED, manual cleanup required: " .
            "$relativeWorkPath ($reason)"
        );
    }
}


function deleteWorkDirectoryOrRegister($relativeWorkPath, $reason) {
    /**
     * Deletes the directory of a work that the database does not reference anymore.
     * If it can't be fully deleted the directory is saved in the PENDING_WORK_CLEANUP_FILE.
     * Returns true if the directory was deleted, and false otherwise.
     */
    $absoluteWorkPath = getAbsoluteWorkPath($relativeWorkPath);

    if (deleteDirectory($absoluteWorkPath)) {
        return true;
    }

    my_error_log("Failed to delete $absoluteWorkPath ($reason), registered for later cleanup.");
    registerPendingCleanup($relativeWorkPath, $reason);

    return false;
}

?>