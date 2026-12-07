<?php
declare(strict_types=1);

namespace App;

use PDO;

final class Auth
{
    public static function login(PDO $db, string $email, string $password): array
    {
        $statement = $db->prepare(
            'SELECT u.id, u.email, u.full_name, u.password_hash, u.user_type, r.id AS role_id, r.name AS role
             FROM users u JOIN roles r ON r.id = u.role_id
             WHERE u.email = ? AND u.status = ? LIMIT 1',
        );
        $statement->execute([$email, 'Active']);
        $user = $statement->fetch();
        if (!$user || !password_verify($password, $user['password_hash'])) {
            throw new HttpException('Email or password is incorrect.', 401, 'invalid_credentials');
        }

        $token = bin2hex(random_bytes(32));
        $config = require dirname(__DIR__) . '/config.php';
        $expires = gmdate('Y-m-d H:i:s', time() + $config['token_ttl_seconds']);
        $insert = $db->prepare('INSERT INTO auth_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)');
        $insert->execute([(int) $user['id'], hash('sha256', $token), $expires]);
        return ['token' => $token, 'user' => self::publicUser($user)];
    }

    public static function requireUser(PDO $db): array
    {
        $token = self::bearerToken();
        if ($token === null) throw new HttpException('A bearer token is required.', 401, 'unauthenticated');
        $statement = $db->prepare(
            'SELECT u.id, u.email, u.full_name, u.user_type, r.id AS role_id, r.name AS role
             FROM auth_tokens t
             JOIN users u ON u.id = t.user_id
             JOIN roles r ON r.id = u.role_id
             WHERE t.token_hash = ? AND t.expires_at > UTC_TIMESTAMP() AND u.status = ? LIMIT 1',
        );
        $statement->execute([hash('sha256', $token), 'Active']);
        $user = $statement->fetch();
        if (!$user) throw new HttpException('The bearer token is invalid or expired.', 401, 'unauthenticated');
        return self::publicUser($user);
    }

    public static function requirePermission(PDO $db, array $user, string $page, string $operation): void
    {
        if (!in_array($operation, ['display', 'add', 'edit', 'delete'], true)) {
            throw new HttpException('Unknown permission operation.', 500, 'invalid_permission_mapping');
        }
        $statement = $db->prepare(
            'SELECT allowed FROM role_permissions WHERE role_id = ? AND page_key = ? AND operation_key = ? LIMIT 1',
        );
        $statement->execute([$user['roleId'], $page, $operation]);
        if ((int) $statement->fetchColumn() !== 1) {
            throw new HttpException('You do not have permission to perform this operation.', 403, 'forbidden');
        }
    }

    public static function logout(PDO $db): void
    {
        $token = self::bearerToken();
        if ($token === null) throw new HttpException('A bearer token is required.', 401, 'unauthenticated');
        $statement = $db->prepare('DELETE FROM auth_tokens WHERE token_hash = ?');
        $statement->execute([hash('sha256', $token)]);
    }

    private static function bearerToken(): ?string
    {
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        if ($header === '' && function_exists('getallheaders')) {
            $headers = getallheaders();
            $header = $headers['Authorization'] ?? $headers['authorization'] ?? '';
        }
        if (!preg_match('/^Bearer\s+([a-f0-9]{64})$/i', trim($header), $matches)) return null;
        return $matches[1];
    }

    private static function publicUser(array $user): array
    {
        return [
            'id' => (int) $user['id'],
            'email' => $user['email'],
            'name' => $user['full_name'],
            'userType' => $user['user_type'],
            'roleId' => (int) $user['role_id'],
            'role' => $user['role'],
        ];
    }
}
