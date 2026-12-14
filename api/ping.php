<?php
// Open /api/ping.php in your browser. If you see {"php":true} then PHP works on your host.
header('Content-Type: application/json');
echo json_encode(['php' => true, 'version' => PHP_VERSION, 'pdo_mysql' => extension_loaded('pdo_mysql'), 'config_present' => is_file(__DIR__ . '/config.php')]);
