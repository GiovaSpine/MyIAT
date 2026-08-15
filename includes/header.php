<header id="main-header">
    <nav>
        <a href="./home.php">
            <img id="logo" src="../images/logo2.png" alt="logo">
        </a>
        <a href="./home.php">Home</a>
        <a href="./guide.php">Guide</a>
        <a href="./works.php">Works</a>
        <?php if (isset($_SESSION["user"])) { ?>
            <a href="./profile.php">Profile</a>
        <?php } else { ?>
            <a href="./login.php">Login</a>
            <a href="./register.php">Sign Up</a>
        <?php } ?>
        <?php if (isset($_SESSION["currently_working_on"])) { ?>
            <a href="./editor.php?work_id=<?= $_SESSION["currently_working_on"] ?>">Editor</a>
        <?php } ?>
    </nav>
</header>