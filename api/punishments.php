<?php
/**
 * PegasusPvP — read-only LiteBans punishment API.
 *
 *  GET api/punishments.php?type=bans|mutes|warnings|kicks&q=<username | UUID | #ID>&status=all|active|expired
 *  GET api/punishments.php?action=stats      -> dashboard totals + latest activity + recently punished players
 *  GET api/punishments.php?action=history&q=<username | UUID>  -> every punishment type for one player
 *
 * Read-only (SELECT only, prepared statements). Never returns IP addresses. Never echoes credentials or SQL errors.
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function respond(int $status, array $body, int $cacheSeconds = 0): void {
    http_response_code($status);
    header('Cache-Control: ' . ($cacheSeconds > 0 ? 'public, max-age=' . $cacheSeconds : 'no-store'));
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/** Map a PDO failure to a safe, useful message. Details go to the server log only. */
function db_error(Throwable $e): void {
    error_log('[punishments.php] ' . get_class($e) . ' ' . $e->getCode() . ': ' . $e->getMessage());
    $code = (string)$e->getCode();
    $msg  = strtolower($e->getMessage());
    if ($code === '1045' || strpos($msg, 'access denied for user') !== false && strpos($msg, 'using password') !== false) {
        respond(503, ['ok' => false, 'error' => 'auth_failed', 'message' => 'The website could not log in to the punishment database (wrong username or password).']);
    }
    if ($code === '1044' || $code === '1142' || strpos($msg, 'command denied') !== false || strpos($msg, 'access denied for user') !== false) {
        respond(503, ['ok' => false, 'error' => 'permission_denied', 'message' => 'The database user does not have permission to read the LiteBans tables.']);
    }
    if ($code === '1049' || strpos($msg, 'unknown database') !== false) {
        respond(503, ['ok' => false, 'error' => 'unknown_database', 'message' => 'The configured database name does not exist on the server.']);
    }
    if ($code === '42S02' || $code === '1146' || strpos($msg, "doesn't exist") !== false) {
        respond(503, ['ok' => false, 'error' => 'missing_tables', 'message' => 'LiteBans tables were not found. Check table_prefix matches sql.table_prefix in LiteBans config.yml and that LiteBans has started once against this database.']);
    }
    if ($code === '2002' || $code === '2006' || $code === '2013' || strpos($msg, 'connection') !== false || strpos($msg, 'timed out') !== false || strpos($msg, 'getaddrinfo') !== false) {
        respond(503, ['ok' => false, 'error' => 'connection_failed', 'message' => 'Could not reach the punishment database server (host/port blocked, wrong host, or remote access not allowed for this web host).']);
    }
    if ($code === '42S22' || $code === '1054' || $code === '42000') {
        respond(500, ['ok' => false, 'error' => 'invalid_query', 'message' => 'The LiteBans table layout differs from what the website expects. Check the server log.']);
    }
    respond(503, ['ok' => false, 'error' => 'db_unavailable', 'message' => 'The punishment database is temporarily unavailable.']);
}

// ---- Config (api/config.php or environment variables) ----------------------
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
    'rate_limit_per_minute' => 60,
    'stats_cache_seconds' => 15,
];

// ---- CORS (only when website and API are on different domains) --------------
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && in_array($origin, $cfg['allowed_origins'], true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: GET, OPTIONS');
    header('Access-Control-Allow-Headers: Accept');
}
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') respond(204, []);
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') respond(405, ['ok' => false, 'message' => 'Method not allowed.']);

// ---- Per-IP rate limit ------------------------------------------------------
$limit = (int)$cfg['rate_limit_per_minute'];
if ($limit > 0) {
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    $bucket = sys_get_temp_dir() . '/pegasus_pun_' . hash('sha256', $ip . '|' . gmdate('YmdHi'));
    $hits = is_file($bucket) ? (int)@file_get_contents($bucket) : 0;
    if ($hits >= $limit) {
        header('Retry-After: 30');
        respond(429, ['ok' => false, 'error' => 'rate_limited', 'message' => 'Too many lookups. Please wait a moment and try again.']);
    }
    @file_put_contents($bucket, (string)($hits + 1), LOCK_EX);
}

// ---- Input ------------------------------------------------------------------
$action = (string)($_GET['action'] ?? 'list');
$type   = (string)($_GET['type'] ?? 'bans');
$q      = trim((string)($_GET['q'] ?? ($_GET['username'] ?? '')));
$status = (string)($_GET['status'] ?? 'all');
$tables = ['bans' => 'bans', 'mutes' => 'mutes', 'warnings' => 'warnings', 'kicks' => 'kicks'];

