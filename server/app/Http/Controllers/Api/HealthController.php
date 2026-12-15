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

        try {
            DB::connection()->getPdo();
            $dbConnected = true;
        } catch (\Throwable) {
            $dbConnected = false;
        }

        return response()->json([
            'ok' => true,
            'service' => 'Pure Desi Laravel API',
            'dbConnected' => $dbConnected,
            'dbDriver' => config('database.default'),
        ]);
    }
}
