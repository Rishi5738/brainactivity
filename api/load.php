<?php
require_once '../config.php';

$user = require_login();
if (session_status() === PHP_SESSION_ACTIVE) {
    session_write_close();
}

$settingsRow = $pdo->query('SELECT data FROM settings WHERE id = 1')->fetch();
$settingsJson = ($settingsRow && $settingsRow['data'] !== null && $settingsRow['data'] !== '')
    ? $settingsRow['data']
    : json_encode(['settings' => ['name' => 'Neuroscience Immersion Retreat', 'fac' => '', 'notch' => 50]]);

$allCollections = ['participants', 'sessions', 'snapshots', 'questionnaires', 'notes'];
$want = isset($_GET['want']) ? array_intersect($allCollections, explode(',', $_GET['want'])) : $allCollections;
$summary = ($_GET['summary'] ?? '') === '1';

header('Content-Type: application/json');
echo '{"user":' . json_encode($user) . ',"settings":' . $settingsJson;

foreach ($allCollections as $c) {
    echo ',"' . $c . '":[';
    if (in_array($c, $want, true)) {
        $sql = ($summary && $c === 'sessions')
            ? "SELECT JSON_REMOVE(data, '$.raw', '$.quality.log') AS data FROM `sessions`"
            : "SELECT data FROM `$c`";
        $stmt = $pdo->query($sql);
        $first = true;
        while ($row = $stmt->fetch()) {
            if ($row['data'] === null || $row['data'] === '') {
                continue;
            }
            if (!$first) {
                echo ',';
            }
            echo $row['data'];
            $first = false;
        }
    }
    echo ']';
}
echo '}';
