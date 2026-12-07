<?php
declare(strict_types=1);

namespace App\Controllers;

final class GovernoratesController extends EntityController
{
    protected function definition(): array
    {
        return [
            'table' => 'governorates',
            'tableId' => 'id',
            'idColumn' => 'g.id',
            'select' => 'g.id, g.name AS governorate, g.status',
            'from' => 'FROM governorates g',
            'orderBy' => 'g.name ASC',
            'search' => ['g.name'],
            'filters' => ['status' => 'g.status'],
            'fields' => [
                'governorate' => ['column' => 'name', 'type' => 'string', 'required' => true, 'max' => 120],
                'status' => ['column' => 'status', 'type' => 'enum', 'values' => ['Active', 'Inactive']],
            ],
        ];
    }
}
