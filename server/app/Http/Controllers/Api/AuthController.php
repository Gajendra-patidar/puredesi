<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\JwtService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function __construct(private readonly JwtService $jwt) {}

    public function login(Request $request): JsonResponse
    {
        $email = strtolower(trim((string) $request->input('email', '')));
        $password = (string) $request->input('password', '');

        $user = User::query()->where('email', $email)->first();

        if (! $user || ! Hash::check($password, $user->password)) {
            return response()->json(['message' => 'Invalid email or password'], 401);
        }

        return response()->json([
            'token' => $this->jwt->sign($user),
            'user' => $user->toApiArray(),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $request->attributes->get('admin_user'),
        ]);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $currentPassword = (string) $request->input('currentPassword', '');
        $newPassword = (string) $request->input('newPassword', '');

        if ($currentPassword === '' || strlen($newPassword) < 6) {
            return response()->json([
                'message' => 'Current password and a new password (min 6 chars) are required',
            ], 400);
        }

        $adminPayload = $request->attributes->get('admin_user');
        $user = User::query()->find($adminPayload['id'] ?? null);

        if (! $user || ! Hash::check($currentPassword, $user->password)) {
            return response()->json(['message' => 'Current password is incorrect'], 401);
        }

        $user->password = $newPassword;
        $user->save();

        return response()->json(['message' => 'Admin password updated successfully']);
    }
}
