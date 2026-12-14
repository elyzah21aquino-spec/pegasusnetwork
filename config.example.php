<?php
// Copy this file to api/config.php and fill in the values from your hosting panel.
// config.php is git-ignored and blocked from web access. NEVER commit real credentials.
//
// Alternatively, set these as environment variables on your host instead of using a file:
// LITEBANS_DB_HOST, LITEBANS_DB_PORT, LITEBANS_DB_NAME, LITEBANS_DB_USER, LITEBANS_DB_PASS

return [
    'host'         => 'YOUR_DATABASE_HOST',      // from the panel's Databases page (not localhost unless same machine)
    'port'         => 3306,
    'database'     => 'YOUR_DATABASE_NAME',
    'username'     => 'YOUR_DATABASE_USER',      // ideally a read-only user (SELECT only)
    'password'     => 'YOUR_DATABASE_PASSWORD',
    'table_prefix' => 'litebans_',               // must match sql.table_prefix in LiteBans config.yml
    'console_name' => 'Console',                 // must match console_sender_name in LiteBans config.yml
    'max_rows'     => 50,
    // Only needed if the website and this API are on DIFFERENT domains. Leave empty for same-domain.
    'allowed_origins' => [
        // 'https://pegasuspvp.net',
        // 'https://www.pegasuspvp.net',
    ],
    // Max lookups per IP per minute.
    'rate_limit_per_minute' => 30,
];
