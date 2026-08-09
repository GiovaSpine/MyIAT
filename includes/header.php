<header>
    <img src="" alt="Logo">
    <nav>
        <a href="<?= BASE_URL ?>/index.php">Home</a>
        <a href="<?= BASE_URL ?>/pages/guide.php">Guide</a>
        <a href="<?= BASE_URL ?>/pages/tasks.php">Tasks</a>
        <?php
        if (isset($_SESSION["user"])) {
            ?>
            <a href="<?= BASE_URL ?>/pages/profile.php">Profile</a>
            <?php
        } else {
            ?>
            <a href="<?= BASE_URL ?>/pages/login.php">Sign In</a>
            <?php
        }
        ?>
    </nav>
</header>