<?php
declare(strict_types=1);

namespace App\Controllers;

use PDO;

final class DashboardController
{
    public function __construct(private PDO $db)
    {
    }

    public function summary(): array
    {
        $statusStatement = $this->db->query('SELECT status, COUNT(*) AS order_count FROM orders GROUP BY status');
        $counts = [];
        foreach ($statusStatement->fetchAll() as $row) $counts[$row['status']] = (int) $row['order_count'];
        $totalOrders = array_sum($counts);
        $amount = (float) $this->db->query('SELECT COALESCE(SUM(amount), 0) FROM orders')->fetchColumn();
        $recentStatement = $this->db->query(
            'SELECT o.id, o.order_number AS orderNumber, u.full_name AS trader, o.amount, o.status, o.order_date AS date, o.customer
             FROM orders o JOIN traders t ON t.id = o.trader_id JOIN users u ON u.id = t.user_id
             ORDER BY o.order_date DESC, o.id DESC LIMIT 5',
        );
        $recentOrders = $recentStatement->fetchAll();
        foreach ($recentOrders as &$order) {
            $order['id'] = (int) $order['id'];
            $order['amount'] = (float) $order['amount'];
        }
        unset($order);

        $today = new \DateTimeImmutable('today');
        $firstDay = $today->modify('-6 days');
        $daily = $this->db->prepare(
            'SELECT order_date, COUNT(*) AS order_count FROM orders WHERE order_date >= ? AND order_date <= ? GROUP BY order_date',
        );
        $daily->execute([$firstDay->format('Y-m-d'), $today->format('Y-m-d')]);
        $dailyCounts = [];
        foreach ($daily->fetchAll() as $row) $dailyCounts[$row['order_date']] = (int) $row['order_count'];
        $days = [];
        $volumes = [];
        for ($offset = 0; $offset < 7; $offset++) {
            $date = $firstDay->modify("+{$offset} days");
            $days[] = $date->format('D');
            $volumes[] = $dailyCounts[$date->format('Y-m-d')] ?? 0;
        }
        $delivered = $counts['Delivered'] ?? 0;
        $pending = $counts['Pending'] ?? 0;
        $inTransit = $counts['In transit'] ?? 0;

        return [
            'stats' => [
                ['label' => 'New orders', 'value' => $pending],
                ['label' => 'In transit', 'value' => $inTransit],
                ['label' => 'Delivered', 'value' => $delivered],
                ['label' => 'Returned', 'value' => $counts['Returned'] ?? 0],
                ['label' => 'Total orders', 'value' => $totalOrders],
                ['label' => 'Order amount', 'value' => $amount],
            ],
            'recentOrders' => $recentOrders,
            'lastActions' => array_map(static fn(array $order): array => [
                'action' => $order['orderNumber'] . ' — ' . $order['status'],
                'detail' => 'Customer: ' . $order['customer'],
                'time' => $order['date'],
            ], array_slice($recentOrders, 0, 3)),
            'days' => $days,
            'volumes' => $volumes,
            'categories' => [
                ['label' => 'Delivered', 'value' => $delivered],
                ['label' => 'Pending', 'value' => $pending],
                ['label' => 'In transit', 'value' => $inTransit],
                ['label' => 'Other', 'value' => max(0, $totalOrders - $delivered - $pending - $inTransit)],
            ],
        ];
    }
}
