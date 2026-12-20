<?php
// Diagnostics. Open /api/ping.php            -> PHP + pdo_mysql + config present
//              Open /api/ping.php?db=1       -> also tests the DB login and LiteBans tables.
// Reports WHICH step fails, never credentials or raw errors.
header('Content-Type: application/json'); header('Cache-Control: no-store');
$out = ['php' => true, 'version' => PHP_VERSION, 'pdo_mysql' => extension_loaded('pdo_mysql'), 'config_present' => is_file(__DIR__ . '/config.php')];
if (isset($_GET['db'])) {
    $cfg = is_file(__DIR__ . '/config.php') ? (require __DIR__ . '/config.php') : [];
    $h = $cfg['host'] ?? getenv('LITEBANS_DB_HOST'); $d = $cfg['database'] ?? getenv('LITEBANS_DB_NAME');
    $u = $cfg['username'] ?? getenv('LITEBANS_DB_USER'); $pw = $cfg['password'] ?? getenv('LITEBANS_DB_PASS');
    $pt = (int)($cfg['port'] ?? (getenv('LITEBANS_DB_PORT') ?: 3306)); $px = preg_replace('/[^A-Za-z0-9_]/', '', $cfg['table_prefix'] ?? 'litebans_');
    $out['db'] = ['stage' => 'connect', 'ok' => false];
    try {
        $pdo = new PDO("mysql:host=$h;port=$pt;dbname=$d;charset=utf8mb4", $u, $pw, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_TIMEOUT => 5]);
        $out['db']['stage'] = 'tables'; $found = [];
        foreach (['bans', 'mutes', 'warnings', 'kicks', 'history'] as $t) {
            try { $pdo->query("SELECT 1 FROM {$px}{$t} LIMIT 1"); $found[$t] = true; } catch (Throwable $e) { $found[$t] = false; }
        }
        $out['db']['tables'] = $found; $out['db']['ok'] = !in_array(false, $found, true); $out['db']['stage'] = 'done';
    } catch (Throwable $e) {
        error_log('[ping.php] ' . $e->getCode() . ' ' . $e->getMessage());
        $out['db']['error_code'] = (string)$e->getCode(); // e.g. 1045 = bad login, 2002 = unreachable, 1049 = unknown DB
    }
}
echo json_encode($out);
