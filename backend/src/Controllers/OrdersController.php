<?php
declare(strict_types=1);

namespace App\Controllers;

use App\HttpException;
use App\ValidationException;
use App\Validator;

final class OrdersController extends EntityController
{
    protected function definition(): array
    {
        return [
            'table' => 'orders',
            'tableId' => 'id',
            'idColumn' => 'o.id',
            'select' => 'o.id, o.order_number AS orderNumber, o.trader_id AS traderId, o.delivery_agent_id AS deliveryId, o.governorate_id AS governorateId, o.city_id AS cityId, o.region_id AS regionId, o.branch_id AS branchId, o.customer, o.phone, o.phone2, o.email, o.address, o.inside_street AS insideStreet, o.amount, o.shipping_fee AS shippingFee, o.total_weight AS totalWeight, o.shipping_type AS shippingType, o.payment_type AS paymentType, o.status, o.order_date AS date, o.notes, tu.full_name AS trader, g.name AS governorate, c.name AS city, r.name AS region, b.name AS branch, du.full_name AS delivery',
            'from' => 'FROM orders o JOIN traders t ON t.id = o.trader_id JOIN users tu ON tu.id = t.user_id JOIN governorates g ON g.id = o.governorate_id JOIN cities c ON c.id = o.city_id JOIN regions r ON r.id = o.region_id JOIN branches b ON b.id = o.branch_id LEFT JOIN delivery_agents d ON d.id = o.delivery_agent_id LEFT JOIN users du ON du.id = d.user_id',
            'orderBy' => 'o.order_date DESC, o.id DESC',
            'search' => ['o.order_number', 'tu.full_name', 'o.customer', 'c.name', 'r.name'],
            'filters' => [
                'status' => 'o.status',
                'branchId' => 'o.branch_id',
                'traderId' => 'o.trader_id',
                'deliveryId' => 'o.delivery_agent_id',
                'startDate' => 'o.order_date',
                'endDate' => 'o.order_date',
            ],
            'filterTypes' => ['branchId' => 'int', 'traderId' => 'int', 'deliveryId' => 'int', 'startDate' => 'date', 'endDate' => 'date'],
            'filterOperators' => ['startDate' => '>=', 'endDate' => '<='],
            'fields' => [],
        ];
    }

