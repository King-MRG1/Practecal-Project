<?php
declare(strict_types=1);

$env = static function (string $name, string $default = ''): string {
    $value = getenv($name);
    return $value === false ? $default : $value;
};

return [
    'db' => [
        'host' => $env('DB_HOST', '127.0.0.1'),
        'port' => $env('DB_PORT', '3306'),
        'name' => $env('DB_NAME', 'management_app'),
        'user' => $env('DB_USER', 'root'),
        'password' => $env('DB_PASSWORD'),
    ],
    'frontend_origin' => $env('FRONTEND_ORIGIN'),
    'token_ttl_seconds' => (int) $env('TOKEN_TTL_SECONDS', '28800'),
];
