<?php
declare(strict_types=1);

namespace App\Controllers;

use App\HttpException;
use App\Validator;
use PDOException;

final class EmployeesController extends UserEntityController
{
    protected function definition(): array
    {
        return [
            'table' => 'employees',
            'tableId' => 'id',
            'idColumn' => 'e.id',
            'select' => 'e.id, e.user_id AS userId, u.full_name AS employee, u.email, u.phone, r.id AS roleId, r.name AS role, e.branch_id AS branchId, b.name AS branch, e.bank, e.address, u.status',
            'from' => 'FROM employees e JOIN users u ON u.id = e.user_id JOIN roles r ON r.id = u.role_id LEFT JOIN branches b ON b.id = e.branch_id',
            'orderBy' => 'e.id DESC',
            'search' => ['u.full_name', 'u.email', 'r.name', 'b.name'],
            'filters' => ['branchId' => 'e.branch_id', 'roleId' => 'u.role_id', 'status' => 'u.status'],
            'filterTypes' => ['branchId' => 'int', 'roleId' => 'int'],
            'fields' => [
                'branchId' => ['column' => 'branch_id', 'type' => 'int', 'nullable' => true],
                'bank' => ['column' => 'bank', 'type' => 'string', 'max' => 160],
                'address' => ['column' => 'address', 'type' => 'string', 'max' => 500],
            ],
        ];
    }

    public function create(array $body): array
    {
        $this->ensureKnownFields($body, ['employee', 'email', 'password', 'phone', 'branchId', 'bank', 'roleId', 'address', 'status']);
        $name = Validator::string($body, 'employee', true, 160);
        $email = Validator::email($body);
        $password = $this->password($body);
        $phone = Validator::string($body, 'phone', true, 32);
        $roleId = Validator::integer($body, 'roleId', true, 1);
        $status = Validator::string($body, 'status', false, 12) ?? 'Active';
        if (!in_array($status, ['Active', 'Inactive'], true)) {
            throw new \App\ValidationException('status is not allowed.');
        }
        $role = $this->db->prepare('SELECT id FROM roles WHERE id = ?');
        $role->execute([$roleId]);
        if (!$role->fetchColumn()) throw new HttpException('The selected role does not exist.', 422, 'invalid_role');
        $branchId = Validator::integer($body, 'branchId', false, 1);
        if ($branchId !== null) $this->validateBranchIds([$branchId]);

        $this->db->beginTransaction();
        try {
            $userId = $this->insertEmployeeUser($roleId, $name, (string) $email, $phone, $password, $status);
            $statement = $this->db->prepare('INSERT INTO employees (user_id, branch_id, bank, address) VALUES (?, ?, ?, ?)');
            $statement->execute([
                $userId,
                $branchId,
                Validator::string($body, 'bank', false, 160) ?? '',
                Validator::string($body, 'address', false, 500) ?? '',
            ]);
            $id = (int) $this->db->lastInsertId();
            $this->db->commit();
            return $this->show($id);
        } catch (\Throwable $error) {
            if ($this->db->inTransaction()) $this->db->rollBack();
            throw $error;
        }
    }

    public function update(int $id, array $body): array
    {
        $this->ensureKnownFields($body, ['employee', 'email', 'phone', 'branchId', 'bank', 'roleId', 'address', 'status']);
        $item = $this->show($id);
        $userFields = [];
        if (array_key_exists('employee', $body)) $userFields['full_name'] = Validator::string($body, 'employee', true, 160);
        if (array_key_exists('email', $body)) $userFields['email'] = Validator::email($body);
        if (array_key_exists('phone', $body)) $userFields['phone'] = Validator::string($body, 'phone', false, 32);
        if (array_key_exists('status', $body)) {
            $status = Validator::string($body, 'status', true, 12);
            if (!in_array($status, ['Active', 'Inactive'], true)) throw new \App\ValidationException('status is not allowed.');
            $userFields['status'] = $status;
        }
        if (array_key_exists('roleId', $body)) {
            $roleId = Validator::integer($body, 'roleId', true, 1);
            $check = $this->db->prepare('SELECT COUNT(*) FROM roles WHERE id = ?');
            $check->execute([$roleId]);
            if ((int) $check->fetchColumn() !== 1) throw new HttpException('The selected role does not exist.', 422, 'invalid_role');
            $userFields['role_id'] = $roleId;
        }
        $body = array_intersect_key($body, array_flip(['branchId', 'bank', 'address']));
        if (!$userFields && !$body) throw new \App\ValidationException('Provide at least one field to update.');
        if (array_key_exists('branchId', $body) && $body['branchId'] !== '') $this->validateBranchIds([Validator::integer($body, 'branchId', true, 1)]);
        $this->db->beginTransaction();
        try {
            $this->updateUser((int) $item['userId'], $userFields);
            if ($body) parent::update($id, $body);
            $this->db->commit();
        } catch (\Throwable $error) {
            if ($this->db->inTransaction()) $this->db->rollBack();
            throw $error;
        }
        return $this->show($id);
    }

    public function delete(int $id): array
    {
        return $this->deleteUserEntity($id);
    }

    private function insertEmployeeUser(int $roleId, string $name, string $email, ?string $phone, string $password, string $status): int
    {
        $statement = $this->db->prepare(
            'INSERT INTO users (role_id, email, password_hash, full_name, phone, user_type, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
        );
        try {
            $statement->execute([$roleId, $email, password_hash($password, PASSWORD_DEFAULT), $name, $phone, 'employee', $status]);
        } catch (PDOException $error) {
            if ($error->getCode() === '23000') throw new HttpException('An account with this email already exists.', 409, 'email_conflict');
            throw $error;
        }
        return (int) $this->db->lastInsertId();
    }
}
