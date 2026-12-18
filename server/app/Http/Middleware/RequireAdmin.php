<?php

namespace App\Http\Middleware;

use App\Services\JwtService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RequireAdmin
{
    public function __construct(private readonly JwtService $jwt) {}

    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->bearerToken();
        if (! $token) {
            $authHeader = (string) (
                $request->header('Authorization')
                ?: $request->server('HTTP_AUTHORIZATION')
                ?: $request->server('REDIRECT_HTTP_AUTHORIZATION')
                ?: ''
            );
            $token = str_starts_with($authHeader, 'Bearer ') ? substr($authHeader, 7) : null;
        }

        if (! $token) {
            return response()->json(['message' => 'Authentication token required'], 401);
        }

        $decoded = $this->jwt->verify($token);
        if (! $decoded) {
            return response()->json(['message' => 'Invalid or expired token'], 401);
        }

        if (($decoded['role'] ?? null) !== 'admin') {
            return response()->json(['message' => 'Admin privileges required'], 403);
        }

        $request->attributes->set('admin_user', $decoded);

        return $next($request);
    }
}
