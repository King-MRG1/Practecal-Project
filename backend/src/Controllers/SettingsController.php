<?php
declare(strict_types=1);

namespace App\Controllers;

use App\HttpException;
use App\ValidationException;
use App\Validator;
use PDO;
use PDOException;

final class SettingsController
{
    private const OPTION_KEYS = ['shipping-types', 'payment-types', 'order-statuses', 'branches'];

    public function __construct(private PDO $db)
    {
    }

    public function index(array $query): array
    {
        [$page, $limit] = Validator::pagination($query);
        $term = Validator::string($query, 'q', false, 300);
        $where = '';
        $values = [];
        if ($term !== null && $term !== '') {
            $where = ' WHERE setting_key LIKE ? OR title LIKE ? OR description LIKE ?';
            $values = array_fill(0, 3, '%' . $term . '%');
        }
        $count = $this->db->prepare('SELECT COUNT(*) FROM settings' . $where);
        $count->execute($values);
        $total = (int) $count->fetchColumn();
        $statement = $this->db->prepare(
            'SELECT setting_key AS id, setting_key AS keyName, title, description FROM settings' . $where .
            ' ORDER BY title ASC LIMIT ? OFFSET ?',
        );
        $position = 1;
        foreach ($values as $value) $statement->bindValue($position++, $value);
        $statement->bindValue($position++, $limit, PDO::PARAM_INT);
        $statement->bindValue($position, ($page - 1) * $limit, PDO::PARAM_INT);
        $statement->execute();
        return ['items' => $statement->fetchAll(), 'total' => $total, 'page' => $page, 'limit' => $limit];
    }

    public function options(array $query): array
    {
        $key = Validator::string($query, 'key', true, 80);
        if (!in_array($key, self::OPTION_KEYS, true)) {
            throw new ValidationException('The requested settings option group does not exist.');
        }
        if ($key === 'branches') {
            return $this->db->query("SELECT id AS value, name AS label FROM branches WHERE status = 'Active' ORDER BY name")->fetchAll();
        }
        $statement = $this->db->prepare('SELECT setting_value FROM settings WHERE setting_key = ?');
        $statement->execute([$key]);
        $value = $statement->fetchColumn();
        if ($value === false) throw new HttpException('The settings option group is not configured.', 404, 'not_found');
        $items = json_decode((string) $value, true);
        if (!is_array($items) || !$this->isList($items)) {
            throw new HttpException('The settings option group has an invalid value.', 500, 'invalid_setting');
        }
        return array_map(static function (mixed $item): array {
            if (!is_string($item) || trim($item) === '') {
                throw new HttpException('The settings option group contains an invalid option.', 500, 'invalid_setting');
            }
            return ['value' => $item, 'label' => $item];
        }, $items);
    }

    public function show(array $query): array
    {
        $key = Validator::string($query, 'key', true, 80);
        $statement = $this->db->prepare('SELECT setting_key AS settingKey, title, description, setting_value AS settingValue FROM settings WHERE setting_key = ?');
        $statement->execute([$key]);
        $setting = $statement->fetch();
        if (!$setting) throw new HttpException('The setting was not found.', 404, 'not_found');
        $value = json_decode((string) $setting['settingValue'], true, 512, JSON_THROW_ON_ERROR);
        if ($key === 'branches') {
            $value = $this->db->query("SELECT name FROM branches WHERE status = 'Active' ORDER BY name")->fetchAll(PDO::FETCH_COLUMN);
        }
        $setting['settingValue'] = $value;
        return $setting;
    }

    private function isList(array $items): bool
    {
        foreach (array_keys($items) as $index => $key) {
            if ($index !== $key) return false;
        }
        return true;
    }

