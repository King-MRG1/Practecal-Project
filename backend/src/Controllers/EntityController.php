<?php
declare(strict_types=1);

namespace App\Controllers;

use App\HttpException;
use App\ValidationException;
use App\Validator;
use PDO;
use PDOException;

abstract class EntityController
{
    public function __construct(protected PDO $db)
    {
    }

    abstract protected function definition(): array;

    public function index(array $query, array $user): array
    {
        $definition = $this->definition();
        [$page, $limit] = Validator::pagination($query);
        $conditions = [];
        $values = [];
        $term = Validator::string($query, 'q', false, 500);
        if ($term !== null && $term !== '') {
            $conditions[] = '(' . implode(' OR ', array_map(
                static fn(string $column): string => "{$column} LIKE ?",
                $definition['search'],
            )) . ')';
            foreach ($definition['search'] as $_) $values[] = '%' . $term . '%';
        }
        foreach ($definition['filters'] as $key => $column) {
            if (!array_key_exists($key, $query) || $query[$key] === '') continue;
            $type = $definition['filterTypes'][$key] ?? 'string';
            $operator = $definition['filterOperators'][$key] ?? '=';
            if (!in_array($operator, ['=', '>=', '<='], true)) {
                throw new HttpException('Invalid filter configuration.', 500, 'invalid_filter_configuration');
            }
            $conditions[] = "{$column} {$operator} ?";
            $values[] = match ($type) {
                'int' => Validator::integer($query, $key, true, 1),
                'date' => Validator::date($query, $key, true),
                default => Validator::string($query, $key, true, 160),
            };
        }
        [$scopeSql, $scopeValues] = $this->scope($query, $user);
        if ($scopeSql !== '') $conditions[] = $scopeSql;
        $values = [...$values, ...$scopeValues];
        $where = $conditions ? ' WHERE ' . implode(' AND ', $conditions) : '';

        $count = $this->db->prepare('SELECT COUNT(*) ' . $definition['from'] . $where);
        $count->execute($values);
        $total = (int) $count->fetchColumn();

        $statement = $this->db->prepare(
            'SELECT ' . $definition['select'] . ' ' . $definition['from'] . $where .
            ' ORDER BY ' . $definition['orderBy'] . ' LIMIT ? OFFSET ?',
        );
        $index = 1;
        foreach ($values as $value) $statement->bindValue($index++, $value);
        $statement->bindValue($index++, $limit, PDO::PARAM_INT);
        $statement->bindValue($index, ($page - 1) * $limit, PDO::PARAM_INT);
        $statement->execute();
        return [
            'items' => $statement->fetchAll(),
            'total' => $total,
            'page' => $page,
            'limit' => $limit,
        ];
    }

    public function show(int $id): array
    {
        $definition = $this->definition();
        $statement = $this->db->prepare(
            'SELECT ' . $definition['select'] . ' ' . $definition['from'] . ' WHERE ' . $definition['idColumn'] . ' = ? LIMIT 1',
        );
        $statement->execute([$id]);
        $item = $statement->fetch();
        if (!$item) throw new HttpException('The requested record was not found.', 404, 'not_found');
        return $item;
    }

    public function create(array $body): array
    {
        $definition = $this->definition();
        $normalized = $this->normalize($body, true);
        $columns = array_values($normalized['columns']);
        $placeholders = implode(', ', array_fill(0, count($columns), '?'));
        $statement = $this->db->prepare(
            'INSERT INTO ' . $definition['table'] . ' (' . implode(', ', $columns) . ') VALUES (' . $placeholders . ')',
        );
        try {
            $statement->execute(array_values($normalized['values']));
        } catch (PDOException $error) {
            if ($error->getCode() === '23000') {
                throw new HttpException('The record conflicts with an existing value or relationship.', 409, 'record_conflict');
            }
            throw $error;
        }
        return $this->show((int) $this->db->lastInsertId());
    }

    public function update(int $id, array $body): array
    {
        $definition = $this->definition();
        $this->show($id);
        $normalized = $this->normalize($body, false);
        if (!$normalized['columns']) throw new ValidationException('Provide at least one field to update.');
        $sets = [];
        foreach ($normalized['columns'] as $column) $sets[] = "{$column} = ?";
        $statement = $this->db->prepare(
            'UPDATE ' . $definition['table'] . ' SET ' . implode(', ', $sets) . ' WHERE ' . $definition['tableId'] . ' = ?',
        );
        try {
            $statement->execute([...array_values($normalized['values']), $id]);
        } catch (PDOException $error) {
            if ($error->getCode() === '23000') {
                throw new HttpException('The record conflicts with an existing value or relationship.', 409, 'record_conflict');
            }
            throw $error;
        }
        return $this->show($id);
    }

    public function delete(int $id): array
    {
        $definition = $this->definition();
        $this->show($id);
        $statement = $this->db->prepare(
            'DELETE FROM ' . $definition['table'] . ' WHERE ' . $definition['tableId'] . ' = ?',
        );
        try {
            $statement->execute([$id]);
        } catch (PDOException $error) {
            if ($error->getCode() === '23000') {
                throw new HttpException('This record is referenced by other records and cannot be deleted.', 409, 'record_in_use');
            }
            throw $error;
        }
        return ['id' => $id, 'deleted' => true];
    }

    protected function scope(array $query, array $user): array
    {
        return ['', []];
    }

    protected function normalize(array $body, bool $creating): array
    {
        $fields = $this->definition()['fields'];
        $unknown = array_diff(array_keys($body), array_keys($fields));
        if ($unknown) throw new ValidationException('Unsupported field(s): ' . implode(', ', $unknown) . '.');
        $columns = [];
        $values = [];
        foreach ($fields as $key => $rule) {
            if (!array_key_exists($key, $body)) {
                if ($creating && ($rule['required'] ?? false)) {
                    throw new ValidationException("{$key} is required.");
                }
                continue;
            }
            $value = match ($rule['type']) {
                'string' => Validator::string($body, $key, (bool) ($rule['required'] ?? false), $rule['max'] ?? 255),
                'int' => Validator::integer($body, $key, (bool) ($rule['required'] ?? false), $rule['min'] ?? 1),
                'money' => Validator::decimal($body, $key, (bool) ($rule['required'] ?? false)),
                'percent' => Validator::percentage($body, $key, (bool) ($rule['required'] ?? false)),
                'bool' => Validator::boolean($body, $key, false),
                'email' => Validator::email($body, $key, (bool) ($rule['required'] ?? false)),
                'enum' => $this->enumValue($body, $key, $rule),
                default => throw new HttpException('Invalid field configuration.', 500, 'invalid_field_configuration'),
            };
            if ($value === null && !($rule['nullable'] ?? false)) continue;
            $columns[$key] = $rule['column'];
            $values[$key] = $value;
        }
        return ['columns' => $columns, 'values' => $values];
    }

    private function enumValue(array $body, string $key, array $rule): string
    {
        $value = Validator::string($body, $key, (bool) ($rule['required'] ?? false), $rule['max'] ?? 80);
        if ($value !== null && !in_array($value, $rule['values'], true)) {
            throw new ValidationException("{$key} is not an allowed value.");
        }
        return (string) $value;
    }
}