if (!in_array($action, ['list', 'stats', 'history'], true)) respond(400, ['ok' => false, 'message' => 'Invalid action.']);
if (!isset($tables[$type])) respond(400, ['ok' => false, 'message' => 'Invalid punishment type.']);
if (!in_array($status, ['all', 'active', 'expired'], true)) respond(400, ['ok' => false, 'message' => 'Invalid status filter.']);

// Classify the search term: #123 / 123 -> punishment ID, UUID (with or without dashes), otherwise username.
$mode = 'none'; $needle = '';
if ($q !== '') {
    if (preg_match('/^#?(\d{1,10})$/', $q, $m)) {
        $mode = 'id'; $needle = $m[1];
    } elseif (preg_match('/^[0-9a-fA-F]{8}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{4}-?[0-9a-fA-F]{12}$/', $q)) {
        $h = strtolower(str_replace('-', '', $q));
        $mode = 'uuid'; $needle = substr($h,0,8).'-'.substr($h,8,4).'-'.substr($h,12,4).'-'.substr($h,16,4).'-'.substr($h,20,12);
    } elseif (preg_match('/^[A-Za-z0-9_]{1,16}$/', $q)) {
        $mode = 'name'; $needle = $q;
    } else {
        respond(400, ['ok' => false, 'message' => 'Search by Minecraft username, UUID, or punishment ID (e.g. #1234).']);
    }
}
if ($action === 'history' && ($mode === 'none' || $mode === 'id')) {
    respond(400, ['ok' => false, 'message' => 'History needs a username or UUID.']);
}
if ($cfg['host'] === '' || $cfg['database'] === '' || $cfg['username'] === '') {
    respond(503, ['ok' => false, 'error' => 'not_configured', 'message' => 'The punishment database is not configured yet (api/config.php or LITEBANS_DB_* variables missing).']);
}
if (strpos((string)$cfg['host'], ':') !== false && substr_count((string)$cfg['host'], ':') === 1) {
    [$h, $pt] = explode(':', (string)$cfg['host'], 2);
    if (ctype_digit($pt)) { $cfg['host'] = $h; $cfg['port'] = (int)$pt; }
}
$prefix  = preg_replace('/[^A-Za-z0-9_]/', '', (string)$cfg['table_prefix']);
$maxRows = max(1, min(100, (int)$cfg['max_rows']));
$nowMs   = (int)round(microtime(true) * 1000);

// ---- Stats cache (avoids hammering MySQL on every page view) -----------------
$cacheFile = null;
if ($action === 'stats' && (int)$cfg['stats_cache_seconds'] > 0) {
    $cacheFile = sys_get_temp_dir() . '/pegasus_pun_stats_' . hash('sha256', $cfg['host'] . $cfg['database'] . $prefix);
    if (is_file($cacheFile) && (time() - (int)@filemtime($cacheFile)) < (int)$cfg['stats_cache_seconds']) {
        $cached = json_decode((string)@file_get_contents($cacheFile), true);
        if (is_array($cached)) respond(200, $cached, (int)$cfg['stats_cache_seconds']);
    }
}

// ---- Helpers ---------------------------------------------------------------
$iso = static function ($ms): ?string { $ms = (int)$ms; return $ms > 0 ? gmdate('c', intdiv($ms, 1000)) : null; };
$clean = static function ($v): string {
    $v = preg_replace('/[\x00-\x1f]/u', ' ', (string)($v ?? '')) ?? '';
    return trim($v);
};
$consoleName = (string)$cfg['console_name'];

/** Active = flagged active and not past its end time (permanent punishments use until <= 0). */
$activeSql = static function (string $alias = '') use ($nowMs): string {
    $a = $alias === '' ? '' : $alias . '.';
    return "({$a}active = 1 AND ({$a}until <= 0 OR {$a}until > {$nowMs}))";
};

