<?php
declare(strict_types=1);

namespace App;

final class Response
{
    public static function success(mixed $data = null, int $status = 200): void
    {
        self::send(['success' => true, 'data' => $data, 'error' => null], $status);
    }

    public static function error(string $message, int $status, string $code = 'request_error', mixed $details = null): void
    {
        self::send([
            'success' => false,
            'data' => null,
            'error' => ['message' => $message, 'code' => $code, 'details' => $details],
        ], $status);
    }

    private static function send(array $payload, int $status): void
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }
}