    public function update(array $body): array
    {
        $key = Validator::string($body, 'settingKey', true, 80);
        $allowed = ['settingKey', 'title', 'description', 'settingValue'];
        $unknown = array_diff(array_keys($body), $allowed);
        if ($unknown) throw new ValidationException('Unsupported field(s): ' . implode(', ', $unknown) . '.');
        $sets = [];
        $values = [];
        foreach (['title' => 160, 'description' => 500] as $field => $max) {
            if (!array_key_exists($field, $body)) continue;
            $sets[] = "{$field} = ?";
            $values[] = Validator::string($body, $field, true, $max);
        }
        if (array_key_exists('settingValue', $body)) {
            $value = $this->validateSettingValue((string) $key, $body['settingValue']);
            $sets[] = 'setting_value = ?';
            $values[] = json_encode($value, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        }
        if (!$sets) throw new ValidationException('Provide at least one setting field to update.');
        $values[] = $key;
        $statement = $this->db->prepare('UPDATE settings SET ' . implode(', ', $sets) . ' WHERE setting_key = ?');
        $this->db->beginTransaction();
        try {
            if ($key === 'branches' && array_key_exists('settingValue', $body)) {
                $this->syncBranches($value);
            }
            $statement->execute($values);
            if ($statement->rowCount() === 0) {
                $check = $this->db->prepare('SELECT COUNT(*) FROM settings WHERE setting_key = ?');
                $check->execute([$key]);
                if ((int) $check->fetchColumn() === 0) throw new HttpException('The setting was not found.', 404, 'not_found');
            }
            $this->db->commit();
        } catch (PDOException $error) {
            if ($this->db->inTransaction()) $this->db->rollBack();
            if ($error->getCode() === '23000') {
                throw new HttpException('A branch is in use or conflicts with an existing branch.', 409, 'branch_conflict');
            }
            throw $error;
        } catch (\Throwable $error) {
            if ($this->db->inTransaction()) $this->db->rollBack();
            throw $error;
        }
        return ['settingKey' => $key, 'updated' => true];
    }

    private function validateSettingValue(string $key, mixed $value): array
    {
        if (!is_array($value)) throw new ValidationException('settingValue must be a JSON object or list.');
        if ($key === 'delivery-commission') {
            $allowed = ['companyPercent', 'deliveryPercent'];
            if (array_diff(array_keys($value), $allowed)) throw new ValidationException('delivery-commission contains an unsupported field.');
            return [
                'companyPercent' => Validator::percentage($value, 'companyPercent', true),
                'deliveryPercent' => Validator::percentage($value, 'deliveryPercent', true),
            ];
        }
        if (!in_array($key, self::OPTION_KEYS, true) || !$this->isList($value) || count($value) < 1 || count($value) > 100) {
            throw new ValidationException('settingValue must be a non-empty list of at most 100 options.');
        }
        $normalized = [];
        foreach ($value as $item) {
            $text = is_string($item) ? trim($item) : '';
            $length = $text === '' ? 0 : preg_match_all('/./us', $text);
            if ($text === '' || $length === false || $length > 120) {
                throw new ValidationException('Each setting option must be non-empty text of at most 120 characters.');
            }
            $normalized[] = $text;
        }
        if (count(array_unique(array_map('strtolower', $normalized))) !== count($normalized)) {
            throw new ValidationException('Setting options must be unique.');
        }
        return $normalized;
    }

    private function syncBranches(array $names): void
    {
        $existing = $this->db->query("SELECT id, name FROM branches WHERE status = 'Active'")->fetchAll();
        $existingByName = [];
        foreach ($existing as $branch) $existingByName[strtolower($branch['name'])] = (int) $branch['id'];
        $desired = array_fill_keys(array_map('strtolower', $names), true);

        $insert = $this->db->prepare('INSERT INTO branches (name, status) VALUES (?, ?)');
        foreach ($names as $name) {
            if (!isset($existingByName[strtolower($name)])) $insert->execute([$name, 'Active']);
        }
        $delete = $this->db->prepare("DELETE FROM branches WHERE id = ? AND status = 'Active'");
        foreach ($existingByName as $normalizedName => $id) {
            if (!isset($desired[$normalizedName])) $delete->execute([$id]);
        }
    }
}
