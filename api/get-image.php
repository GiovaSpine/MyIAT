<?php
session_start();

if (!isset($_SESSION['user'])) {
    http_response_code(401);
    exit;
}

$imageId = $_GET['id'];

$stmt = $pdo->prepare("
    SELECT path 
    FROM Image 
    JOIN Work ON Image.work_id = Work.id 
    WHERE Image.id = ? AND Work.owner_id = ?
");
$stmt->execute([$imageId, $_SESSION['user']['id']]);
$img = $stmt->fetch();

if (!$img) {
    // non è tuo, o non esiste: niente immagine
    http_response_code(403);
    exit;
}

// Solo ORA, dopo aver verificato che sei autorizzato, leggiamo il file vero
$percorsoReale = __DIR__ . "/../" . $img['path']; // qui dentro c'è il nome casuale
header("Content-Type: " . mime_content_type($percorsoReale));
readfile($percorsoReale);
?>