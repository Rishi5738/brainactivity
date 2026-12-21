<?php
require_once '../config.php';

require_login();

$allowed = ['participants', 'sessions', 'snapshots', 'questionnaires', 'notes'];
$collection = $_GET['c'] ?? '';
if (!in_array($collection, $allowed, true)) {
    json_error('Unknown collection', 404);
}

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'DELETE') {
    $id = $_GET['id'] ?? '';
    if ($id === '') {
        json_error('Missing id');
    }
    $pdo->prepare("DELETE FROM `$collection` WHERE id = ?")->execute([$id]);
    json_response(['ok' => true]);
}

if ($method === 'POST') {
    $body = json_input();
    $bulk = ($_GET['bulk'] ?? '') === '1';
    $upsert = $pdo->prepare("INSERT INTO `$collection` (id, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)");

    if ($bulk) {
        $rows = $body['rows'] ?? [];
        if (!is_array($rows)) {
            json_error('rows must be an array');
        }
        // bulk sync carries the complete, authoritative collection state,
        // so the table is replaced wholesale to mirror it exactly.
        $pdo->beginTransaction();
        $pdo->exec("DELETE FROM `$collection`");
        foreach ($rows as $row) {
            if (!isset($row['id'])) {
                continue;
            }
            $upsert->execute([$row['id'], json_encode($row)]);
        }
        $pdo->commit();
        json_response(['ok' => true, 'count' => count($rows)]);
    }

    if (!isset($body['id']) || $body['id'] === '') {
        json_error('Row must have an id');
    }

    if ($collection === 'participants') {
        $existing = $pdo->prepare('SELECT data FROM `participants` WHERE id = ?');
        $existing->execute([$body['id']]);
        $prevRow = $existing->fetch();
        $prev = $prevRow ? json_decode($prevRow['data'], true) : null;
        log_client_snapshot($pdo, $prev, $body);
    }

    $upsert->execute([$body['id'], json_encode($body)]);
    json_response(['ok' => true]);
}

json_error('Method not allowed', 405);
