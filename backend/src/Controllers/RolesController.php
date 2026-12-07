<?php
declare(strict_types=1);

namespace App\Controllers;

final class RolesController extends EntityController
{
    protected function definition(): array
    {
        return [
            'table' => 'roles',
            'tableId' => 'id',
            'idColumn' => 'r.id',
            'select' => 'r.id, r.name AS role, r.description',
            'from' => 'FROM roles r',
            'orderBy' => 'r.name ASC',
            'search' => ['r.name', 'r.description'],
            'filters' => [],
            'fields' => [
                'role' => ['column' => 'name', 'type' => 'string', 'required' => true, 'max' => 100],
                'description' => ['column' => 'description', 'type' => 'string', 'max' => 500],
            ],
        ];
    }
}
