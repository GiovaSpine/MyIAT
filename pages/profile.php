<?php
require_once "../config.php";
require_once "../includes/dbaccess.php";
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
    $stmt = $pdo->prepare("SELECT username, creation_date FROM User WHERE id = ?");
    $stmt->bindValue(1, $_SESSION["user"]["id"]);
    $stmt->execute();
    $user = $stmt->fetch(PDO::FETCH_ASSOC);

} catch (PDOException $e) {
    $error = "An error occurred while loading your profile details.";
    error_log("error DB in profile.php: " . $e->getMessage());
}  catch (Throwable $e) {
    $error = "An error occurred while loading your profile details.";
    error_log("Unexpected error in profile.php: " . $e->getMessage());
}
?>

<!DOCTYPE html>
<html>
    <head>
        <title>Profile</title>
        <?php require "../includes/common-head.php" ?>
    </head>

    <body>
        <?php require "../includes/header.php" ?>

        <main>
            <h1>Profile</h1>

            <?php if ($error): ?>
                <p class="error-message"><?= htmlspecialchars($error) ?></p>
            <?php elseif ($user): ?>
                <p><strong>Username:</strong> <?= htmlspecialchars($user["username"]) ?></p>
                <p><strong>Account creation date:</strong> <?= htmlspecialchars($user["creation_date"]) ?></p>
            <?php endif; ?>

            <form method="post" action="../api/logout.php">
                <button type="submit">Logout</button>
            </form>
        </main>

        <?php require "../includes/footer.php" ?>
    </body>
</html>