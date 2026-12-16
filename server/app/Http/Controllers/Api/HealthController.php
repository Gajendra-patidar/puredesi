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
            $dbError = $e->getMessage();
        }

        return response()->json(array_filter([
            'ok' => true,
            'service' => 'Pure Desi Laravel API',
            'dbConnected' => $dbConnected,
            'dbDriver' => config('database.default'),
            'dbHost' => config('database.connections.' . config('database.default') . '.host'),
            'dbError' => $dbError,
        ], fn ($v) => $v !== null));
    }
}
