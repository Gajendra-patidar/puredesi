<?php

use App\Http\Middleware\RequireAdmin;
use App\Http\Middleware\RequireCustomer;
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
            'customer' => RequireCustomer::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        $isDbConnectionError = static function (\Throwable $e): ?int {
            if (! ($e instanceof PDOException)) {
                return null;
            }

            $msg = $e->getMessage();
            if (str_contains($msg, '1226') || str_contains($msg, 'max_connections_per_hour')) {
                return 1226;
            }

            $connectionNeedles = [
                '[2002]',
                '[2003]',
                '[2005]',
                '[2006]',
                '[2013]',
                '[1040]',
                '[1042]',
                '[1043]',
                '[1044]',
                '[1045]',
                '[1049]',
                '[14] unable to open database file',
                'SQLSTATE[08',
                'SQLSTATE[28000]',
                'SQLSTATE[3D000]',
                'Connection refused',
                'Connection timed out',
                'php_network_getaddresses',
                'No connection could be made',
                'could not find driver',
                'MySQL server has gone away',
                'Lost connection to MySQL server',
                'Access denied for user',
                'Unknown database',
            ];

            foreach ($connectionNeedles as $needle) {
                if (str_contains($msg, $needle)) {
                    $rawCode = (string) $e->getCode();

                    return ctype_digit($rawCode) && (int) $rawCode > 0 ? (int) $rawCode : 2002;
                }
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
                'error' => mb_strimwidth($e->getMessage(), 0, 240, '...'),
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
