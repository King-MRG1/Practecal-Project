<?php
declare(strict_types=1);

namespace App;

use PDO;

final class Router
{
    private array $routes = [];

    public function __construct(private PDO $db)
    {
    }

    public function add(
        string $method,
        string $path,
        callable $handler,
        string|callable|null $permissionPage = null,
        bool $authenticated = true,
        int $successStatus = 200,
    ): void {
        $segments = preg_split('/(\{[a-zA-Z][a-zA-Z0-9_]*\})/', $path, -1, PREG_SPLIT_DELIM_CAPTURE);
        $names = [];
        $pattern = '';
        foreach ($segments as $segment) {
            if (preg_match('/^\{([a-zA-Z][a-zA-Z0-9_]*)\}$/', $segment, $match)) {
                $names[] = $match[1];
                $pattern .= '([1-9][0-9]*)';
            } else {
                $pattern .= preg_quote($segment, '#');
            }
        }
        $this->routes[] = [
            'method' => strtoupper($method),
            'path' => $path,
            'pattern' => '#^' . $pattern . '$#',
            'names' => $names,
            'handler' => $handler,
            'permissionPage' => $permissionPage,
            'authenticated' => $authenticated,
            'successStatus' => $successStatus,
        ];
    }

    public function dispatch(): void
    {
        $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
        $path = is_string($uri) ? $uri : '/';
        if (str_starts_with($path, '/api')) $path = substr($path, 4) ?: '/';
        $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        $pathMatched = false;

        foreach ($this->routes as $route) {
            if (!preg_match($route['pattern'], $path, $matches)) continue;
            $pathMatched = true;
            if ($route['method'] !== $method) continue;

            $params = [];
            foreach ($route['names'] as $index => $name) {
                $params[$name] = (int) $matches[$index + 1];
            }
            $user = $route['authenticated'] ? Auth::requireUser($this->db) : null;
            $permissionPage = $route['permissionPage'];
            if (is_callable($permissionPage)) $permissionPage = $permissionPage($user, $params);
            if (is_string($permissionPage)) {
                $operation = match ($method) {
                    'GET' => 'display',
                    'POST' => 'add',
                    'PUT', 'PATCH' => 'edit',
                    'DELETE' => 'delete',
                    default => throw new HttpException('Unsupported operation.', 405, 'method_not_allowed'),
                };
                Auth::requirePermission($this->db, $user, $permissionPage, $operation);
            }
            $result = ($route['handler'])($params, $user);
            Response::success($result, $route['successStatus']);
        }

        if ($pathMatched) throw new HttpException('This HTTP method is not allowed for the requested resource.', 405, 'method_not_allowed');
        throw new HttpException('The requested API resource was not found.', 404, 'not_found');
    }
}
