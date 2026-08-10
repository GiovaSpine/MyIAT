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
        <link rel="stylesheet" href="<?= BASE_URL ?>/css/works.css">
        <script type="module" src="../js/works.js"></script>
        
    </head>

    <body>
        <?php require "../includes/header.php" ?>

        <main>
            <h1>Works</h1>

            <?php if ($isLoggedIn) { ?>
            
                <form id="work-creation-form" method="post" enctype="multipart/form-data" action="create-task.php">
                    <fieldset>
                        <legend>Create a new work</legend>

                        <div class="work-field">
                            <label>Work name:</label>
                            <input type="text" name="task_name" pattern="^\w+$" required>
                        </div>

                        <div class="work-field">
                            <label>Classes:</label>
                            <button type="button" id="add-class">Add label</button>
                            <div id="classes-container"></div>
                            <p></p>
                        </div>

                        <div class="work-field">
                            <label for="task-images">Images:</label>
                            <input type="file" id="task-images" name="task_images[]" accept="image/*" multiple>
                        </div>

                        <button type="submit">Create task</button>
                    </fieldset>
                </form>
            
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