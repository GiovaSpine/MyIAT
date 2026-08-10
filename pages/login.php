<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
session_start();

if (isset($_SESSION["user"])) {
    header("Location: profile.php");
    exit;
}

$errore = null;

if ($_SERVER["REQUEST_METHOD"] === "POST") {
    $username = trim($_POST["username"] ?? "");
    $password = $_POST["password"] ?? "";

    if ($username === "" || $password === "") {
        $errore = "Inserisci username e password.";
    } else {
        $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $stmt = $pdo->prepare("SELECT id, username, password_hash FROM User WHERE username = ?");
        $stmt->execute([$username]);
        $utente = $stmt->fetch(PDO::FETCH_ASSOC);

        if ($utente && password_verify($password, $utente["password_hash"])) {
            // Credenziali corrette: creiamo la sessione
            $_SESSION["user"] = [
                "id" => $utente["id"],
                "username" => $utente["username"]
            ];

            header("Location: profile.php");
            exit;
        } else {
            $errore = "Username o password non corretti.";
        }
    }
}

?>

<!DOCTYPE html>
<html>
    <head>
        <title>Login</title>
        <?php include "../includes/common-head.php" ?>
    </head>

    <body>
        <?php include "../includes/header.php" ?>

        <main>
            <h1>Login</h1>
            <form method="post" action="login.php">
                <div>
                    <label for="username">Username:</label>
                    <input type="text" name="username" required>
                </div>
                <div>
                    <label for="password">Password:</label>
                    <input type="password" name="password" required>
                </div>
                <button type="submit">Accedi</button>
            </form>

            <?php if ($errore): ?>
                <p class="errore"><?= htmlspecialchars($errore) ?></p>
            <?php endif; ?>

            <p>Don't have an account? <a href="register.php">Sign Up</a></p>
        </main>
        
        
        <?php include "../includes/footer.php" ?>
    </body>
</html>