    public function create(array $body, array $user): array
    {
        $allowed = ['traderId', 'customer', 'phone', 'phone2', 'email', 'governorateId', 'cityId', 'regionId', 'branchId', 'address', 'insideStreet', 'products', 'amount', 'totalWeight', 'shippingType', 'paymentType', 'notes'];
        $unknown = array_diff(array_keys($body), $allowed);
        if ($unknown) throw new ValidationException('Unsupported field(s): ' . implode(', ', $unknown) . '.');

        $traderId = $user['userType'] === 'trader'
            ? $this->traderIdForUser((int) $user['id'])
            : Validator::integer($body, 'traderId', true, 1);
        if ($user['userType'] === 'trader' && isset($body['traderId']) && (int) $body['traderId'] !== $traderId) {
            throw new HttpException('A trader can only create orders for their own account.', 403, 'forbidden');
        }

        $customer = Validator::string($body, 'customer', true, 160);
        $phone = Validator::string($body, 'phone', true, 32);
        $phone2 = Validator::string($body, 'phone2', false, 32);
        $email = Validator::email($body, 'email', false);
        $governorateId = Validator::integer($body, 'governorateId', true, 1);
        $cityId = Validator::integer($body, 'cityId', true, 1);
        $regionId = Validator::integer($body, 'regionId', true, 1);
        $branchId = Validator::integer($body, 'branchId', true, 1);
        $address = Validator::string($body, 'address', true, 500);
        $amount = Validator::decimal($body, 'amount', true);
        $totalWeight = Validator::decimal($body, 'totalWeight', true, 0, 9999999.999, 3);
        $shippingType = Validator::string($body, 'shippingType', true, 120);
        $paymentType = Validator::string($body, 'paymentType', true, 120);
        $notes = Validator::string($body, 'notes', false, 5000) ?? '';
        $products = $this->validateProducts($body['products'] ?? null);
        $insideStreet = Validator::boolean($body, 'insideStreet');

        $this->validateLocation($governorateId, $cityId);
        $location = $this->db->prepare('SELECT r.shipping_fee FROM regions r WHERE r.id = ? AND r.city_id = ?');
        $location->execute([$regionId, $cityId]);
        $shippingFee = $location->fetchColumn();
        if ($shippingFee === false) throw new ValidationException('The region does not belong to the selected city.');
        $branch = $this->db->prepare("SELECT COUNT(*) FROM branches WHERE id = ? AND status = 'Active'");
        $branch->execute([$branchId]);
        if ((int) $branch->fetchColumn() !== 1) throw new ValidationException('The selected branch is unavailable.');
        $this->assertSettingOption('shipping-types', $shippingType);
        $this->assertSettingOption('payment-types', $paymentType);
        $status = $this->defaultStatus();

        $this->db->beginTransaction();
        try {
            $number = 'ORD-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(4)));
            $insert = $this->db->prepare(
                'INSERT INTO orders (order_number, trader_id, governorate_id, city_id, region_id, branch_id, customer, phone, phone2, email, address, inside_street, amount, shipping_fee, total_weight, shipping_type, payment_type, status, order_date, notes)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_DATE(), ?)',
            );
            $insert->execute([
                $number,
                $traderId,
                $governorateId,
                $cityId,
                $regionId,
                $branchId,
                $customer,
                $phone,
                $phone2,
                $email,
                $address,
                $insideStreet,
                $amount,
                $shippingFee,
                $totalWeight,
                $shippingType,
                $paymentType,
                $status,
                $notes,
            ]);
            $id = (int) $this->db->lastInsertId();
            $productInsert = $this->db->prepare('INSERT INTO order_products (order_id, name, quantity, weight) VALUES (?, ?, ?, ?)');
            foreach ($products as $product) {
                $productInsert->execute([$id, $product['name'], $product['quantity'], $product['weight']]);
            }
            $this->db->commit();
            return $this->show($id);
        } catch (\Throwable $error) {
            if ($this->db->inTransaction()) $this->db->rollBack();
            throw $error;
        }
    }

    public function showForUser(int $id, array $user): array
    {
        $scope = $this->userScope($user);
        $definition = $this->definition();
        $statement = $this->db->prepare(
            'SELECT ' . $definition['select'] . ' ' . $definition['from'] . ' WHERE o.id = ?' .
            ($scope['sql'] === '' ? '' : ' AND ' . $scope['sql']) . ' LIMIT 1',
        );
        $statement->execute([$id, ...$scope['values']]);
        $item = $statement->fetch();
        if (!$item) throw new HttpException('The requested order was not found.', 404, 'not_found');
        return $item;
    }

    public function updateForUser(int $id, array $body, array $user): array
    {
        $allowed = ['status', 'deliveryId'];
        $unknown = array_diff(array_keys($body), $allowed);
        if ($unknown) throw new ValidationException('Unsupported field(s): ' . implode(', ', $unknown) . '.');
        $order = $this->showForUser($id, $user);
        $sets = [];
        $values = [];
        if (array_key_exists('status', $body)) {
            $status = Validator::string($body, 'status', true, 80);
            $this->assertSettingOption('order-statuses', $status);
            $sets[] = 'status = ?';
            $values[] = $status;
        }
        if (array_key_exists('deliveryId', $body)) {
            if ($user['userType'] === 'delivery') {
                throw new HttpException('Delivery agents cannot reassign orders.', 403, 'forbidden');
            }
            $deliveryId = Validator::integer($body, 'deliveryId', false, 1);
            if ($deliveryId !== null) $this->validateDeliveryBranch($deliveryId, (int) $order['branchId']);
            $sets[] = 'delivery_agent_id = ?';
            $values[] = $deliveryId;
        }
        if (!$sets) throw new ValidationException('Provide a status or deliveryId to update.');
        $values[] = $id;
        $scope = $this->userScope($user);
        $statement = $this->db->prepare(
            'UPDATE orders SET ' . implode(', ', $sets) . ' WHERE id = ?' .
            ($scope['sql'] === '' ? '' : ' AND ' . $scope['sql']),
        );
        $statement->execute([...$values, ...$scope['values']]);
        return $this->showForUser($id, $user);
    }

