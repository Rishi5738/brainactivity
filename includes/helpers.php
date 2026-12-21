<?php

function json_input(): array
{
    $raw = file_get_contents('php://input');
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function json_response($data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json');
    echo json_encode($data);
    exit;
}

function json_error(string $message, int $status = 400): void
{
    json_response(['error' => $message], $status);
}

/**
 * Logs a client-profile edit/create into the snapshots table, mirroring what
 * the old client-side snapshotClient() in compare.js used to do from the
 * (now separate-page) Customers tab. Shape matches what compare.js reads:
 * {id, type:'client', clientId, clientName, at, ref, prev, curr, stats}.
 */
function log_client_snapshot(PDO $pdo, ?array $prev, array $curr): void
{
    $fields = ['name', 'phone', 'email', 'batch', 'city', 'address', 'gstin', 'ref', 'consent'];
    $stats = ['added' => 0, 'updated' => 0, 'removed' => 0];
    $hasChange = false;

    foreach ($fields as $f) {
        $o = isset($prev[$f]) ? (string)$prev[$f] : '';
        $n = isset($curr[$f]) ? (string)$curr[$f] : '';
        if ($o === $n) {
            continue;
        }
        $hasChange = true;
        if ($o === '') {
            $stats['added']++;
        } elseif ($n === '') {
            $stats['removed']++;
        } else {
            $stats['updated']++;
        }
    }

    // edits with no actual field change are a no-op; a brand-new client always logs
    if ($prev !== null && !$hasChange) {
        return;
    }

    $snapshot = [
        'id' => 'c' . round(microtime(true) * 1000) . bin2hex(random_bytes(3)),
        'type' => 'client',
        'clientId' => $curr['id'] ?? null,
        'clientName' => $curr['name'] ?? '',
        'at' => gmdate('Y-m-d\TH:i:s.v\Z'),
        'ref' => $prev !== null ? 'Profile update' : 'New client',
        'prev' => $prev,
        'curr' => $curr,
        'stats' => $stats,
    ];

    $pdo->prepare('INSERT INTO `snapshots` (id, data) VALUES (?, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)')
        ->execute([$snapshot['id'], json_encode($snapshot)]);
}
