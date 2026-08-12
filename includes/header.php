<header>
    <img src="" alt="Logo">
    <nav>
        <a href="./home.php">Home</a>
        <a href="./guide.php">Guide</a>
        <a href="./works.php">Works</a>
        <?php if (isset($_SESSION["user"])) { ?>
            <a href="./profile.php">Profile</a>
        <?php } else { ?>
            <a href="./login.php">Login</a>
        <?php } ?>
    </nav>
</header>