<?php
declare(strict_types=1);

namespace App\Controllers;

use App\HttpException;
use App\ValidationException;
use App\Validator;

final class TradersController extends UserEntityController
{
    protected function definition(): array
    {
        return [
            'table' => 'traders',
            'tableId' => 'id',
            'idColumn' => 't.id',
            'select' => 't.id, t.user_id AS userId, u.full_name AS trader, t.store_name AS store, u.email, u.phone, t.governorate_id AS governorateId, g.name AS governorate, t.city_id AS cityId, c.name AS city, t.address, t.receive_fee_percent AS receiveFeePercent, t.rejection_percent AS rejectionPercent, t.special_pricing AS specialPricing, t.pricing_governorate_id AS pricingGovernorateId, t.pricing_city_id AS pricingCityId, t.special_price AS specialPrice, t.status, t.send_report AS sendReport, (SELECT COUNT(*) FROM orders o WHERE o.trader_id = t.id) AS ordersCount',
            'from' => 'FROM traders t JOIN users u ON u.id = t.user_id JOIN cities c ON c.id = t.city_id JOIN governorates g ON g.id = t.governorate_id',
            'orderBy' => 't.id DESC',
            'search' => ['u.full_name', 't.store_name', 'u.email', 'c.name', 'g.name'],
            'filters' => ['governorateId' => 't.governorate_id', 'cityId' => 't.city_id', 'status' => 't.status'],
            'filterTypes' => ['governorateId' => 'int', 'cityId' => 'int'],
            'fields' => [
                'store' => ['column' => 'store_name', 'type' => 'string', 'required' => true, 'max' => 160],
                'governorateId' => ['column' => 'governorate_id', 'type' => 'int', 'required' => true],
                'cityId' => ['column' => 'city_id', 'type' => 'int', 'required' => true],
                'address' => ['column' => 'address', 'type' => 'string', 'max' => 500],
                'receiveFeePercent' => ['column' => 'receive_fee_percent', 'type' => 'percent', 'required' => true],
                'rejectionPercent' => ['column' => 'rejection_percent', 'type' => 'percent', 'required' => true],
                'specialPricing' => ['column' => 'special_pricing', 'type' => 'bool'],
                'pricingGovernorateId' => ['column' => 'pricing_governorate_id', 'type' => 'int', 'nullable' => true],
                'pricingCityId' => ['column' => 'pricing_city_id', 'type' => 'int', 'nullable' => true],
                'specialPrice' => ['column' => 'special_price', 'type' => 'money', 'nullable' => true],
                'sendReport' => ['column' => 'send_report', 'type' => 'enum', 'values' => ['Enabled', 'Disabled']],
                'status' => ['column' => 'status', 'type' => 'enum', 'values' => ['Active', 'Inactive']],
            ],
        ];
    }

