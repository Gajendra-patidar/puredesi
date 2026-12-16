<?php

use App\Http\Middleware\RequireAdmin;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'admin' => RequireAdmin::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        $isDbConnectionError = static function (\Throwable $e): ?int {
            $msg = $e->getMessage();
            if (str_contains($msg, '1226') || str_contains($msg, 'max_connections_per_hour')) {
                return 1226;
            }
            if (
                $e instanceof PDOException
                || ($e instanceof QueryException && (str_contains($msg, '[2002]') || str_contains($msg, '[1045]') || str_contains($msg, '[2006]')))
            ) {
                return (int) ($e->getCode() ?: 2002);
            }

            return null;
        };

        $exceptions->render(function (\Throwable $e, Request $request) use ($isDbConnectionError) {
            if (! ($request->is('api/*') || $request->expectsJson())) {
                return null;
            }

            $code = $isDbConnectionError($e);
            if ($code === null && $e->getPrevious() !== null) {
                $code = $isDbConnectionError($e->getPrevious());
            }

            if ($code === null) {
                return null;
            }

            Log::error('Database connection error', [
                'path' => $request->path(),
                'code' => $code,
            ]);

            $isQuota = $code === 1226;

            return response()->json([
                'ok' => false,
                'code' => $isQuota ? 'DB_CONNECTION_LIMIT' : 'DB_UNAVAILABLE',
                'message' => $isQuota
                    ? 'Our database is temporarily busy due to hourly connection limits. Please try again in a few minutes.'
                    : 'Database service is temporarily unavailable. Please try again shortly.',
            ], 503);
        });
    })->create();
