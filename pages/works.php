<?php
require_once "../config.php";
session_start();

$isLoggedIn = isset($_SESSION["user"]);
?>

<!DOCTYPE html>
<html>
    <head>
        <title>Works</title>
        <?php require "../includes/common-head.php" ?>
        <link rel="stylesheet" href="../css/works.css">
        <?php if ($isLoggedIn): ?><script type="module" src="../js/works.js"></script><?php endif; ?>
    </head>

    <body>
        <?php require "../includes/header.php" ?>

        <main>
            <h1>Works</h1>

            <?php if ($isLoggedIn) { ?>
                <div id="works-content">
                    <!-- The user can create and see their tasks only if they are logged in -->
                    <form id="work-creation-form" method="post" enctype="multipart/form-data" action="create-task.php">
                        <fieldset>
                            <legend>Create a new work</legend>

                            <div class="work-field">
                                <label for="work-name">Work name:</label>
                                <input type="text" id="work-name" name="work_name" required>
                            </div>

                            <div class="work-field">
                                <div class="classes-header">
                                    <label>Classes:</label>
                                    <button type="button" id="add-class">Add Class</button>
                                </div>
                                <div id="classes-container"></div>
                            </div>

                            <div class="work-field">
                                <label for="work-images">Images:</label>
                                <input type="file" id="work-images" name="work_images[]" accept="image/*" multiple required>
                            </div>

                            <button type="submit" id="create-work-button">Create Work</button>
                        </fieldset>
                        <span id="work-form-message"></span>
                    </form>

                    <div id="user-work-section">
                        <span id="work-list-message"></span>
                        <ol id="work-list"></ol>
                    </div>
                </div>
            <!-- Otherwise they are required to log in -->
            <?php } else { ?>
                <div class="error-message">
                    <p>You need to be logged in.</p>
                    <p><a href="login.php">Log in</a> to continue.</p>
                </div>
            <?php } ?>

        </main>
        
        <?php require "../includes/footer.php" ?>
    </body>
</html>