<?php
declare(strict_types=1);

namespace App\Controllers;

use App\HttpException;
use App\ValidationException;
use App\Validator;

final class DeliveryAgentsController extends UserEntityController
{
    protected function definition(): array
    {
        return [
            'table' => 'delivery_agents',
            'tableId' => 'id',
            'idColumn' => 'd.id',
            'select' => 'd.id, d.user_id AS userId, u.full_name AS delivery, u.email, u.phone, d.company_percent AS companyPercent, (100 - d.company_percent) AS deliveryPercent, d.commission_type AS commissionType, d.vehicle_number AS vehicleNumber, d.address, d.status, (SELECT GROUP_CONCAT(b.name ORDER BY b.name SEPARATOR \', \') FROM delivery_agent_branches db JOIN branches b ON b.id = db.branch_id WHERE db.delivery_agent_id = d.id) AS branch, (SELECT GROUP_CONCAT(db.branch_id ORDER BY db.branch_id SEPARATOR \',\') FROM delivery_agent_branches db WHERE db.delivery_agent_id = d.id) AS branchIds, (SELECT COUNT(*) FROM orders o WHERE o.delivery_agent_id = d.id) AS ordersCount, (SELECT COALESCE(SUM(o.amount), 0) FROM orders o WHERE o.delivery_agent_id = d.id AND o.status = \'Delivered\') AS amount, (SELECT COALESCE(SUM(o.amount * t.receive_fee_percent / 100), 0) FROM orders o JOIN traders t ON t.id = o.trader_id WHERE o.delivery_agent_id = d.id AND o.status = \'Delivered\') AS commission',
            'from' => 'FROM delivery_agents d JOIN users u ON u.id = d.user_id',
            'orderBy' => 'd.id DESC',
            'search' => ['u.full_name', 'u.email', 'u.phone', 'd.vehicle_number'],
            'filters' => ['status' => 'd.status'],
            'fields' => [
                'companyPercent' => ['column' => 'company_percent', 'type' => 'percent'],
                'commissionType' => ['column' => 'commission_type', 'type' => 'enum', 'values' => ['Percentage', 'Fixed fee']],
                'vehicleNumber' => ['column' => 'vehicle_number', 'type' => 'string', 'max' => 80],
                'address' => ['column' => 'address', 'type' => 'string', 'max' => 500],
                'status' => ['column' => 'status', 'type' => 'enum', 'values' => ['Active', 'Inactive']],
            ],
        ];
    }

    public function create(array $body): array
    {
        $allowed = ['delivery', 'email', 'password', 'phone', 'branches', 'companyPercent', 'commissionType', 'vehicleNumber', 'address', 'status'];
        $this->ensureKnownFields($body, $allowed);
        $name = Validator::string($body, 'delivery', true, 160);
        $email = Validator::email($body);
        $phone = Validator::string($body, 'phone', true, 32);
        $password = $this->password($body);
        $branchIds = $this->idList($body, 'branches');
        $this->validateBranchIds($branchIds);
        $status = $this->enum($body, 'status', 'Active', ['Active', 'Inactive']);

        $this->db->beginTransaction();
        try {
            $userId = $this->createUser('Delivery Agent', 'delivery', $name, (string) $email, $phone, $password, $status);
            $statement = $this->db->prepare(
                'INSERT INTO delivery_agents (user_id, company_percent, commission_type, vehicle_number, address, status) VALUES (?, ?, ?, ?, ?, ?)',
            );
            $statement->execute([
                $userId,
                Validator::percentage($body, 'companyPercent', true),
                $this->enum($body, 'commissionType', 'Percentage', ['Percentage', 'Fixed fee']),
                Validator::string($body, 'vehicleNumber', false, 80) ?? '',
                Validator::string($body, 'address', false, 500) ?? '',
                $status,
            ]);
            $id = (int) $this->db->lastInsertId();
            $this->replaceBranches($id, $branchIds);
            $this->db->commit();
            return $this->show($id);
        } catch (\Throwable $error) {
            if ($this->db->inTransaction()) $this->db->rollBack();
            throw $error;
        }
    }

    public function update(int $id, array $body): array
    {
        $this->ensureKnownFields($body, ['delivery', 'email', 'phone', 'branches', 'companyPercent', 'commissionType', 'vehicleNumber', 'address', 'status']);
        $item = $this->show($id);
        $userFields = [];
        if (array_key_exists('delivery', $body)) $userFields['full_name'] = Validator::string($body, 'delivery', true, 160);
        if (array_key_exists('email', $body)) $userFields['email'] = Validator::email($body);
        if (array_key_exists('phone', $body)) $userFields['phone'] = Validator::string($body, 'phone', false, 32);
        if (array_key_exists('status', $body)) {
            $status = Validator::string($body, 'status', true, 12);
            if (!in_array($status, ['Active', 'Inactive'], true)) throw new ValidationException('status is not allowed.');
            $userFields['status'] = $status;
        }
        $branchIds = array_key_exists('branches', $body) ? $this->idList($body, 'branches') : null;
        if ($branchIds !== null) $this->validateBranchIds($branchIds);
        $values = array_intersect_key($body, array_flip(['companyPercent', 'commissionType', 'vehicleNumber', 'address', 'status']));
        if (!$userFields && $branchIds === null && !$values) throw new ValidationException('Provide at least one field to update.');
        $this->db->beginTransaction();
        try {
            $this->updateUser((int) $item['userId'], $userFields);
            if ($values) parent::update($id, $values);
            if ($branchIds !== null) $this->replaceBranches($id, $branchIds);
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

    private function replaceBranches(int $deliveryId, array $branchIds): void
    {
        $delete = $this->db->prepare('DELETE FROM delivery_agent_branches WHERE delivery_agent_id = ?');
        $delete->execute([$deliveryId]);
        $insert = $this->db->prepare('INSERT INTO delivery_agent_branches (delivery_agent_id, branch_id) VALUES (?, ?)');
        foreach ($branchIds as $branchId) $insert->execute([$deliveryId, $branchId]);
    }

    private function enum(array $body, string $key, string $default, array $allowed): string
    {
        $value = Validator::string($body, $key, false, 20) ?? $default;
        if (!in_array($value, $allowed, true)) throw new ValidationException("{$key} is not an allowed value.");
        return $value;
    }
}
