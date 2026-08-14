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
            $error = "An error occured. Try later...";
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
<html>

<head>
    <title>Login</title>
    <?php require "../includes/common-head.php" ?>
</head>

<body>
    <?php require "../includes/header.php" ?>

    <main>
        <h1>Login</h1>
        <form method="post" action="login.php">
            <div>
                <label for="username">Username:</label>
                <input type="text" name="username"
                    value="<?= isset($username) ? htmlspecialchars($username) : "" ?>" required>
            </div>
            <div>
                <label for="password">Password:</label>
                <input type="password" name="password" required>
            </div>
            <button type="submit">Accedi</button>
        </form>

        <?php if ($error): ?>
            <p class="error-message"><?= htmlspecialchars($error) ?></p>
        <?php endif; ?>

        <p>
            Don't have an account?
            <a href="register.php">Sign Up</a>
        </p>
    </main>


    <?php require "../includes/footer.php" ?>
</body>

</html>