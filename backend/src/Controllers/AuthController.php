<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Auth;
use App\HttpException;
use App\Validator;
use PDO;

final class AuthController
{
    public function __construct(private PDO $db)
    {
    }

    public function login(): array
    {
        $body = Validator::body();
        $email = Validator::email($body);
        $password = Validator::string($body, 'password', true, 255);
        return Auth::login($this->db, (string) $email, (string) $password);
    }

    public function me(array $user): array
    {
        return ['user' => $user];
    }

    public function logout(): array
    {
        Auth::logout($this->db);
        return ['loggedOut' => true];
    }
}
