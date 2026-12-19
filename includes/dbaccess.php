<?php
// Database connection parameters.
// They are read from environment variables (set in compose.yaml when running with Docker);
// otherwise the defaults below are used, which match a local XAMPP installation.
define("DBHOST", getenv("DB_HOST") ?: "localhost");
define("DBNAME", getenv("DB_NAME") ?: "myiat");
define("DBUSER", getenv("DB_USER") ?: "root");
define("DBPASS", getenv("DB_PASS") !== false ? getenv("DB_PASS") : "");
define("CONNSTRING", "mysql:host=" . DBHOST . ";dbname=" . DBNAME);
?>
