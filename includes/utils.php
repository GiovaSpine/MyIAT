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