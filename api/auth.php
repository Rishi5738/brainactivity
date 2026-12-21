<?php
require_once '../config.php';

$action = $_GET['action'] ?? '';

switch ($action) {

    case 'login': {
        $body = json_input();
        $username = trim($body['username'] ?? '');
        $password = (string)($body['password'] ?? '');
        if ($username === '' || $password === '') {
            json_error('Username and password are required');
        }

        $stmt = $pdo->prepare('SELECT * FROM users WHERE username = ? LIMIT 1');
        $stmt->execute([$username]);
        $row = $stmt->fetch();

        if (!$row || !(int)$row['active'] || !password_verify($password, $row['password_hash'])) {
            json_error('Invalid username or password', 401);
        }

        $_SESSION['user'] = [
            'id' => (int)$row['id'],
            'username' => $row['username'],
            'name' => $row['name'],
            'role' => $row['role'],
        ];
        json_response(['user' => $_SESSION['user']]);
    }

    case 'logout': {
        $_SESSION = [];
        session_destroy();
        json_response(['ok' => true]);
    }

    case 'me': {
        $u = current_user();
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_write_close();
        }
        json_response(['user' => $u]);
    }

    case 'users': {
        require_admin();
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_write_close();
        }
        $rows = $pdo->query('SELECT id, username, name, role, active FROM users ORDER BY id')->fetchAll();
        foreach ($rows as &$r) {
            $r['id'] = (int)$r['id'];
            $r['active'] = (int)$r['active'];
        }
        json_response(['users' => $rows]);
    }

    case 'save_user': {
        require_admin();
        $b = json_input();
        $id = $b['id'] ?? null;

        if ($id) {
            $stmt = $pdo->prepare('SELECT * FROM users WHERE id = ?');
            $stmt->execute([$id]);
            $row = $stmt->fetch();
            if (!$row) {
                json_error('User not found', 404);
            }

            $name = (!empty($b['name'])) ? $b['name'] : $row['name'];
            $role = (!empty($b['role'])) ? $b['role'] : $row['role'];
            $active = array_key_exists('active', $b) && $b['active'] !== null ? (int)$b['active'] : (int)$row['active'];

            if (!empty($b['password'])) {
                $pdo->prepare('UPDATE users SET name = ?, role = ?, active = ?, password_hash = ? WHERE id = ?')
                    ->execute([$name, $role, $active, password_hash($b['password'], PASSWORD_DEFAULT), $id]);
            } else {
                $pdo->prepare('UPDATE users SET name = ?, role = ?, active = ? WHERE id = ?')
                    ->execute([$name, $role, $active, $id]);
            }
            json_response(['ok' => true]);
        }

        $username = trim($b['username'] ?? '');
        $name = trim($b['name'] ?? '');
        $password = (string)($b['password'] ?? '');
        $role = in_array($b['role'] ?? '', ['admin', 'assistant'], true) ? $b['role'] : 'assistant';
        $active = isset($b['active']) ? (int)$b['active'] : 1;

        if ($username === '' || $name === '' || $password === '') {
            json_error('Username, name and password are required');
        }

        $dup = $pdo->prepare('SELECT id FROM users WHERE username = ?');
        $dup->execute([$username]);
        if ($dup->fetch()) {
            json_error('That username already exists');
        }

        $pdo->prepare('INSERT INTO users (username, password_hash, name, role, active) VALUES (?, ?, ?, ?, ?)')
            ->execute([$username, password_hash($password, PASSWORD_DEFAULT), $name, $role, $active]);

        json_response(['ok' => true, 'id' => (int)$pdo->lastInsertId()]);
    }

    default:
        json_error('Unknown action', 404);
}