$shape = static function (array $r, string $type, string $nameFallback) use ($nowMs, $iso, $clean, $consoleName): array {
    $until = isset($r['until']) ? (int)$r['until'] : 0;
    $permanent = $type !== 'kicks' && $until < 0;
    $hasExpiry = $until > 0;
    $isActiveFlag = !isset($r['active']) || (int)$r['active'] === 1;
    $removedBy = (string)($r['removed_by_name'] ?? '');
    $removedDate = $r['removed_by_date'] ?? null;
    $autoExpired = $removedBy === '#expired';
    $manuallyRemoved = ($removedBy !== '' && !$autoExpired) || (!empty($removedDate) && !$autoExpired);

    if ($type === 'kicks')                { $status = 'recorded';  $label = 'Kicked'; }
    elseif ($manuallyRemoved)             { $status = 'removed';   $label = 'Removed'; }
    elseif ($autoExpired || ($hasExpiry && $until <= $nowMs) || !$isActiveFlag) { $status = 'expired'; $label = 'Expired'; }
    elseif ($permanent)                   { $status = 'permanent'; $label = 'Permanent'; }
    else                                  { $status = 'active';    $label = $type === 'warnings' ? 'Warned' : 'Active'; }

    $staff = $clean($r['banned_by_name'] ?? '');
    if ($staff === '' || strcasecmp($staff, $consoleName) === 0) $staff = $consoleName;

    $word = ['bans' => 'Ban', 'mutes' => 'Mute', 'warnings' => 'Warning'][$type] ?? '';
    $undo = ['bans' => 'Unbanned', 'mutes' => 'Unmuted', 'warnings' => 'Removed'][$type] ?? 'Removed';
    $expiresLabel = null;
    if ($type === 'kicks') {
        $expiresLabel = '—';
    } else {
        if ($permanent) $expiresLabel = 'Permanent ' . $word;
        if ($manuallyRemoved) {
            $by = $clean($removedBy !== '' ? $removedBy : $consoleName);
            $expiresLabel = $permanent ? ($expiresLabel . ' (' . $undo . ' by ' . $by . ')') : ($undo . ' by ' . $by);
        }
    }
    $isIp = $type === 'bans' && !empty($r['ipban']);

    return [
        'id'               => isset($r['id']) ? (int)$r['id'] : null,
        'type'             => $type,
        'ip_punishment'    => $isIp,
        'player_name'      => $clean($r['player_name'] ?? $nameFallback) ?: $nameFallback,
        'uuid'             => $clean($r['uuid'] ?? ''),
        'reason'           => $clean($r['reason'] ?? '') ?: 'No reason provided',
        'staff_name'       => $staff,
        'issued_at'        => $iso($r['time'] ?? 0),
        'expires_at'       => $hasExpiry ? $iso($until) : null,
        'expires_at_label' => $expiresLabel,
        'removed_by'       => $manuallyRemoved ? $clean($removedBy !== '' ? $removedBy : $consoleName) : null,
        'server'           => $clean($r['server_scope'] ?? '*') ?: '*',
        'status'           => $status,
        'status_label'     => $label,
    ];
};

