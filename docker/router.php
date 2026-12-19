<?php
/**
 * Router for PHP's built-in web server, used only by the Docker image.
 *
 * The built-in server would serve every file under the document root, so this
 * blocks folders that must not be reachable from the browser. In particular,
 * uploaded images must be served only by api/get-image.php, which checks that
 * the image belongs to the logged-in user.
 */

$root = realpath($_SERVER["DOCUMENT_ROOT"]);
$path = rawurldecode(parse_url($_SERVER["REQUEST_URI"], PHP_URL_PATH) ?? "/");

// realpath resolves "..", "." and repeated slashes, so they can't be used to get around the check
$file = realpath($root . $path);

if ($file !== false && str_starts_with($file, $root)) {
    $relative = ltrim(substr($file, strlen($root)), "/");
    $topLevel = explode("/", $relative)[0];

    $blocked = ["uploads", "logs", "sql", "includes", "docker", "config.php"];
    if (in_array($topLevel, $blocked, true)) {
        http_response_code(404);
        exit;
    }
}

// Let the built-in server handle the request normally
return false;