    public function create(array $body): array
    {
        $allowed = ['trader', 'store', 'email', 'password', 'phone', 'governorateId', 'cityId', 'address', 'receiveFeePercent', 'rejectionPercent', 'specialPricing', 'pricingGovernorateId', 'pricingCityId', 'specialPrice', 'status', 'sendReport'];
        $this->ensureKnownFields($body, $allowed);
        $name = Validator::string($body, 'trader', true, 160);
        $store = Validator::string($body, 'store', true, 160);
        $email = Validator::email($body);
        $password = $this->password($body);
        $phone = Validator::string($body, 'phone', false, 32);
        $governorateId = Validator::integer($body, 'governorateId', true, 1);
        $cityId = Validator::integer($body, 'cityId', true, 1);
        $status = $this->enum($body, 'status', 'Active', ['Active', 'Inactive']);
        $this->validateLocation($governorateId, $cityId);

        $this->db->beginTransaction();
        try {
            $userId = $this->createUser('Trader', 'trader', $name, $email, $phone, $password, $status);
            $statement = $this->db->prepare(
                'INSERT INTO traders (user_id, store_name, governorate_id, city_id, address, receive_fee_percent, rejection_percent, special_pricing, pricing_governorate_id, pricing_city_id, special_price, send_report, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            );
            $statement->execute([
                $userId,
                $store,
                $governorateId,
                $cityId,
                Validator::string($body, 'address', false, 500) ?? '',
                Validator::percentage($body, 'receiveFeePercent', true),
                Validator::percentage($body, 'rejectionPercent', true),
                Validator::boolean($body, 'specialPricing'),
                Validator::integer($body, 'pricingGovernorateId', false, 1),
                Validator::integer($body, 'pricingCityId', false, 1),
                Validator::decimal($body, 'specialPrice'),
                $this->enum($body, 'sendReport', 'Enabled', ['Enabled', 'Disabled']),
                $status,
            ]);
            $id = (int) $this->db->lastInsertId();
            $this->db->commit();
            return $this->show($id);
        } catch (\Throwable $error) {
            if ($this->db->inTransaction()) $this->db->rollBack();
            throw $error;
        }
    }

    public function showForUser(int $id, array $user): array
    {
        $item = $this->show($id);
        if ($user['userType'] === 'trader' && (int) $item['id'] !== $this->traderIdForUser((int) $user['id'])) {
            throw new HttpException('The requested trader was not found.', 404, 'not_found');
        }
        return $item;
    }

    public function update(int $id, array $body): array
    {
        $allowed = ['trader', 'store', 'email', 'password', 'phone', 'governorateId', 'cityId', 'address', 'receiveFeePercent', 'rejectionPercent', 'specialPricing', 'pricingGovernorateId', 'pricingCityId', 'specialPrice', 'status', 'sendReport'];
        $this->ensureKnownFields($body, $allowed);
        $this->show($id);
        $this->db->beginTransaction();
        try {
            $item = $this->show($id);
            $userFields = [];
            if (array_key_exists('trader', $body)) $userFields['full_name'] = Validator::string($body, 'trader', true, 160);
            if (array_key_exists('email', $body)) $userFields['email'] = Validator::email($body);
            if (array_key_exists('phone', $body)) $userFields['phone'] = Validator::string($body, 'phone', false, 32);
            if (array_key_exists('password', $body) && $body['password'] !== '') $userFields['password_hash'] = password_hash($this->password($body), PASSWORD_DEFAULT);
            if (array_key_exists('status', $body)) {
                $status = Validator::string($body, 'status', true, 12);
                if (!in_array($status, ['Active', 'Inactive'], true)) throw new ValidationException('status is not allowed.');
                $userFields['status'] = $status;
            }
            if ($userFields) {
                $this->updateUser((int) $item['userId'], $userFields);
            }
            unset($body['trader'], $body['email'], $body['phone'], $body['password']);
            if ($body) {
                $this->validateEditedLocation($id, $body);
                parent::update($id, $body);
            }
            if (!$userFields && !$body) throw new ValidationException('Provide at least one field to update.');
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

    protected function scope(array $query, array $user): array
    {
        if ($user['userType'] !== 'trader') return ['', []];
        return ['t.id = ?', [$this->traderIdForUser((int) $user['id'])]];
    }

    private function traderIdForUser(int $userId): int
    {
        $statement = $this->db->prepare('SELECT id FROM traders WHERE user_id = ?');
        $statement->execute([$userId]);
        $id = $statement->fetchColumn();
        if ($id === false) throw new HttpException('Trader account is unavailable.', 403, 'forbidden');
        return (int) $id;
    }

    private function validateEditedLocation(int $id, array $body): void
    {
        $item = $this->show($id);
        $governorateId = Validator::integer($body, 'governorateId', false, 1) ?? (int) $item['governorateId'];
        $cityId = Validator::integer($body, 'cityId', false, 1) ?? (int) $item['cityId'];
        if (array_key_exists('governorateId', $body) || array_key_exists('cityId', $body)) {
            $this->validateLocation($governorateId, $cityId);
        }
    }

    private function enum(array $body, string $key, string $default, array $allowed): string
    {
        $value = Validator::string($body, $key, false, 20) ?? $default;
        if (!in_array($value, $allowed, true)) throw new ValidationException("{$key} is not an allowed value.");
        return $value;
    }
}
