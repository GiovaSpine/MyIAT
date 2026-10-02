<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
require_once "../includes/utils.php";
session_start();

if (isset($_SESSION["user"])) {
    header("Location: profile.php");
    exit;
}

$error = null;

if ($_SERVER["REQUEST_METHOD"] === "POST") {

    $username = "";
    if (isset($_POST["username"]) && is_string($_POST["username"]) ) {
        $username = $_POST["username"];
    }
    $password = "";
    if (isset($_POST["password"]) && is_string($_POST["password"]) ) {
        $password = $_POST["password"];
    }

    // Validate input format first to avoid unnecessary database queries
    if (!preg_match(USERNAME_PATTERN, $username) || !preg_match(PASSWORD_PATTERN, $password)) {
        $error = "Incorrect username or password";
    } else {
        try {
            $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
            $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

            $stmt = $pdo->prepare("
                SELECT id, username, password_hash
                FROM User
                WHERE username = ?
            ");
            $stmt->bindValue(1, $username);
            $stmt->execute();
            $user = $stmt->fetch(PDO::FETCH_ASSOC);

            if ($user && password_verify($password, $user["password_hash"])) {
                $_SESSION["user"] = [
                    "id" => $user["id"],
                    "username" => $user["username"]
                ];
                header("Location: profile.php");
                exit;
            } else {
                $error = "Incorrect username or password";
            }
        }
        catch (Throwable $e) {
            $error = "An error occured. Try again later...";
            if ($e instanceof PDOException) {  
                my_error_log("DB error in login.php: " . $e->getMessage());
            } else {
                my_error_log("Unexpected error in login.php: " . $e->getMessage());
            }
        }
    }
}
?>

<!DOCTYPE html>
<html lang="en">

<head>
    <title>Login</title>
    <?php require "../includes/common-head.php" ?>
    <link rel="stylesheet" href="../css/account.css">
    <link rel="stylesheet" href="../css/pattern.css">
    <script type="module" src="../js/login.js"></script>
</head>

<body>
    <?php require "../includes/header.php" ?>

    <main>
        <h1>Login</h1>
        <form id="login-form" class="pattern-sheet" method="post" action="login.php">
            <div class="account-field">
                <label for="username">Username:</label>
                <input type="text" id="username" name="username"
                    value="<?= isset($username) ? htmlspecialchars($username) : "" ?>" required>
            </div>
            <div class="account-field">
                <label for="password">Password:</label>
                <input type="password" id="password" name="password" required>
            </div>
            <button type="submit">Accedi</button>
        </form>

        <span id="error-message" class="account-message"><?= $error ?? ""?></span>

        <span class="account-link">
            Don't have an account?
            <a href="register.php">Sign Up</a>
        </span>
    </main>


    <?php require "../includes/footer.php" ?>
</body>

</html>