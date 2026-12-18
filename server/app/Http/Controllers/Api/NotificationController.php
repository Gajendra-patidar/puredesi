<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\FcmToken;
use App\Models\NotificationLog;
use App\Services\FcmService;
use App\Services\JwtService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function __construct(
        private readonly FcmService $fcm,
        private readonly JwtService $jwt,
    ) {}

    public function config(): JsonResponse
    {
        return response()->json([
            'projectId' => $this->fcm->getProjectId(),
            'vapidKey' => (string) config('puredesi.firebase.vapid_key', ''),
            'serverConfigured' => $this->fcm->isConfigured(),
        ]);
    }

    public function register(Request $request): JsonResponse
    {
        $token = trim((string) $request->input('token', ''));
        if ($token === '') {
            return response()->json(['message' => 'FCM token is required'], 400);
        }

        $requestedRole = (string) $request->input('role', 'customer');
        $role = 'customer';

        if ($requestedRole === 'admin') {
            $authHeader = (string) $request->header('Authorization', '');
            $bearer = str_starts_with($authHeader, 'Bearer ') ? substr($authHeader, 7) : '';
            $decoded = $bearer !== '' ? $this->jwt->verify($bearer) : null;

            if (! $decoded || ($decoded['role'] ?? null) !== 'admin') {
                return response()->json(['message' => 'Admin privileges required to register admin alerts'], 403);
            }
            $role = 'admin';
        }

        $orderNumber = trim((string) $request->input('orderNumber', '')) ?: null;
        $email = strtolower(trim((string) $request->input('email', ''))) ?: null;
        $deviceLabel = mb_strimwidth(trim((string) $request->input('deviceLabel', $request->userAgent() ?? 'Browser')), 0, 120, '');

        $record = FcmToken::query()->updateOrCreate(
            ['token_hash' => hash('sha256', $token)],
            [
                'token' => $token,
                'role' => $role,
                'order_number' => $orderNumber,
                'email' => $email,
                'device_label' => $deviceLabel,
                'last_seen_at' => now(),
            ]
        );

        return response()->json([
            'registered' => true,
            'device' => $record,
        ], 201);
    }

    public function unregister(Request $request): JsonResponse
    {
        $token = trim((string) $request->input('token', ''));
        if ($token === '') {
            return response()->json(['message' => 'FCM token is required'], 400);
        }

        FcmToken::query()->where('token_hash', hash('sha256', $token))->delete();

        return response()->json(['unregistered' => true]);
    }

    public function status(): JsonResponse
    {
        return response()->json([
            'serverConfigured' => $this->fcm->isConfigured(),
            'projectId' => $this->fcm->getProjectId(),
            'vapidConfigured' => (string) config('puredesi.firebase.vapid_key', '') !== '',
            'adminDevices' => FcmToken::query()->where('role', 'admin')->count(),
            'customerDevices' => FcmToken::query()->where('role', 'customer')->count(),
            'recentLogs' => NotificationLog::query()->orderByDesc('created_at')->orderByDesc('id')->limit(25)->get(),
        ]);
    }

    public function sendTest(Request $request): JsonResponse
    {
        $specificToken = trim((string) $request->input('token', ''));
        $tokens = $specificToken !== ''
            ? [$specificToken]
            : FcmToken::query()->where('role', 'admin')->pluck('token')->all();

        $log = $this->fcm->sendToTokens(
            event: 'test.ping',
            audience: 'admin',
            tokens: $tokens,
            title: 'Pure देसी Order Alerts Active!',
            body: 'Test notification triggered successfully. Incoming orders will alert you right here.',
            link: '/admin/orders',
            data: ['test' => 'true'],
        );

        return response()->json(['log' => $log]);
    }

    public function broadcast(Request $request): JsonResponse
    {
        $title = trim((string) $request->input('title', ''));
        $body = trim((string) $request->input('body', ''));
        $link = trim((string) $request->input('link', '/shop')) ?: '/shop';
        $audience = (string) $request->input('audience', 'customer');

        if ($title === '' || $body === '') {
            return response()->json(['message' => 'Title and message body are required'], 400);
        }

        $query = FcmToken::query();
        if (in_array($audience, ['admin', 'customer'], true)) {
            $query->where('role', $audience);
        }
        $tokens = $query->pluck('token')->all();

        $log = $this->fcm->sendToTokens(
            event: 'admin.broadcast',
            audience: $audience,
            tokens: $tokens,
            title: $title,
            body: $body,
            link: $link,
        );

        return response()->json(['log' => $log]);
    }
}
