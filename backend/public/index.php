<?php
declare(strict_types=1);

use App\Auth;
use App\Controllers\AuthController;
use App\Cors;
use App\Database;
use App\HttpException;
use App\Response;
use App\Router;
use App\ValidationException;

spl_autoload_register(static function (string $class): void {
    if (!str_starts_with($class, 'App\\')) return;
    $relative = str_replace('\\', DIRECTORY_SEPARATOR, substr($class, 4));
    $file = dirname(__DIR__) . '/src/' . $relative . '.php';
    if (is_file($file)) require $file;
});

Cors::handle();

try {
    $db = Database::connection();
    $router = new Router($db);
    $auth = new AuthController($db);

    $router->add('POST', '/auth/login', static fn() => $auth->login(), null, false, 200);
    $router->add('GET', '/auth/me', static fn($params, $user) => $auth->me($user));
    $router->add('POST', '/auth/logout', static fn() => $auth->logout());

    require dirname(__DIR__) . '/src/routes.php';
    $router->dispatch();
} catch (ValidationException $error) {
    Response::error($error->getMessage(), 422, 'validation_error', $error->details);
} catch (HttpException $error) {
    Response::error($error->getMessage(), $error->status, $error->errorCode, $error->details);
} catch (PDOException $error) {
    error_log('Database error: ' . $error->getMessage());
    Response::error('The database operation could not be completed.', 500, 'database_error');
} catch (Throwable $error) {
    error_log('Unhandled API error: ' . $error->getMessage());
    Response::error('An unexpected server error occurred.', 500, 'server_error');
}
