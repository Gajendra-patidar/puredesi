<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class HealthController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $dbConnected = false;
        $dbError = null;

        try {
            DB::connection()->getPdo();
            $dbConnected = true;
        } catch (\Throwable $e) {
            $dbConnected = false;
            $msg = $e->getMessage();
            $dbError = (str_contains($msg, '1226') || str_contains($msg, 'max_connections_per_hour'))
                ? 'Hourly database connection quota exceeded (SQLSTATE 1226).'
                : 'Database connection unavailable.';
        }

        return response()->json(array_filter([
            'ok' => $dbConnected,
            'service' => 'Pure Desi Laravel API',
            'dbConnected' => $dbConnected,
            'dbDriver' => config('database.default'),
            'dbError' => $dbError,
        ], fn ($v) => $v !== null), $dbConnected ? 200 : 503);
    }
}
