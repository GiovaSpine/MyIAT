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
<html>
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
                    <div id="left-buttons">
                        <form method="post" action="quit-work.php" id="quit-form">
                            <button type="submit" id="quit-btn">Quit</button>
                        </form>
                    </div>
                    

                    <nav id="navigation-topbar">
                        <button id="prev-image" type="button">&larr;</button>

                        <input id="image-index" type="number">

                        <span id="image-count">/ </span>

                        <button id="next-image" type="button">&rarr;</button>

                        <span id="image-name">
                    </nav>
                    

                    <button type="button" id="reset-view">Reset view</button>
                </div>

                <div id="editor-main">
                    <div id="left-toolbar">
                        <button type="button" id="move">
                            <img src="../images/move.png" alt="Move">
                        </button>
                        <button type="button" id="zoom-in">
                            <img src="../images/zoom-in.png" alt="Zoom In">
                        </button>
                        <button type="button" id="zoom-out">
                            <img src="../images/zoom-out.png" alt="Zoom Out">
                        </button>
                        <div id="class-menu">
                            <label for="class-select">Class</label>
                            <select id="class-select">
                            </select>
                        </div>
                        <button type="button" id="add-bounding-box">
                            <img src="../images/add-bounding-box.png" alt="Add Bounding Box">
                        </button>
                        <button type="button" id="add-keypoint">
                            <img src="../images/add-keypoint.png" alt="Add Keypoint">
                        </button>
                        <button type="button" id="add-construction-point">
                            <img src="../images/add-construction-point.png" alt="Add Construction Point">
                        </button>
                        <button type="button" id="add-line">
                            <img src="../images/add-line.png" alt="Add Line">
                        </button>
                        <button type="button" id="add-vanishing-point-x">
                            <img src="../images/add-vanishing-point-x.png" alt="Add Vanishing Point X">
                        </button>
                        <button type="button" id="add-vanishing-point-y">
                            <img src="../images/add-vanishing-point-y.png" alt="Add Vanishing Point Y">
                        </button>
                        <button type="button" id="add-vanishing-point-z">
                            <img src="../images/add-vanishing-point-z.png" alt="Add Vanishing Point Z">
                        </button>
                    </div>

                    <div id="canvas-container">
                        <canvas id="upper-canvas"></canvas>
                        <canvas id="lower-canvas"></canvas>
                        <p id="canvas-message" class="hide"></p>
                    </div>

                    <div id="right-panel">
                        <!-- lista classi, lista annotazioni della slide corrente, ecc. -->
                    </div>
                </div>

            <?php } else { ?>
                <p>You are already working on another work</p>
            <?php } ?>

        </main>

    </body>
</html>