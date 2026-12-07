<?php
declare(strict_types=1);

use App\Controllers\CitiesController;
use App\Controllers\DashboardController;
use App\Controllers\DeliveryAgentsController;
use App\Controllers\EmployeesController;
use App\Controllers\FinancialReportController;
use App\Controllers\GovernoratesController;
use App\Controllers\OrdersController;
use App\Controllers\PermissionsController;
use App\Controllers\RegionsController;
use App\Controllers\RolesController;
use App\Controllers\SettingsController;
use App\Controllers\TradersController;
use App\Router;
use App\Validator;

/** @var Router $router */
$orders = new OrdersController($db);
$traders = new TradersController($db);
$employees = new EmployeesController($db);
$deliveries = new DeliveryAgentsController($db);
$cities = new CitiesController($db);
$regions = new RegionsController($db);
$governorates = new GovernoratesController($db);
$roles = new RolesController($db);
$permissions = new PermissionsController($db);
$settings = new SettingsController($db);
$dashboard = new DashboardController($db);
$financialReport = new FinancialReportController($db);

$orderPage = static fn(array $user): string => $user['userType'] === 'trader' ? 'Trader View' : 'Orders';

$router->add('GET', '/orders', static fn($params, $user) => $orders->index($_GET, $user), $orderPage);
$router->add('POST', '/orders', static fn($params, $user) => $orders->create(Validator::body(), $user), $orderPage, true, 201);
$router->add('GET', '/orders/{id}', static fn($params, $user) => $orders->showForUser($params['id'], $user), $orderPage);
$router->add('PUT', '/orders/{id}', static fn($params, $user) => $orders->updateForUser($params['id'], Validator::body(), $user), $orderPage);
$router->add('DELETE', '/orders/{id}', static fn($params, $user) => $orders->deleteForUser($params['id'], $user), $orderPage);

$registerEntity = static function (
    Router $router,
    string $path,
    string $page,
    object $controller,
): void {
    $router->add('GET', "/{$path}", static fn($params, $user) => $controller->index($_GET, $user), $page);
    $router->add('POST', "/{$path}", static fn() => $controller->create(Validator::body()), $page, true, 201);
    $router->add('GET', "/{$path}/{id}", static fn($params) => $controller->show($params['id']), $page);
    $router->add('PUT', "/{$path}/{id}", static fn($params) => $controller->update($params['id'], Validator::body()), $page);
    $router->add('DELETE', "/{$path}/{id}", static fn($params) => $controller->delete($params['id']), $page);
};

$router->add('GET', '/traders', static fn($params, $user) => $traders->index($_GET, $user), 'Traders');
$router->add('POST', '/traders', static fn() => $traders->create(Validator::body()), 'Traders', true, 201);
$router->add('GET', '/traders/{id}', static fn($params, $user) => $traders->showForUser($params['id'], $user), 'Traders');
$router->add('PUT', '/traders/{id}', static fn($params) => $traders->update($params['id'], Validator::body()), 'Traders');
$router->add('DELETE', '/traders/{id}', static fn($params) => $traders->delete($params['id']), 'Traders');

$router->add('GET', '/employees', static fn($params, $user) => $employees->index($_GET, $user), 'Employees');
$router->add('POST', '/employees', static fn() => $employees->create(Validator::body()), 'Employees', true, 201);
$router->add('GET', '/employees/{id}', static fn($params) => $employees->show($params['id']), 'Employees');
$router->add('PUT', '/employees/{id}', static fn($params) => $employees->update($params['id'], Validator::body()), 'Employees');
$router->add('DELETE', '/employees/{id}', static fn($params) => $employees->delete($params['id']), 'Employees');

$router->add('GET', '/deliveries', static fn($params, $user) => $deliveries->index($_GET, $user), 'Delivery Agents');
$router->add('POST', '/deliveries', static fn() => $deliveries->create(Validator::body()), 'Delivery Agents', true, 201);
$router->add('GET', '/deliveries/{id}', static fn($params) => $deliveries->show($params['id']), 'Delivery Agents');
$router->add('PUT', '/deliveries/{id}', static fn($params) => $deliveries->update($params['id'], Validator::body()), 'Delivery Agents');
$router->add('DELETE', '/deliveries/{id}', static fn($params) => $deliveries->delete($params['id']), 'Delivery Agents');

$registerEntity($router, 'cities', 'Cities', $cities);
$registerEntity($router, 'regions', 'Regions', $regions);
$router->add('GET', '/governorates', static fn($params, $user) => $governorates->index($_GET, $user), 'Cities');
$router->add('POST', '/governorates', static fn() => $governorates->create(Validator::body()), 'Cities', true, 201);
$router->add('GET', '/governorates/{id}', static fn($params) => $governorates->show($params['id']), 'Cities');
$router->add('PUT', '/governorates/{id}', static fn($params) => $governorates->update($params['id'], Validator::body()), 'Cities');
$router->add('DELETE', '/governorates/{id}', static fn($params) => $governorates->delete($params['id']), 'Cities');

$registerEntity($router, 'roles', 'Permissions', $roles);
$router->add('GET', '/permissions', static fn() => $permissions->index($_GET), 'Permissions');
$router->add('PUT', '/permissions', static fn() => $permissions->save(Validator::body()), 'Permissions');
$router->add('GET', '/settings', static fn() => $settings->index($_GET), 'Settings');
$router->add('GET', '/settings/value', static fn() => $settings->show($_GET), 'Settings');
$router->add('GET', '/settings/options', static fn() => $settings->options($_GET), 'Settings');
$router->add('PUT', '/settings', static fn() => $settings->update(Validator::body()), 'Settings');
$router->add('GET', '/dashboard/stats', static fn() => $dashboard->summary(), 'Control Panel');
$router->add('GET', '/financial-report', static fn() => $financialReport->report($_GET), 'Financial Report');
