<?php
require_once '../config.php';
require_admin();

$method = $_SERVER['REQUEST_METHOD'];
if ($method !== 'POST' && $method !== 'DELETE') {
    json_error('Method not allowed', 405);
}

$type = $_GET['type'] ?? '';
if (!in_array($type, ['logo', 'icon'], true)) {
    json_error('Unknown type', 404);
}

if ($method === 'DELETE') {
    $dir = __DIR__ . '/../assets/uploads';
    foreach (glob($dir . '/' . $type . '.*') as $old) {
        @unlink($old);
    }
    $row = $pdo->query('SELECT data FROM settings WHERE id = 1')->fetch();
    $data = $row ? json_decode($row['data'], true) : [];
    if (isset($data['settings']) && is_array($data['settings'])) {
        unset($data['settings'][$type]);
        $pdo->prepare('INSERT INTO settings (id, data) VALUES (1, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)')
            ->execute([json_encode($data)]);
    }
    json_response(['ok' => true]);
}

if (!isset($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
    json_error('No file uploaded, or the upload failed');
}

$file = $_FILES['file'];
if ($file['size'] > 2 * 1024 * 1024) {
    json_error('File is too large (max 2MB)');
}

// The saved filename is always our own (type + detected extension), never the
// uploaded filename, so there is no way to smuggle a .php file onto disk here.
$allowedMimes = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/gif' => 'gif', 'image/webp' => 'webp'];
$info = @getimagesize($file['tmp_name']);
if (!$info || !isset($allowedMimes[$info['mime']])) {
    json_error('Only PNG, JPG, GIF or WEBP images are allowed');
}
$ext = $allowedMimes[$info['mime']];

$dir = __DIR__ . '/../assets/uploads';
if (!is_dir($dir)) {
    mkdir($dir, 0755, true);
}

foreach (glob($dir . '/' . $type . '.*') as $old) {
    @unlink($old);
}

$destName = $type . '.' . $ext;
$dest = $dir . '/' . $destName;
if (!move_uploaded_file($file['tmp_name'], $dest)) {
    json_error('Failed to save the uploaded file', 500);
}

$relUrl = 'assets/uploads/' . $destName;

$row = $pdo->query('SELECT data FROM settings WHERE id = 1')->fetch();
$data = $row ? json_decode($row['data'], true) : [];
if (!isset($data['settings']) || !is_array($data['settings'])) {
    $data['settings'] = [];
}
$data['settings'][$type] = $relUrl;

$pdo->prepare('INSERT INTO settings (id, data) VALUES (1, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)')
    ->execute([json_encode($data)]);

json_response(['ok' => true, 'url' => $relUrl]);
