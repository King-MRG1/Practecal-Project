<?php
declare(strict_types=1);

namespace App;

final class Cors
{
    public static function handle(): void
    {
        $config = require dirname(__DIR__) . '/config.php';
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        $allowed = $config['frontend_origin'];
        header('Vary: Origin');
        if ($allowed === '') {
            header('Access-Control-Allow-Origin: *');
        } elseif ($origin === $allowed) {
            header("Access-Control-Allow-Origin: {$allowed}");
        }
        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Accept, Content-Type, Authorization');
        header('Access-Control-Max-Age: 600');
        if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
            http_response_code(204);
            exit;
        }
    }
}
