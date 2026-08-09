<?php

$projectRoot = realpath(__DIR__);
$documentRoot = realpath($_SERVER['DOCUMENT_ROOT']);

$baseUrl = str_replace($documentRoot, '', $projectRoot);

// Trasforma \ in / per l'URL
$baseUrl = str_replace(DIRECTORY_SEPARATOR, '/', $baseUrl);

// Rimuove eventuali slash finali
$baseUrl = rtrim($baseUrl, '/');

define('BASE_URL', $baseUrl);

?>