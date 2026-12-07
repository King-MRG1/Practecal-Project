<?php
declare(strict_types=1);

namespace App\Controllers;

use App\ValidationException;
use App\Validator;
use PDO;

final class FinancialReportController
{
    public function __construct(private PDO $db)
    {
    }

    public function report(array $query): array
    {
        $startDate = Validator::date($query, 'startDate');
        $endDate = Validator::date($query, 'endDate');
        if ($startDate !== null && $endDate !== null && $startDate > $endDate) {
            throw new ValidationException('startDate cannot be later than endDate.');
        }
        $filters = [];
        $values = [];
        if ($startDate !== null) {
            $filters[] = 'o.order_date >= ?';
            $values[] = $startDate;
        }
        if ($endDate !== null) {
            $filters[] = 'o.order_date <= ?';
            $values[] = $endDate;
        }
        foreach (['trader' => 'o.trader_id', 'delivery' => 'o.delivery_agent_id', 'branch' => 'o.branch_id'] as $key => $column) {
            if (!array_key_exists($key, $query) || $query[$key] === '') continue;
            $filters[] = "{$column} = ?";
            $values[] = Validator::integer($query, $key, true, 1);
        }
        $where = 'WHERE o.status = ?';
        array_unshift($values, 'Delivered');
        if ($filters) $where .= ' AND ' . implode(' AND ', $filters);
        $statement = $this->db->prepare(
            'SELECT du.full_name AS delivery, b.name AS branch, COUNT(o.id) AS doneOrders,
                    COALESCE(SUM(o.amount), 0) AS totalAmount,
                    ROUND(COALESCE(SUM(ROUND(o.amount * t.receive_fee_percent / 100, 2)), 0), 2) AS commission
             FROM orders o
             JOIN traders t ON t.id = o.trader_id
             JOIN delivery_agents d ON d.id = o.delivery_agent_id
             JOIN users du ON du.id = d.user_id
             JOIN branches b ON b.id = o.branch_id
             ' . $where . '
             GROUP BY d.id, b.id, du.full_name, b.name
             ORDER BY du.full_name ASC, b.name ASC',
        );
        $statement->execute($values);
        $rows = $statement->fetchAll();
        $totals = ['orders' => 0, 'amount' => 0.0, 'commission' => 0.0, 'netProfit' => 0.0];
        foreach ($rows as &$row) {
            $row['doneOrders'] = (int) $row['doneOrders'];
            $row['totalAmount'] = (float) $row['totalAmount'];
            $row['commission'] = (float) $row['commission'];
            $row['netProfit'] = round($row['totalAmount'] - $row['commission'], 2);
            $totals['orders'] += $row['doneOrders'];
            $totals['amount'] += $row['totalAmount'];
            $totals['commission'] += $row['commission'];
            $totals['netProfit'] += $row['netProfit'];
        }
        unset($row);
        foreach (['amount', 'commission', 'netProfit'] as $key) $totals[$key] = round($totals[$key], 2);
        return [
            'rows' => $rows,
            'totals' => $totals,
            'filters' => [
                'startDate' => $startDate,
                'endDate' => $endDate,
                'trader' => $query['trader'] ?? '',
                'delivery' => $query['delivery'] ?? '',
                'branch' => $query['branch'] ?? '',
            ],
        ];
    }
}
