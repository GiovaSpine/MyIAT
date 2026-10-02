<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
require_once "../includes/utils.php";
session_start();

if (isset($_SESSION["user"])) {
    header("Location: profile.php");
    exit;
}

$usernameError = null;
$passwordError = null;
$passwordConfirmError = null;

$error = null;  // Generic error

if ($_SERVER["REQUEST_METHOD"] === "POST") {

    $username = "";
    if (isset($_POST["username"]) && is_string($_POST["username"]) ) {
        $username = $_POST["username"];
    }
    $password = "";
    if (isset($_POST["password"]) && is_string($_POST["password"]) ) {
        $password = $_POST["password"];
    }
    $passwordConfirm = "";
    if (isset($_POST["password_confirm"]) && is_string($_POST["password_confirm"]) ) {
        $passwordConfirm = $_POST["password_confirm"];
    }

    if (!preg_match(USERNAME_PATTERN, $username)) {
        $usernameError = INVALID_USERNAME_MESSAGE;
    } else if (!preg_match(PASSWORD_PATTERN, $password)) {
        $passwordError = INVALID_PASSWORD_MESSAGE;
    } else if (!preg_match(PASSWORD_PATTERN, $password)) {
        $passwordConfirmError = INVALID_PASSWORD_MESSAGE;
    } else if ($password !== $passwordConfirm) {
        $passwordConfirmError = "Passwords do not match.";
    } else {
        try {
            $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
            $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

            // Check if the username is already used
            $stmt = $pdo->prepare("SELECT id FROM User WHERE username = ?");
            $stmt->bindValue(1, $username);
            $stmt->execute();
            $existingUser = $stmt->fetch(PDO::FETCH_ASSOC);

            if ($existingUser) {
                $usernameError = "This username is already taken.";
            } else {
                $passwordHash = password_hash($password, PASSWORD_DEFAULT);

                $stmt = $pdo->prepare("INSERT INTO User (username, password_hash) VALUES (?, ?)");
                $stmt->bindValue(1, $username);
                $stmt->bindValue(2, $passwordHash);
                $stmt->execute();

                $newId = $pdo->lastInsertId();

                $_SESSION["user"] = [
                    "id" => $newId,
                    "username" => $username
                ];

                header("Location: profile.php");
                exit;
            }
        } catch (Throwable $e) {
            $error = "An error occured. Try again later...";
            if ($e instanceof PDOException) {  
                my_error_log("DB error in register.php: " . $e->getMessage());
            } else {
                my_error_log("Unexpected error in register.php: " . $e->getMessage());
            }
        }
    }
}
?>

<!DOCTYPE html>
<html lang="en">

<head>
    <title>Register</title>
    <?php require "../includes/common-head.php" ?>
    <link rel="stylesheet" href="../css/account.css">
    <link rel="stylesheet" href="../css/pattern.css">
    <script type="module" src="../js/register.js"></script>
</head>

<body>
    <?php require "../includes/header.php" ?>

    <main>
        <h1>Sign Up</h1>
        <form id="register-form" class="pattern-sheet" method="post" action="register.php">
            <div class="account-field">
                <label for="username">Username:</label>
                <input type="text" id="username" name="username"
                    value="<?= htmlspecialchars($username ?? "") ?>" required>
                <span id="username-error" class="field-error"><?= $usernameError ?? "" ?></span>
            </div>
            <div class="account-field">
                <label for="password">Password:</label>
                <input type="password" id="password" name="password" required>
                <span id="password-error" class="field-error"><?= $passwordError ?? "" ?></span>
            </div>
            <div class="account-field">
                <label for="password-confirm">Confirm password:</label>
                <input type="password" id="password-confirm" name="password_confirm" required>
                <span id="password-confirm-error" class="field-error"><?= $passwordConfirmError ?? "" ?></span>
            </div>
            <button type="submit">Sign Up</button>
        </form>

        <span id="error" class="account-message"><?= $error ?? "" ?></span>

        <span class="account-link">
            Already have an account?
            <a href="login.php">Login</a>
        </span>

    </main>

    <?php require "../includes/footer.php" ?>
</body>

</html>