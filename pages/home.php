<?php
require_once "../config.php";
session_start();

$isLoggedIn = isset($_SESSION["user"]);
?>

<!DOCTYPE html>
<html lang="en">
    <head>
        <title>MyIAT</title>
        <?php require "../includes/common-head.php" ?>
        <link rel="stylesheet" href="../css/pattern.css">
        <link rel="stylesheet" href="../css/home.css">
    </head>

    <body>
        <?php require "../includes/header.php" ?>

        <main class="pattern-sheet">
            <!-- TITLE -->
            <section id="title">
                <h1>MyIAT</h1>
                <p id="subtitle">My Image Annotation Tool</p>
                <p>
                    Annotate your images and export them
                    to train your object detection models.
                </p>
            </section>

            <!-- ABOUT -->
            <section id="about">
                <h2>What is MyIAT?</h2>
                <div id="about-content">
                    <div id="about-text">
                        <p>
                            MyIAT is a web application for creating datasets for <strong>object detection</strong>,
                            the computer vision task where an AI model has to find instances of objects in an image,
                            in terms of position (the bounding box) and classification (the class).
                        </p>
                        <p>
                            To train such models, a lot of labeld images are needed, but manually labeling
                            can be a tedious and messy process
                            <br>
                            MyIAT makes this task simple, intuitive and organized, directly from your browser.
                        </p>
                    </div>
                    <!-- TODO: an example image with some annotated bounding boxes -->
                    <img src="../images/home/about.png" alt="An object detection example">
                </div>
            </section>

            <!-- FEATURES -->
            <section id="features">
                <h2>Features</h2>
                <!-- TODO: set the images of the features -->
                <ul id="feature-list">
                    <li class="feature-item">
                        <div class="feature-text">
                            <h3>Organize your works</h3>
                            <p>Group your images in works, each one with its own set of classes.</p>
                        </div>
                        <img src="../images/home/feature-works.png" alt="The works page">
                    </li>
                    <li class="feature-item">
                        <div class="feature-text">
                            <h3>Draw bounding boxes</h3>
                            <p>Use the intuitive visual interface to label the dataset.</p>
                        </div>
                        <img src="../images/home/feature-editor.png" alt="The editor">
                    </li>
                    <li class="feature-item">
                        <div class="feature-text">
                            <h3>Never lose your work</h3>
                            <p>Your annotations are saved on the server: continue from where you left.</p>
                        </div>
                        <img src="../images/home/feature-save.png" alt="Saving the annotations">
                    </li>
                    <li class="feature-item">
                        <div class="feature-text">
                            <h3>Export your dataset</h3>
                            <p>Download your annotations in your desired format, ready for training.</p>
                        </div>
                        <img src="../images/home/feature-export.png" alt="The export page">
                    </li>
                </ul>
            </section>

            <!-- GET STARTED -->
            <section id="get-started">
                <?php if ($isLoggedIn) { ?>
                    <h2>Ready to annotate?</h2>
                    <p>Continue building your datasets with MyIAT.</p>
                    <a href="./works.php" class="primary-link">Go to your works</a>
                <?php } else { ?>
                    <h2>Start building your datasets</h2>
                    <p>Create an account and start annotating your images with MyIAT right away.</p>
                    <a href="./register.php" class="primary-link">Sign Up</a>
                    <p class="get-started-login">
                        Already have an account? <a href="./login.php">Login</a>
                    </p>
                <?php } ?>
            </section>

        </main>

        <?php require "../includes/footer.php" ?>
    </body>
</html>
