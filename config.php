<?php
// To remove
ini_set('display_errors', 1);
error_reporting(E_ALL);


// Find the BASE_URL of the project
$projectRoot = realpath(__DIR__);
$documentRoot = realpath($_SERVER['DOCUMENT_ROOT']);

$baseUrl = str_replace($documentRoot, '', $projectRoot);

// Change \ to / fot the URL, if the app runs on Windows
$baseUrl = str_replace(DIRECTORY_SEPARATOR, '/', $baseUrl);

// Remove ending /
$baseUrl = rtrim($baseUrl, '/');

define('BASE_URL', $baseUrl);


// Regular Expressions for validation
define("USERNAME_MIN_LENGTH", 3);
define("USERNAME_MAX_LENGTH", 20);
define("USERNAME_PATTERN", '/^\w{3,20}$/');

define("PASSWORD_MIN_LENGTH", 8);
define("PASSWORD_MAX_LENGTH", 64);
define('PASSWORD_PATTERN', '/^.{8,64}$/');


define('CLASS_NAME_PATTERN', '/^\w{1,20}$/');
define('WORK_NAME_PATTERN', '/^.{1,30}$/')
?>