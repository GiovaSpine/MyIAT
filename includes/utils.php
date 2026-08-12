<?php
function deleteDirectory($dir) {
    if (!file_exists($dir)) {
        return true;  // It doesn't exits (considered already deleted)
    }

    if (!is_dir($dir)) {
        return false;  // It's not a folder
    }

    // Scan the content of the folder
    $items = scandir($dir);
    foreach ($items as $item) {
        if ($item === '.' || $item === '..') {
            continue;
        }

        $path = $dir . DIRECTORY_SEPARATOR . $item;

        if (is_dir($path)) {
            // Recursion for subfolders
            deleteDirectory($path);
        } else {
            // Delete file
            unlink($path);
        }
    }

    // Delete empty folders
    return rmdir($dir);
}

