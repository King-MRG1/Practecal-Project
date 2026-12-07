<?php
declare(strict_types=1);

namespace App;

final class Validator
{
    public static function body(): array
    {
        $raw = file_get_contents('php://input');
        try {
            $decoded = json_decode($raw === false ? '' : $raw, false, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new ValidationException('Request body must be valid JSON.');
        }
        if (!$decoded instanceof \stdClass) {
            throw new ValidationException('Request body must be a JSON object.');
        }
        return json_decode(json_encode($decoded, JSON_THROW_ON_ERROR), true, 512, JSON_THROW_ON_ERROR);
    }

    public static function string(array $data, string $key, bool $required = false, int $maxLength = 255): ?string
    {
        if (!array_key_exists($key, $data) || $data[$key] === null || $data[$key] === '') {
            if ($required) throw new ValidationException("{$key} is required.");
            return null;
        }
        if (!is_string($data[$key]) && !is_numeric($data[$key])) {
            throw new ValidationException("{$key} must be a string.");
        }
        $value = trim((string) $data[$key]);
        if ($value === '' && $required) throw new ValidationException("{$key} is required.");
        $characterCount = preg_match_all('/./us', $value);
        if ($characterCount === false) throw new ValidationException("{$key} must contain valid UTF-8 text.");
        if ($characterCount > $maxLength) throw new ValidationException("{$key} exceeds {$maxLength} characters.");
        return $value;
    }

    public static function integer(array $data, string $key, bool $required = false, ?int $minimum = null): ?int
    {
        if (!array_key_exists($key, $data) || $data[$key] === null || $data[$key] === '') {
            if ($required) throw new ValidationException("{$key} is required.");
            return null;
        }
        $value = filter_var($data[$key], FILTER_VALIDATE_INT);
        if ($value === false || ($minimum !== null && $value < $minimum)) {
            throw new ValidationException("{$key} must be a valid integer.");
        }
        return $value;
    }

    public static function decimal(
        array $data,
        string $key,
        bool $required = false,
        float $minimum = 0,
        float $maximum = 99999999.99,
        int $scale = 2,
    ): ?float {
        if (!array_key_exists($key, $data) || $data[$key] === null || $data[$key] === '') {
            if ($required) throw new ValidationException("{$key} is required.");
            return null;
        }
        if (!is_numeric($data[$key])) throw new ValidationException("{$key} must be numeric.");
        $value = (float) $data[$key];
        if (!is_finite($value) || $value < $minimum || $value > $maximum) {
            throw new ValidationException("{$key} is outside the allowed range.");
        }
        return round($value, $scale);
    }

    public static function percentage(array $data, string $key, bool $required = false): ?float
    {
        return self::decimal($data, $key, $required, 0, 100);
    }

    public static function email(array $data, string $key = 'email', bool $required = true): ?string
    {
        $value = self::string($data, $key, $required, 254);
        if ($value !== null && filter_var($value, FILTER_VALIDATE_EMAIL) === false) {
            throw new ValidationException("{$key} must be a valid email address.");
        }
        return $value;
    }

    public static function boolean(array $data, string $key, bool $default = false): bool
    {
        if (!array_key_exists($key, $data)) return $default;
        if (!is_bool($data[$key]) && !in_array($data[$key], [0, 1, '0', '1'], true)) {
            throw new ValidationException("{$key} must be a boolean.");
        }
        return filter_var($data[$key], FILTER_VALIDATE_BOOLEAN);
    }

    public static function pagination(array $query): array
    {
        $page = filter_var($query['page'] ?? 1, FILTER_VALIDATE_INT);
        $limit = filter_var($query['limit'] ?? 20, FILTER_VALIDATE_INT);
        if ($page === false || $page < 1) throw new ValidationException('page must be a positive integer.');
        if ($limit === false || $limit < 1 || $limit > 100) {
            throw new ValidationException('limit must be an integer between 1 and 100.');
        }
        return [$page, $limit];
    }

    public static function date(array $data, string $key, bool $required = false): ?string
    {
        $value = self::string($data, $key, $required, 10);
        if ($value === null) return null;
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', $value);
        if (!$date || $date->format('Y-m-d') !== $value) {
            throw new ValidationException("{$key} must use YYYY-MM-DD.");
        }
        return $value;
    }
}
