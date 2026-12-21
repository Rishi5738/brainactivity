<?php
require_once '../config.php';

require_login();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error('Method not allowed', 405);
}

$body = json_input(); // { settings: { name, fac, notch } }
if (!isset($body['settings']) || !is_array($body['settings'])) {
    json_error('Missing settings');
}

$pdo->prepare('INSERT INTO settings (id, data) VALUES (1, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)')
    ->execute([json_encode($body)]);

json_response(['ok' => true]);
