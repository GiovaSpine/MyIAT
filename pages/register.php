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

    // trim() expects a string
    if (isset($_POST["username"]) && is_string($_POST["username"]) ) {
        $username = trim($_POST["username"]);
    } else {
        $username = "";
    }
    $password = $_POST["password"] ?? "";
    $passwordConfirm = $_POST["password_confirm"] ?? "";

    if (!preg_match(USERNAME_PATTERN, $username)) {
        $error = "Username must be " . USERNAME_MIN_LENGTH . "-" . USERNAME_MAX_LENGTH .
            " characters long, and contain only letters, numbers, underscores and dashes.";
    } else if (!preg_match(PASSWORD_PATTERN, $password)) {
        $error = "Password must be " . PASSWORD_MIN_LENGTH . "-" . PASSWORD_MAX_LENGTH .
            " characters long.";
    } else if ($password !== $passwordConfirm) {
        $error = "Passwords do not match.";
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
                $error = "This username is already taken.";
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
</head>

<body>
    <?php require "../includes/header.php" ?>

    <main>
        <h1>Register</h1>
        <form method="post" action="register.php">
            <div>
                <label for="username">Username:</label>
                <input type="text" id="username" name="username"
                    value="<?= isset($username) ? htmlspecialchars($username) : "" ?>" required>
            </div>
            <div>
                <label for="password">Password:</label>
                <input type="password" id="password" name="password" required>
            </div>
            <div>
                <label for="password_confirm">Confirm password:</label>
                <input type="password" id="password_confirm" name="password_confirm" required>
            </div>
            <button type="submit">Sign Up</button>
        </form>

        <?php if ($error): ?>
            <p class="error-message"><?= htmlspecialchars($error) ?></p>
        <?php endif; ?>

        <p>
            Already have an account?
            <a href="login.php">Login</a>
        </p>

    </main>

    <?php require "../includes/footer.php" ?>
</body>

</html>