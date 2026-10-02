<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
require_once "../includes/utils.php";
session_start();

if (!isset($_SESSION["user"])) {
    header("Location: login.php");
    exit;
}

$workId = $_GET["work_id"] ?? null;
if (!isValidIdFormat($workId)) {
    http_response_code(400);
    exit("Invalid work id.");
}
$workId = (int)$workId;

$workName = "";

// Check if the work exists and belongs to the user
try {
    $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $stmt = $pdo->prepare("
        SELECT name
        FROM Work
        WHERE id = ? AND owner_id = ?
    ");
    $stmt->bindValue(1, $workId);
    $stmt->bindValue(2, $_SESSION["user"]["id"]);
    $stmt->execute();
    $work = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$work) {
        http_response_code(404);
        exit("Work not found.");
    }

    $workName = htmlspecialchars($work["name"]);

} catch (PDOException $e) {
    my_error_log("DB error in export-work.php: " . $e->getMessage());
    http_response_code(500);
    exit("An error occurred. Try again later...");
}

?>

<!DOCTYPE html>
<html lang="en">
    <head>
        <title>Export Work</title>
        <?php require "../includes/common-head.php" ?>
        <link rel="stylesheet" href="../css/export.css">
        <link rel="stylesheet" href="../css/pattern.css">
        <script type="module" src="../js/export.js"></script>
    </head>

    <body>
        <?php require "../includes/header.php" ?>

        <main data-work-id="<?= $workId ?>" data-work-name="<?= $workName ?>">
            <h1>Export</h1>

            <form id="export-form">
                <fieldset class="pattern-sheet">
                    <span>Name: <strong> <?= $workName ?> </strong></span>

                    <div class="export-field">
                        <label for="export-format">Export format:</label>
                        <select id="export-format" name="format">
                            <option value="yolo">YOLO</option>
                            <option value="coco">COCO</option>
                        </select>
                    </div>

                    <div id="export-submit-buttons">
                        <a href="./works.php" id="cancel-export">Cancel</a>
                        <button type="submit" id="export-submit-button">Export</button>
                    </div>
                </fieldset>

                <span id="export-message"></span>
            </form>
        </main>

        <?php require "../includes/footer.php" ?>
    </body>
</html>
