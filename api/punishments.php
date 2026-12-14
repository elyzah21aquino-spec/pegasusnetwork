<?php
/**
 * PegasusPvP — read-only LiteBans punishment lookup.
 *
 * GET api/punishments.php?type=bans|mutes|warnings|kicks&username=Player
 * -> { ok: true, count: N, punishments: [ { player_name, reason, staff_name, issued_at,
 *      expires_at, expires_at_label, status, status_label } ] }
 *
 * Reads the LiteBans tables with prepared statements only. Never returns IP addresses or UUIDs.
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function respond(int $status, array $body): void {
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

// ---- Config ---------------------------------------------------------------
$cfg = [];
$file = __DIR__ . '/config.php';
if (is_file($file)) {
    $loaded = require $file;
    if (is_array($loaded)) $cfg = $loaded;
}
$cfg += [
    'host'     => getenv('LITEBANS_DB_HOST') ?: '',
    'port'     => (int)(getenv('LITEBANS_DB_PORT') ?: 3306),
    'database' => getenv('LITEBANS_DB_NAME') ?: '',
    'username' => getenv('LITEBANS_DB_USER') ?: '',
    'password' => getenv('LITEBANS_DB_PASS') ?: '',
    'table_prefix' => 'litebans_',
    'console_name' => 'Console',
    'max_rows' => 50,
    'allowed_origins' => [],
    'rate_limit_per_minute' => 30,
];

// ---- CORS (only when website and API are on different domains) -------------
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && in_array($origin, $cfg['allowed_origins'], true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: GET, OPTIONS');
    header('Access-Control-Allow-Headers: Accept');
}
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') respond(204, []);
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') respond(405, ['ok' => false, 'message' => 'Method not allowed.']);

// ---- Simple per-IP rate limit ----------------------------------------------
$limit = (int)$cfg['rate_limit_per_minute'];
if ($limit > 0) {
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    $bucket = sys_get_temp_dir() . '/pegasus_pun_' . hash('sha256', $ip . '|' . gmdate('YmdHi'));
    $hits = is_file($bucket) ? (int)@file_get_contents($bucket) : 0;
    if ($hits >= $limit) {
        header('Retry-After: 30');
        respond(429, ['ok' => false, 'message' => 'Too many lookups. Please wait a moment and try again.']);
    }
    @file_put_contents($bucket, (string)($hits + 1), LOCK_EX);
}

// ---- Input -----------------------------------------------------------------
$type = (string)($_GET['type'] ?? 'bans');
$username = trim((string)($_GET['username'] ?? ''));
$tables = ['bans' => 'bans', 'mutes' => 'mutes', 'warnings' => 'warnings', 'kicks' => 'kicks'];
if (!isset($tables[$type])) respond(400, ['ok' => false, 'message' => 'Invalid punishment type.']);
if ($username !== '' && !preg_match('/^[A-Za-z0-9_]{1,16}$/', $username)) {
    respond(400, ['ok' => false, 'message' => 'Enter a valid Minecraft username (1-16 letters, numbers, or underscores).']);
}
if ($cfg['host'] === '' || $cfg['database'] === '' || $cfg['username'] === '') {
    respond(503, ['ok' => false, 'message' => 'The punishment database is not configured yet.']);
}
// Allow "host:port" in the host value.
if (strpos((string)$cfg['host'], ':') !== false && substr_count((string)$cfg['host'], ':') === 1) {
    [$h, $pt] = explode(':', (string)$cfg['host'], 2);
    if (ctype_digit($pt)) { $cfg['host'] = $h; $cfg['port'] = (int)$pt; }
}
$prefix = preg_replace('/[^A-Za-z0-9_]/', '', (string)$cfg['table_prefix']);
$maxRows = max(1, min(100, (int)$cfg['max_rows']));

// ---- Query -----------------------------------------------------------------
try {
    $pdo = new PDO(
        sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $cfg['host'], (int)$cfg['port'], $cfg['database']),
        $cfg['username'],
        $cfg['password'],
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 5,
        ]
    );

    $table = $prefix . $tables[$type];
    $displayName = $username;

    // Tab counters (total records per punishment type).
    $counts = [];
    foreach ($tables as $key => $name) {
        $counts[$key] = (int)$pdo->query("SELECT COUNT(*) FROM {$prefix}{$name}")->fetchColumn();
    }

    if ($username === '') {
        // No name given: show the latest punishments of all players.
        $sql = "SELECT t.*, (SELECT h.name FROM {$prefix}history h WHERE h.uuid = t.uuid ORDER BY h.date DESC LIMIT 1) AS player_name
                FROM {$table} t ORDER BY t.time DESC LIMIT " . $maxRows;
        $rows = $pdo->query($sql)->fetchAll();
    } else {
        // Resolve the name to every UUID that has used it (latest first); names are stored in litebans_history.
        $stmt = $pdo->prepare("SELECT uuid, name FROM {$prefix}history WHERE name = ? ORDER BY date DESC LIMIT 5");
        $stmt->execute([$username]);
        $players = $stmt->fetchAll();
        if (!$players) respond(200, ['ok' => true, 'count' => 0, 'counts' => $counts, 'punishments' => []]);

        $uuids = array_values(array_unique(array_column($players, 'uuid')));
        $displayName = $players[0]['name'];
        $in = implode(',', array_fill(0, count($uuids), '?'));
        $stmt = $pdo->prepare("SELECT * FROM {$table} WHERE uuid IN ($in) ORDER BY time DESC LIMIT " . $maxRows);
        $stmt->execute($uuids);
        $rows = $stmt->fetchAll();
    }
} catch (Throwable $e) {
    error_log('[punishments.php] ' . $e->getMessage());
    respond(503, ['ok' => false, 'message' => 'The punishment database is temporarily unavailable.']);
}

// ---- Shape the output ------------------------------------------------------
$nowMs = (int)round(microtime(true) * 1000);
$iso = static function ($ms): ?string {
    $ms = (int)$ms;
    return $ms > 0 ? gmdate('c', intdiv($ms, 1000)) : null;
};
$clean = static function ($v): string {
    $v = (string)($v ?? '');
    $v = preg_replace('/[\x00-\x1f]/u', ' ', $v) ?? '';
    return trim($v);
};

$out = [];
foreach ($rows as $r) {
    $until = isset($r['until']) ? (int)$r['until'] : 0;
    $permanent = $until < 0;
    $hasExpiry = $until > 0;
    $isActiveFlag = !isset($r['active']) || (int)$r['active'] === 1;
    $removedBy = (string)($r['removed_by_name'] ?? '');
    $removedDate = $r['removed_by_date'] ?? null;
    $autoExpired = $removedBy === '#expired';
    $manuallyRemoved = ($removedBy !== '' && !$autoExpired) || (!empty($removedDate) && !$autoExpired);

    if ($type === 'kicks') {
        $status = 'recorded'; $label = 'Kicked';
    } elseif ($manuallyRemoved) {
        $status = 'removed'; $label = 'Removed';
    } elseif ($autoExpired || ($hasExpiry && $until <= $nowMs) || !$isActiveFlag) {
        $status = 'expired'; $label = 'Expired';
    } elseif ($permanent) {
        $status = 'permanent'; $label = 'Permanent';
    } else {
        $status = 'active'; $label = ($type === 'warnings') ? 'Warned' : 'Active';
    }

    $staff = $clean($r['banned_by_name'] ?? '');
    if ($staff === '' || strcasecmp($staff, (string)$cfg['console_name']) === 0) $staff = $cfg['console_name'];

    // Expires column text, similar to the official LiteBans web page.
    $word = ['bans' => 'Ban', 'mutes' => 'Mute', 'warnings' => 'Warning'][$type] ?? '';
    $undo = ['bans' => 'Unbanned', 'mutes' => 'Unmuted', 'warnings' => 'Removed'][$type] ?? 'Removed';
    $expiresLabel = null;
    if ($type === 'kicks') {
        $expiresLabel = '—';
    } else {
        if ($permanent) $expiresLabel = 'Permanent ' . $word;
        if ($manuallyRemoved) {
            $by = $clean($removedBy !== '' ? $removedBy : $cfg['console_name']);
            $expiresLabel = ($expiresLabel !== null ? $expiresLabel . ' (' : '(') . $undo . ' by ' . $by . ')';
            if ($permanent === false) $expiresLabel = $undo . ' by ' . $by;
        }
    }

    $out[] = [
        'player_name'      => $clean($r['player_name'] ?? $displayName) ?: $displayName,
        'reason'           => $clean($r['reason'] ?? '') ?: 'No reason provided',
        'staff_name'       => $staff,
        'issued_at'        => $iso($r['time'] ?? 0),
        'expires_at'       => $hasExpiry ? $iso($until) : null,
        'expires_at_label' => $expiresLabel,
        'server'           => $clean($r['server_scope'] ?? '*') ?: '*',
        'status'           => $status,
        'status_label'     => $label,
    ];
}

respond(200, ['ok' => true, 'count' => count($out), 'counts' => $counts, 'punishments' => $out]);
