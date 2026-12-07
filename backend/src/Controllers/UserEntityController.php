<?php
declare(strict_types=1);

namespace App\Controllers;

use App\HttpException;
use App\ValidationException;
use App\Validator;
use PDO;
use PDOException;

abstract class UserEntityController extends EntityController
{
    protected function createUser(
        string $roleName,
        string $userType,
        string $name,
        string $email,
        ?string $phone,
        string $password,
        string $status = 'Active',
    ): int {
        $role = $this->db->prepare('SELECT id FROM roles WHERE name = ? LIMIT 1');
        $role->execute([$roleName]);
        $roleId = $role->fetchColumn();
        if ($roleId === false) throw new HttpException('The required account role is not configured.', 500, 'missing_role');
        $statement = $this->db->prepare(
            'INSERT INTO users (role_id, email, password_hash, full_name, phone, user_type, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
        );
        try {
            $statement->execute([
                (int) $roleId,
                $email,
                password_hash($password, PASSWORD_DEFAULT),
                $name,
                $phone,
                $userType,
                $status,
            ]);
        } catch (PDOException $error) {
            if ($error->getCode() === '23000') throw new HttpException('An account with this email already exists.', 409, 'email_conflict');
            throw $error;
        }
        return (int) $this->db->lastInsertId();
    }

    protected function password(array $body): string
    {
        if (!isset($body['password']) || !is_string($body['password'])) {
            throw new ValidationException('password is required.');
        }
        if (strlen($body['password']) < 8 || strlen($body['password']) > 255) {
            throw new ValidationException('password must be between 8 and 255 characters.');
        }
        return $body['password'];
    }

    protected function idList(array $body, string $key): array
    {
        $values = $body[$key] ?? [];
        if (!is_array($values)) throw new ValidationException("{$key} must be a list of IDs.");
        $ids = [];
        foreach ($values as $value) {
            $id = filter_var($value, FILTER_VALIDATE_INT);
            if ($id === false || $id < 1) throw new ValidationException("{$key} contains an invalid ID.");
            $ids[$id] = $id;
        }
        return array_values($ids);
    }

    protected function updateUser(int $id, array $fields): void
    {
        if (!$fields) return;
        $assignments = [];
        foreach ($fields as $column => $_) $assignments[] = "{$column} = ?";
        $values = array_values($fields);
        $values[] = $id;
        $statement = $this->db->prepare('UPDATE users SET ' . implode(', ', $assignments) . ' WHERE id = ?');
        try {
            $statement->execute($values);
        } catch (PDOException $error) {
            if ($error->getCode() === '23000') throw new HttpException('An account with this email already exists.', 409, 'email_conflict');
            throw $error;
        }
    }

    protected function deleteUserEntity(int $id): array
    {
        $item = $this->show($id);
        $statement = $this->db->prepare('DELETE FROM users WHERE id = ?');
        try {
            $statement->execute([(int) $item['userId']]);
        } catch (PDOException $error) {
            if ($error->getCode() === '23000') {
                throw new HttpException('This account is referenced by other records and cannot be deleted.', 409, 'record_in_use');
            }
            throw $error;
        }
        return ['id' => $id, 'deleted' => true];
    }

    protected function ensureKnownFields(array $body, array $allowed): void
    {
        $unknown = array_diff(array_keys($body), $allowed);
        if ($unknown) throw new ValidationException('Unsupported field(s): ' . implode(', ', $unknown) . '.');
    }

    protected function validateLocation(int $governorateId, int $cityId): void
    {
        $statement = $this->db->prepare('SELECT COUNT(*) FROM cities WHERE id = ? AND governorate_id = ?');
        $statement->execute([$cityId, $governorateId]);
        if ((int) $statement->fetchColumn() !== 1) {
            throw new ValidationException('The city does not belong to the selected governorate.');
        }
    }

    protected function validateBranchIds(array $branchIds): void
    {
        if (!$branchIds) return;
        $placeholders = implode(',', array_fill(0, count($branchIds), '?'));
        $statement = $this->db->prepare("SELECT COUNT(*) FROM branches WHERE status = 'Active' AND id IN ({$placeholders})");
        $statement->execute($branchIds);
        if ((int) $statement->fetchColumn() !== count($branchIds)) {
            throw new ValidationException('One or more selected branches do not exist or are inactive.');
        }
    }
}
