<?php


function my_error_log($msg) {
    error_log($msg . "\n", 3, __DIR__ . '/../logs/errors.log');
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


