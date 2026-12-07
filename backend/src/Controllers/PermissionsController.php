<?php
declare(strict_types=1);

namespace App\Controllers;

use App\HttpException;
use App\ValidationException;
use App\Validator;
use PDO;

final class PermissionsController
{
    private const PAGES = [
        'Control Panel',
        'Orders',
        'Employees',
        'Traders',
        'Delivery Agents',
        'Cities',
        'Regions',
        'Trader View',
        'Settings',
        'Permissions',
        'Financial Report',
    ];

    private const OPERATIONS = ['display', 'add', 'edit', 'delete'];

    public function __construct(private PDO $db)
    {
    }

    public function index(array $query): array
    {
        [$page, $limit] = Validator::pagination($query);
        $count = (int) $this->db->query('SELECT COUNT(*) FROM roles')->fetchColumn();
        $rolesStatement = $this->db->prepare('SELECT id, name AS role FROM roles ORDER BY name LIMIT ? OFFSET ?');
        $rolesStatement->bindValue(1, $limit, PDO::PARAM_INT);
        $rolesStatement->bindValue(2, ($page - 1) * $limit, PDO::PARAM_INT);
        $rolesStatement->execute();
        $roles = $rolesStatement->fetchAll();
        $permissionsStatement = $this->db->query('SELECT role_id, page_key, operation_key, allowed FROM role_permissions');
        $matrices = [];
        foreach ($permissionsStatement->fetchAll() as $row) {
            $roleId = (int) $row['role_id'];
            $key = "{$roleId}:{$row['page_key']}:{$row['operation_key']}";
            $matrices[$roleId][$key] = (bool) $row['allowed'];
        }
        $items = array_map(static function (array $role) use ($matrices): array {
            $roleId = (int) $role['id'];
            return [
                'id' => $roleId,
                'roleId' => $roleId,
                'role' => $role['role'],
                'matrix' => $matrices[$roleId] ?? [],
            ];
        }, $roles);
        return ['items' => $items, 'total' => $count, 'page' => $page, 'limit' => $limit];
    }

    public function save(array $body): array
    {
        if (array_diff(array_keys($body), ['matrix'])) throw new ValidationException('Only a permission matrix can be updated.');
        $matrix = $body['matrix'] ?? null;
        if (!is_array($matrix) || count($matrix) > 5000) {
            throw new ValidationException('matrix must be a permission map with no more than 5000 entries.');
        }
        $upsert = $this->db->prepare(
            'INSERT INTO role_permissions (role_id, page_key, operation_key, allowed) VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE allowed = VALUES(allowed)',
        );
        $this->db->beginTransaction();
        try {
            foreach ($matrix as $key => $allowed) {
                if (!is_string($key) || !is_bool($allowed)) {
                    throw new ValidationException('Each permission must be a boolean keyed by roleId:page:operation.');
                }
                $parts = explode(':', $key);
                if (count($parts) !== 3) throw new ValidationException("Invalid permission key: {$key}.");
                $roleId = filter_var($parts[0], FILTER_VALIDATE_INT);
                [$page, $operation] = [$parts[1], $parts[2]];
                if ($roleId === false || $roleId < 1 || !in_array($page, self::PAGES, true) || !in_array($operation, self::OPERATIONS, true)) {
                    throw new ValidationException("Invalid permission key: {$key}.");
                }
                $upsert->execute([$roleId, $page, $operation, $allowed]);
            }
            $this->db->commit();
        } catch (\Throwable $error) {
            if ($this->db->inTransaction()) $this->db->rollBack();
            if ($error instanceof \PDOException && $error->getCode() === '23000') {
                throw new HttpException('A role in the permission matrix does not exist.', 422, 'invalid_role');
            }
            throw $error;
        }
        return ['saved' => count($matrix)];
    }
}
