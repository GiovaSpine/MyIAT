<?php
require_once "../config.php";
session_start();
?>

<!DOCTYPE html>
<html>
    <head>
        <title>Tasks</title>
        <?php include "../includes/common-head.php" ?>
        <link rel="stylesheet" href="<?= BASE_URL ?>/css/tasks.css">
        <script type="module" src="../js/tasks.js"></script>
        
    </head>

    <body>
        <?php include "../includes/header.php" ?>

        <h1>Tasks</h1>
        
        <form method="get" action="create-task.php">
            <fieldset>
                <legend>Create a new task</legend>

                <div>
                    <label>Task name:</label>
                    <input type="text" name="task_name" pattern="^\w+$" required>
                </div>

                <div id="classes-field">
                    <label>Labels:</label>
                    <button type="button" id="add-class">Add label</button>
                    <div id="classes-container">
                        <div class="class-input">
                            <input type="number" name="classes[0][id]" min="0" max="20" placeholder="Id">
                            <input type="text" name="classes[0][name]" pattern="^\w+$" placeholder="Class Name" required>
                            <p></p>
                        </div>
                    </div>
                    <p></p>
                </div>

                <div>
                    <label for="task-images">Images:</label>
                    <input type="file" id="task-images" name="task_images[]" accept="image/*" multiple>
                </div>

                <button type="submit">Create task</button>
            </fieldset>
        </form>
        
        <?php include "../includes/footer.php" ?>
    </body>
</html>