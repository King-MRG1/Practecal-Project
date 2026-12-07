<?php
declare(strict_types=1);

namespace App\Controllers;

final class CitiesController extends EntityController
{
    protected function definition(): array
    {
        return [
            'table' => 'cities',
            'tableId' => 'id',
            'idColumn' => 'c.id',
            'select' => 'c.id, c.name AS city, c.governorate_id AS governorateId, g.name AS governorate, c.shipping_fee AS shippingFee, c.pickup_fee AS pickupFee, c.status',
            'from' => 'FROM cities c JOIN governorates g ON g.id = c.governorate_id',
            'orderBy' => 'g.name ASC, c.name ASC',
            'search' => ['c.name', 'g.name'],
            'filters' => ['governorateId' => 'c.governorate_id', 'status' => 'c.status'],
            'filterTypes' => ['governorateId' => 'int'],
            'fields' => [
                'city' => ['column' => 'name', 'type' => 'string', 'required' => true, 'max' => 120],
                'governorateId' => ['column' => 'governorate_id', 'type' => 'int', 'required' => true],
                'shippingFee' => ['column' => 'shipping_fee', 'type' => 'money', 'required' => true],
                'pickupFee' => ['column' => 'pickup_fee', 'type' => 'money', 'required' => true],
                'status' => ['column' => 'status', 'type' => 'enum', 'values' => ['Active', 'Inactive']],
            ],
        ];
    }
}
