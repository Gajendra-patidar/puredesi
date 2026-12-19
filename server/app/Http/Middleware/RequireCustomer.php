<?php

namespace App\Http\Middleware;

use App\Models\User;
use App\Services\JwtService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RequireCustomer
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
            return response()->json(['message' => 'Customer verification required'], 401);
        }

        $decoded = $this->jwt->verify($token);
        if (! $decoded || empty($decoded['id'])) {
            return response()->json(['message' => 'Invalid or expired customer session'], 401);
        }

        $user = User::query()->find($decoded['id']);
        if (! $user) {
            return response()->json(['message' => 'Customer account not found'], 401);
        }

        $request->attributes->set('customer_user', $user);

        return $next($request);
    }
}
