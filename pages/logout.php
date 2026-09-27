<?php
session_start();

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    exit;
}

if (isset($_SESSION["user"])) {
    session_unset();
    session_destroy();
}

header("Location: ../pages/login.php");
exit;
?>