// ---- Query -----------------------------------------------------------------
try {
    $pdo = new PDO(
        sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $cfg['host'], (int)$cfg['port'], $cfg['database']),
        (string)$cfg['username'], (string)$cfg['password'],
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 5,
        ]
    );
    // Hard guarantee: this endpoint can never write, even if the DB user is over-privileged.
    $pdo->exec('SET SESSION TRANSACTION READ ONLY');

    $nameSql = "(SELECT h.name FROM {$prefix}history h WHERE h.uuid = t.uuid ORDER BY h.date DESC LIMIT 1) AS player_name";

    // Resolve a username/UUID to the UUID list used by every query below.
    $resolveUuids = static function () use ($pdo, $prefix, $mode, $needle): array {
        if ($mode === 'uuid') return [$needle];
        $st = $pdo->prepare("SELECT uuid FROM {$prefix}history WHERE name = ? ORDER BY date DESC LIMIT 5");
        $st->execute([$needle]);
        return array_values(array_unique(array_column($st->fetchAll(), 'uuid')));
    };

    // ===== STATS =====
    if ($action === 'stats') {
        $one = static fn(string $sql) => (int)$pdo->query($sql)->fetchColumn();
        $act = $activeSql();
        $totals = [
            'bans' => $one("SELECT COUNT(*) FROM {$prefix}bans"),
            'mutes' => $one("SELECT COUNT(*) FROM {$prefix}mutes"),
            'warnings' => $one("SELECT COUNT(*) FROM {$prefix}warnings"),
            'kicks' => $one("SELECT COUNT(*) FROM {$prefix}kicks"),
        ];
        $activeBans  = $one("SELECT COUNT(*) FROM {$prefix}bans  WHERE $act");
        $activeMutes = $one("SELECT COUNT(*) FROM {$prefix}mutes WHERE $act");
        $expired = [
            'bans'  => $totals['bans']  - $activeBans,
            'mutes' => $totals['mutes'] - $activeMutes,
        ];

        // Latest activity across all four tables.
        $latest = [];
        foreach ($tables as $key => $name) {
            $rows = $pdo->query("SELECT t.*, $nameSql FROM {$prefix}{$name} t ORDER BY t.time DESC LIMIT 10")->fetchAll();
            foreach ($rows as $r) $latest[] = $shape($r, $key, 'Unknown');
        }
        usort($latest, static fn($a, $b) => strcmp((string)$b['issued_at'], (string)$a['issued_at']));
        $latest = array_slice($latest, 0, 10);

        // Recently punished distinct players.
        $recent = []; $seen = [];
        foreach ($latest as $row) {
            if ($row['uuid'] === '' || isset($seen[$row['uuid']])) continue;
            $seen[$row['uuid']] = true;
            $recent[] = ['player_name' => $row['player_name'], 'uuid' => $row['uuid'], 'type' => $row['type'], 'issued_at' => $row['issued_at']];
        }
        $body = [
            'ok' => true, 'generated_at' => gmdate('c'),
            'totals' => $totals + ['all' => array_sum($totals)],
            'active' => ['bans' => $activeBans, 'mutes' => $activeMutes],
            'expired' => $expired + ['total' => $expired['bans'] + $expired['mutes']],
            'recent_players' => $recent,
            'latest_activity' => $latest,
        ];
        if ($cacheFile) @file_put_contents($cacheFile, json_encode($body), LOCK_EX);
        respond(200, $body, (int)$cfg['stats_cache_seconds']);
    }

    // Tab counters (total records per type).
    $counts = [];
    foreach ($tables as $key => $name) $counts[$key] = (int)$pdo->query("SELECT COUNT(*) FROM {$prefix}{$name}")->fetchColumn();

    // ===== HISTORY (all types for one player) =====
    if ($action === 'history') {
        $uuids = $resolveUuids();
        if (!$uuids) respond(200, ['ok' => true, 'count' => 0, 'counts' => $counts, 'player' => null, 'punishments' => []]);
        $in = implode(',', array_fill(0, count($uuids), '?'));
        $st = $pdo->prepare("SELECT name FROM {$prefix}history WHERE uuid = ? ORDER BY date DESC LIMIT 1");
        $st->execute([$uuids[0]]);
        $playerName = (string)($st->fetchColumn() ?: ($mode === 'name' ? $needle : 'Unknown'));
        $all = [];
        foreach ($tables as $key => $name) {
            $st = $pdo->prepare("SELECT t.* FROM {$prefix}{$name} t WHERE t.uuid IN ($in) ORDER BY t.time DESC LIMIT 100");
            $st->execute($uuids);
            foreach ($st->fetchAll() as $r) $all[] = $shape($r, $key, $playerName);
        }
        usort($all, static fn($a, $b) => strcmp((string)$b['issued_at'], (string)$a['issued_at']));
        respond(200, ['ok' => true, 'count' => count($all), 'counts' => $counts,
            'player' => ['name' => $playerName, 'uuid' => $uuids[0]], 'punishments' => $all]);
    }

    // ===== LIST (one punishment type) =====
    $table = $prefix . $tables[$type];
    $where = []; $params = [];
    if ($mode === 'id') {
        $where[] = 't.id = ?'; $params[] = (int)$needle;
    } elseif ($mode === 'uuid' || $mode === 'name') {
        $uuids = $resolveUuids();
        if (!$uuids) respond(200, ['ok' => true, 'count' => 0, 'counts' => $counts, 'punishments' => []]);
        $where[] = 't.uuid IN (' . implode(',', array_fill(0, count($uuids), '?')) . ')';
        $params = array_merge($params, $uuids);
    }
    if ($type !== 'kicks' && $status === 'active')  $where[] = $activeSql('t');
    if ($type !== 'kicks' && $status === 'expired') $where[] = 'NOT ' . $activeSql('t');
    $sql = "SELECT t.*, $nameSql FROM {$table} t" . ($where ? ' WHERE ' . implode(' AND ', $where) : '')
         . " ORDER BY t.time DESC LIMIT " . $maxRows;
    $st = $pdo->prepare($sql);
    $st->execute($params);
    $rows = $st->fetchAll();
} catch (Throwable $e) {
    db_error($e);
}

$out = [];
foreach ($rows as $r) $out[] = $shape($r, $type, $mode === 'name' ? $needle : 'Unknown');
respond(200, ['ok' => true, 'count' => count($out), 'counts' => $counts, 'punishments' => $out]);