    public function deleteForUser(int $id, array $user): array
    {
        $this->showForUser($id, $user);
        return parent::delete($id);
    }

    protected function scope(array $query, array $user): array
    {
        $scope = $this->userScope($user);
        return [$scope['sql'], $scope['values']];
    }

    private function userScope(array $user): array
    {
        if ($user['userType'] === 'trader') {
            return ['o.trader_id = ?', [$this->traderIdForUser((int) $user['id'])]];
        }
        if ($user['userType'] === 'delivery') {
            $statement = $this->db->prepare('SELECT id FROM delivery_agents WHERE user_id = ?');
            $statement->execute([$user['id']]);
            $id = $statement->fetchColumn();
            if ($id === false) throw new HttpException('Delivery-agent account is unavailable.', 403, 'forbidden');
            return ['o.delivery_agent_id = ?', [(int) $id]];
        }
        return ['', []];
    }

    private function traderIdForUser(int $userId): int
    {
        $statement = $this->db->prepare('SELECT id FROM traders WHERE user_id = ?');
        $statement->execute([$userId]);
        $id = $statement->fetchColumn();
        if ($id === false) throw new HttpException('Trader account is unavailable.', 403, 'forbidden');
        return (int) $id;
    }

    private function validateProducts(mixed $value): array
    {
        if (!is_array($value) || count($value) === 0 || count($value) > 100) {
            throw new ValidationException('products must contain between 1 and 100 products.');
        }
        $products = [];
        foreach ($value as $index => $product) {
            if (!is_array($product)) throw new ValidationException("products[{$index}] must be an object.");
            $products[] = [
                'name' => Validator::string($product, 'name', true, 160),
                'quantity' => Validator::integer($product, 'quantity', true, 1),
                'weight' => Validator::decimal($product, 'weight', true, 0, 9999999.999, 3),
            ];
        }
        return $products;
    }

    private function assertSettingOption(string $key, string $value): void
    {
        $statement = $this->db->prepare('SELECT setting_value FROM settings WHERE setting_key = ?');
        $statement->execute([$key]);
        $options = json_decode((string) $statement->fetchColumn(), true);
        if (!is_array($options) || !in_array($value, $options, true)) {
            throw new ValidationException("{$value} is not a configured {$key} option.");
        }
    }

    private function defaultStatus(): string
    {
        $statement = $this->db->prepare('SELECT setting_value FROM settings WHERE setting_key = ?');
        $statement->execute(['order-statuses']);
        $statuses = json_decode((string) $statement->fetchColumn(), true);
        if (!is_array($statuses) || !$statuses || !is_string($statuses[0])) {
            throw new HttpException('No default order status is configured.', 500, 'missing_order_status');
        }
        return $statuses[0];
    }

    private function validateDeliveryBranch(int $deliveryId, int $branchId): void
    {
        $statement = $this->db->prepare(
            "SELECT COUNT(*) FROM delivery_agents d
             JOIN users u ON u.id = d.user_id
             JOIN delivery_agent_branches db ON db.delivery_agent_id = d.id
             WHERE d.id = ? AND db.branch_id = ? AND d.status = 'Active' AND u.status = 'Active'",
        );
        $statement->execute([$deliveryId, $branchId]);
        if ((int) $statement->fetchColumn() !== 1) {
            throw new ValidationException('The delivery agent does not serve this branch.');
        }
    }

}
