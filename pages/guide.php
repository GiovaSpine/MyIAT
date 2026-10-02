<?php
require_once "../config.php";
session_start();
?>

<!DOCTYPE html>
<html>
    <head>
        <title>Guide</title>
        <?php require "../includes/common-head.php" ?>
        <link rel="stylesheet" href="../css/pattern.css">
        <link rel="stylesheet" href="../css/guide.css">
    </head>

    <body>
        <?php require "../includes/header.php" ?>

        <main class="pattern-sheet">
            <h1>Guide</h1>

            <!-- TABLE OF CONTENTS -->
            <nav id="guide-index">
                <h2>Contents</h2>
                <ol>
                    <li><a href="#getting-started">Getting started</a></li>
                    <li><a href="#works">Works</a></li>
                    <li>
                        <a href="#editor">The editor</a>
                        <ol>
                            <li><a href="#editor-topbar">Top bar</a></li>
                            <li><a href="#editor-left-toolbar">Left toolbar</a></li>
                            <li><a href="#editor-canvas">Canvas</a></li>
                            <li>
                                <a href="#editor-right-column">Right column</a>
                                <ol>
                                    <li><a href="#editor-messages">Messages</a></li>
                                    <li><a href="#editor-class-select">Class selection</a></li>
                                    <li><a href="#editor-annotation-list">Annotation list</a></li>
                                </ol>
                            </li>
                        </ol>
                    </li>
                    <li>
                        <a href="#export">Export</a>
                        <ol>
                            <li><a href="#export-yolo">YOLO</a></li>
                            <li><a href="#export-coco">COCO</a></li>
                        </ol>
                    </li>
                    <li><a href="#limits">Limits</a></li>
                </ol>
            </nav>

            <!-- ============================================================ -->
            <section id="getting-started">
                <h2>Getting started</h2>
                <p>To use MyIAT you need an account: <a href="./register.php">sign up</a></p>
            </section>

            <!-- ============================================================ -->
            <section id="works">
                <h2>Works</h2>
                <div id="works-content">
                    <div id="works-text">
                        <p>
                            A work is a set of images to annotate, together with the classes
                            (the types of objects) you want to recognize.
                        </p>
                        <p>
                            To create a work go to the <a href="./works.php">Works</a> page,
                            where you will have to provide:
                        </p>
                        <ul>
                            <li>a <strong>name</strong>, made of letters, numbers, dashes and underscores</li>
                            <li>
                                the <strong>classes</strong>, each one with a unique id and name, along with a color
                            </li>
                            <li>the <strong>images</strong> to annotate, uploaded from your device</li>
                        </ul>
                        <p>Once the work is created, you will be able to:</p>
                        <ul>
                            <li><strong>edit</strong> it, by using the editor (see <a href="#editor">Editor</a>)</li>
                            <li><strong>delete</strong> it, together with its images and annotations</li>
                            <li><strong>export</strong> its annotations as ready to use labels(see <a href="#export">Export</a>)</li>
                        </ul>
                    </div>

                    <!-- TODO: screenshot of the works page -->
                    <figure class="guide-screenshot">
                        <img src="../images/guide/works.png" alt="The works page">
                    </figure>
                </div>
            </section>

            <!-- ============================================================ -->
            <section id="editor">
                <h2>The editor</h2>
                <p>
                    The editor ia a visual, easy-to-use interface where you'll be able to label every
                    image of your work.
                </p>
                <!-- TODO: annotated screenshot of the editor with its parts -->

                <!-- TODO: set the screenshots of the editor parts -->

                <section id="editor-topbar" class="editor-part">
                    <h3>Top bar</h3>
                    <p>
                        The topbar, located at the top of the editor, contains different commands to save,
                        leave the editor, navigate through the images or reset the view.

                    <figure class="editor-screenshot">
                        <img src="../images/guide/editor-topbar.png" alt="The top bar of the editor">
                    </figure>

                    <ul class="tool-list">
                        <li class="tool-item">
                            <div class="tool-icons">
                                <img src="../images/icons/quit.svg" alt="">
                            </div>
                            <div class="tool-text">
                                <h4>Quit</h4>
                                <p>Closes the editor and goes back to the works.</p>
                            </div>
                        </li>
                        <li class="tool-item">
                            <div class="tool-icons">
                                <img src="../images/icons/save.svg" alt="">
                            </div>
                            <div class="tool-text">
                                <h4>Save</h4>
                                <p>Saves the annotations on the server.</p>
                            </div>
                        </li>
                        <li class="tool-item">
                            <div class="tool-icons">
                                <img src="../images/icons/left-arrow.svg" alt="">
                                <img src="../images/icons/right-arrow.svg" alt="">
                            </div>
                            <div class="tool-text">
                                <h4>Navigation</h4>
                                <p>
                                    Moves to the previous or next image. You can also write
                                    the number of an image to jump directly to it.
                                </p>
                            </div>
                        </li>
                        <li class="tool-item">
                            <div class="tool-icons">
                                <img src="../images/icons/reset-view.svg" alt="">
                            </div>
                            <div class="tool-text">
                                <h4>Reset View</h4>
                                <p>Brings the image back to its original position and zoom.</p>
                            </div>
                        </li>
                    </ul>
                </section>

                <section id="editor-left-toolbar" class="editor-part">
                    <h3>Left toolbar</h3>
                    <p>
                        On the left side there action tools to interact with the image.
                    </p>
                    <p>
                        Once one action is selected, it will be highlighted until the action is finished,
                        an another action is selected or the <kbd>Esc</kbd> key is pressed.
                    </p>


                    <figure class="editor-screenshot">
                        <img src="../images/guide/editor-left-toolbar.png" alt="The left toolbar of the editor">
                    </figure>

                    <!-- TODO: check the exact behavior of each tool -->
                    <ul class="tool-list">
                        <li class="tool-item">
                            <div class="tool-icons">
                                <img src="../images/icons/move.svg" alt="">
                            </div>
                            <div class="tool-text">
                                <h4>Move</h4>
                                <p>
                                    Click a point of the canvas to initialize a movement,
                                    and then click again or press <kbd>Esc</kbd> to stop it.
                                </p>
                            </div>
                        </li>
                        <li class="tool-item">
                            <div class="tool-icons">
                                <img src="../images/icons/zoom-in.svg" alt="">
                                <img src="../images/icons/zoom-out.svg" alt="">
                            </div>
                            <div class="tool-text">
                                <h4>Zoom in / Zoom out</h4>
                                <p>Click a point on the canvas to enlarge or reduce the image.</p>
                            </div>
                        </li>
                        <li class="tool-item">
                            <div class="tool-icons">
                                <img src="../images/icons/bounding-box.svg" alt="">
                            </div>
                            <div class="tool-text">
                                <h4>Add bounding box</h4>
                                <p>
                                    Click on the image to set the first vertex of the bounding box, 
                                    and click again to set the second one, or press <kbd>Esc</kbd>
                                    to undo the operation
                                </p>
                            </div>
                        </li>
                        <li class="tool-item">
                            <div class="tool-icons">
                                <img src="../images/icons/edit-bounding-box.svg" alt="">
                            </div>
                            <div class="tool-text">
                                <h4>Edit bounding box</h4>
                                <p>
                                    Click near a vertex of an existing box to modify it.
                                    You can undo the operation by pressing <kbd>Esc</kbd>.
                                </p>
                            </div>
                        </li>
                    </ul>
                </section>

                <section id="editor-canvas" class="editor-part">
                    <h3>Canvas</h3>
                    <p>
                        The canvas is the central area where an image is shown together
                        with its bounding boxes.
                        <br>
                        You can move the image by holding the middle mouse
                        button and dragging it, as well as zoom in and out with the mouse wheel.
                    </p>
                    <p>
                        Moving the cursor over a bounding box will highlight it, showing its id
                        and class.
                    </p>
                    <!-- TODO: other keyboard shortcuts -->

                    <figure class="editor-screenshot">
                        <img src="../images/guide/editor-canvas.png" alt="The canvas of the editor">
                    </figure>
                </section>

                <section id="editor-right-column" class="editor-part">
                    <h3>Right column</h3>
                    <p>
                        On the right side of the editor there are, from top to bottom,
                        the editor messages, the class selection and the annotation list.
                    </p>

                    <figure class="editor-screenshot">
                        <img src="../images/guide/editor-right-column.png" alt="The right column of the editor">
                    </figure>

                    <section id="editor-messages" class="editor-subpart">
                        <h4>Editor messages</h4>
                        <p>
                            A message space, where the editor will inform you on how to complete an operation,
                            the result of the operations or if some limit was reached.
                        </p>
                    </section>

                    <section id="editor-class-select" class="editor-subpart">
                        <h4>Class selection</h4>
                        <p>
                            A selection element to choose the <strong>class</strong> of the next bounding boxes you draw.
                            You can change the class of an existing bounding box from the annotation list.
                        </p>
                    </section>

                    <section id="editor-annotation-list" class="editor-subpart">
                        <h4>Annotation list</h4>
                        <p>
                            The list of bounding box items, each corresponding to one in the image,
                            that shows:
                        </p>

                        <figure class="editor-screenshot">
                            <img src="../images/guide/editor-annotation-list.png" alt="The annotation list">
                        </figure>

                        <ul class="tool-list">
                            <li class="tool-item">
                                <div class="tool-icons">
                                    <span class="tool-sample">Bounding Box 1</span>
                                </div>
                                <div class="tool-text">
                                    <h4>Title</h4>
                                    <p>The id of the bounding box.</p>
                                </div>
                            </li>
                            <li class="tool-item">
                                <div class="tool-icons">
                                    <select class="tool-sample" disabled>
                                        <option>cat</option>
                                    </select>
                                </div>
                                <div class="tool-text">
                                    <h4>Class</h4>
                                    <p>Changes the class of the bounding box.</p>
                                </div>
                            </li>
                            <li class="tool-item">
                                <div class="tool-icons">
                                    <img src="../images/icons/visible.svg" alt="">
                                    <img src="../images/icons/hidden.svg" alt="">
                                </div>
                                <div class="tool-text">
                                    <h4>Show / Hide</h4>
                                    <p>Shows or hides the bounding box.</p>
                                </div>
                            </li>
                            <li class="tool-item">
                                <div class="tool-icons">
                                    <img src="../images/icons/delete.svg" alt="">
                                </div>
                                <div class="tool-text">
                                    <h4>Delete</h4>
                                    <p>Deletes the bounding box.</p>
                                </div>
                            </li>
                        </ul>

                        <p>Moving the cursor over an item of the list, highlights its bounding box on the canvas and viceversa.</p>
                    </section>
                </section>

            </section>

            <!-- ============================================================ -->
            <section id="export">
                <h2>Export</h2>
                <p>
                    Once you are happy with your annotations, go to the <a href="./works.php">Works</a>
                    page, and press the <strong>Export</strong> button on the work item you're interested in exporting.
                    <br>
                    On the export interface choose the labels format and press <strong>Export</strong> again:
                    a zip file with the labels will be downloaded.
                </p>

                <section id="export-yolo">
                    <h3>YOLO</h3>
                    <p>The zip contains:</p>
                    <ul>
                        <li>
                            <code>labels/&lt;image name&gt;.txt</code>: one file per image,
                            with a line per bounding box:
                            <pre><code>class_id x_center y_center width height</code></pre>
                            All values are normalized between 0 and 1 by the image dimensions.
                        </li>
                        <li><code>data.yaml</code>: the class ids and names.</li>
                    </ul>
                </section>

                <section id="export-coco">
                    <h3>COCO</h3>
                    <p>
                        The zip contains a single <code>annotations.json</code> file with three lists:
                        <code>images</code>, <code>categories</code> (the classes) and <code>annotations</code> (the boxes).
                        <br>
                        Each bounding box is written in pixels as:
                    </p>
                    <pre><code>[x, y, width, height]</code></pre>
                    <p>where <code>x</code> and <code>y</code> are the coordinates of the top left corner.</p>
                </section>
            </section>

            <!-- ============================================================ -->
            <section id="limits">
                <h2>Limits</h2>
                <ul>
                    <li>Works per user: <?= MAX_WORKS ?></li>
                    <li>Images per work: <?= MAX_IMAGES ?></li>
                    <li>Image size: <?= MAX_IMAGE_SIZE / (1024 * 1024) ?> MB</li>
                    <li>Image formats: <?= implode(", ", VALID_EXTENSIONS) ?></li>
                    <li>Classes per work: <?= MAX_CLASSES ?> (ids from <?= MIN_CLASS_ID ?> to <?= MAX_CLASS_ID ?>)</li>
                    <li>Bounding boxes per image: <?= MAX_BOUNDING_BOXES ?></li>
                </ul>
            </section>
        </main>

        <?php require "../includes/footer.php" ?>
    </body>
</html>
