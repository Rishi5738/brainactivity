<?php
ini_set('display_errors', 1);
error_reporting(E_ALL);

if (session_status() !== PHP_SESSION_ACTIVE) {
    session_start();
}

define('DB_HOST', 'localhost');
define('DB_NAME', 'brainactivity');
define('DB_USER', 'root');
define('DB_PASS', '');

require_once 'includes/helpers.php';
require_once 'includes/db.php';
require_once 'includes/auth.php';
