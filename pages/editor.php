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

// The user can't edit more works at the same time
$workConflict = false;
if (!isset($_SESSION["currently_working_on"])) {
    // Check if the work exists and belongs to the user
    try {
        $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

        $stmt = $pdo->prepare("
            SELECT id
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
    } catch (PDOException $e) {
        my_error_log("DB error in editor.php: " . $e->getMessage());
        http_response_code(500);
        exit("An error occurred. Try again later...");
    }

    $_SESSION["currently_working_on"] = $workId;

} elseif ($_SESSION["currently_working_on"] !== $workId) {
    http_response_code(409);
    $workConflict = true;
}

?>

<!DOCTYPE html>
<html lang="en">
    <head>
        <title>Editor</title>
        <?php require "../includes/common-head.php" ?>
        <link rel="stylesheet" href="../css/editor.css">
        <?php if (!$workConflict): ?><script type="module" src="../js/editor/editor.js"></script><?php endif; ?>
    </head>

    <body>
        <?php require "../includes/header.php" ?>

        <main data-work-id="<?= htmlspecialchars($workId) ?>">

            <?php if (!$workConflict) { ?>
                <div id="editor-topbar">
                    <div id="left-topbar-buttons">
                        <button type="button" id="quit">
                            <img src="../images/icons/quit.svg" alt="Quit">
                            <span>Quit</span>
                        </button>

                        <button type="button" id="save">
                            <img src="../images/icons/save.svg" alt="Save">
                            <span>Save</span>
                        </button>

                        <span id="saving-message">
                        </span>
                    </div>
                    

                    <nav id="navigation-topbar">
                        <button id="prev-image" type="button">
                            <img src="../images/icons/left-arrow.svg" alt="Previous image">
                        </button>

                        <input id="image-index" type="number">

                        <span id="image-count">/ </span>

                        <button id="next-image" type="button">
                            <img src="../images/icons/right-arrow.svg" alt="Next image;">
                        </button>

                        <span id="image-name">
                    </nav>
                    

                    <button type="button" id="reset-view">
                        <img src="../images/icons/reset-view.svg" alt="Reset view">
                        <span>Reset View</span>
                    </button>
                </div>

                <div id="editor-main">
                    <div id="left-toolbar">
                        <button type="button" id="move">
                            <img src="../images/icons/move.svg" alt="Move">
                        </button>
                        <button type="button" id="zoom-in">
                            <img src="../images/icons/zoom-in.svg" alt="Zoom In">
                        </button>
                        <button type="button" id="zoom-out">
                            <img src="../images/icons/zoom-out.svg" alt="Zoom Out">
                        </button>
                        <button type="button" id="add-bounding-box">
                            <img src="../images/icons/bounding-box.svg" alt="Add Bounding Box">
                        </button>
                        <button type="button" id="edit-bounding-box">
                            <img src="../images/icons/edit-bounding-box.svg" alt="Edit Bounding Box">
                        </button>
                    </div>

                    <div id="canvas-container">
                        <canvas id="upper-canvas"></canvas>
                        <canvas id="lower-canvas"></canvas>
                        <span id="canvas-message" class="hide"></span>
                    </div>

                    <div id="right-column">
                        <div id="right-column-message">
                        </div>
                        <div id="class-menu">
                            <label for="class-select">Class</label>
                            <select id="class-select">
                            </select>
                        </div>
                        <div id="annotation-list">
                        </div>
                    </div>
                </div>

                <div id="important-messages-container" class="hide">
                    <div id="autosave-dialog">
                        <span></span>
                        <button type="button" id="autosave" disabled>
                            <img src="../images/icons/save.svg" alt="Autosave">
                            <span>Autosaving...</span>
                        </button>
                    </div>
                </div>

            <?php } else { ?>
                <p id="non-valid-work-id">
                    You are already working on another work.
                    <br>
                    Quit the other one to edit this one.
                </p>
            <?php } ?>

        </main>

    </body>
</html>