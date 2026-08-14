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
$error = null;  // generic error

if ($_SERVER["REQUEST_METHOD"] === "POST") {

    if (isset($_POST["username"]) && is_string($_POST["username"]) ) {
        $username = $_POST["username"];
    } else {
        $username = "";
    }
    $password = $_POST["password"] ?? "";
    $passwordConfirm = $_POST["password_confirm"] ?? "";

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
            $error = "An error occured. Try later...";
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
<html>

<head>
    <title>Register</title>
    <?php require "../includes/common-head.php" ?>
    <script type="module" src="../js/register.js"></script>
</head>

<body>
    <?php require "../includes/header.php" ?>

    <main>
        <h1>Register</h1>
        <form id="register-form" method="post" action="register.php">
            <div>
                <label for="username">Username:</label>
                <input type="text" id="username" name="username"
                    value="<?= htmlspecialchars($username ?? "") ?>" required>
                <p id="username-error">
                    <?= htmlspecialchars($usernameError ?? "") ?>
                </p>
            </div>
            <div>
                <label for="password">Password:</label>
                <input type="password" id="password" name="password" required>
                <p id="password-error">
                    <?= htmlspecialchars($passwordError ?? "") ?>
                </p>
            </div>
            <div>
                <label for="password-confirm">Confirm password:</label>
                <input type="password" id="password-confirm" name="password_confirm" required>
                <p id="password-confirm-error">
                    <?= htmlspecialchars($passwordConfirmError ?? "") ?>
                </p>
            </div>
            <button type="submit">Sign Up</button>
        </form>

        <p id="error"><?= htmlspecialchars($error ?? "") ?></p>

        <p>
            Already have an account?
            <a href="login.php">Login</a>
        </p>

    </main>

    <?php require "../includes/footer.php" ?>
</body>

</html>