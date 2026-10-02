<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
require_once "../includes/utils.php";
session_start();


if (!isset($_SESSION["user"])) {
    header("Location: login.php");
    exit;
}

$error = null;
$user = null;

try {
    $pdo = new PDO(CONNSTRING, DBUSER, DBPASS);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    // We need the creation date of the account
    $stmt = $pdo->prepare("
        SELECT username, creation_date
        FROM User
        WHERE id = ?
    ");
    $stmt->bindValue(1, $_SESSION["user"]["id"]);
    $stmt->execute();
    $user = $stmt->fetch(PDO::FETCH_ASSOC);

} catch (Throwable $e) {
    $error = "An error occured. Try again later...";
    if ($e instanceof PDOException) {  
        my_error_log("DB error in profile.php: " . $e->getMessage());
    } else {
        my_error_log("Unexpected error in profile.php: " . $e->getMessage());
    }
}
?>

<!DOCTYPE html>
<html lang="en">
    <head>
        <title>Profile</title>
        <?php require "../includes/common-head.php" ?>
        <link rel="stylesheet" href="../css/account.css">
        <link rel="stylesheet" href="../css/pattern.css">
    </head>

    <body>
        <?php require "../includes/header.php" ?>

        <main>
            <h1>Profile</h1>

            <?php if ($error): ?>
                <p class="account-message"><?= htmlspecialchars($error) ?></p>
            <?php elseif ($user): ?>
                <div id="profile-card" class="pattern-sheet">
                    <p><strong>Username:</strong> <?= htmlspecialchars($user["username"]) ?></p>
                    <p><strong>Account creation date:</strong> <?= date("d/m/Y", strtotime($user["creation_date"])) ?></p>

                    <form method="post" action="./logout.php">
                        <button type="submit">Logout</button>
                    </form>
                </div>
            <?php endif; ?>

        </main>

        <?php require "../includes/footer.php" ?>
    </body>
</html>