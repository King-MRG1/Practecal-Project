<?php
declare(strict_types=1);

namespace App\Controllers;

final class RegionsController extends EntityController
{
    protected function definition(): array
    {
        return [
            'table' => 'regions',
            'tableId' => 'id',
            'idColumn' => 'r.id',
            'select' => 'r.id, r.name AS region, r.city_id AS cityId, c.name AS city, g.id AS governorateId, g.name AS governorate, r.shipping_fee AS shippingFee, r.delivery_fee AS deliveryFee',
            'from' => 'FROM regions r JOIN cities c ON c.id = r.city_id JOIN governorates g ON g.id = c.governorate_id',
            'orderBy' => 'g.name ASC, c.name ASC, r.name ASC',
            'search' => ['r.name', 'c.name', 'g.name'],
            'filters' => ['governorateId' => 'g.id', 'cityId' => 'r.city_id'],
            'filterTypes' => ['governorateId' => 'int', 'cityId' => 'int'],
            'fields' => [
                'region' => ['column' => 'name', 'type' => 'string', 'required' => true, 'max' => 120],
                'cityId' => ['column' => 'city_id', 'type' => 'int', 'required' => true],
                'shippingFee' => ['column' => 'shipping_fee', 'type' => 'money', 'required' => true],
                'deliveryFee' => ['column' => 'delivery_fee', 'type' => 'money', 'required' => true],
            ],
        ];
    }
}
