<?php

namespace App\Services;

use App\Models\FcmToken;
use App\Models\Inquiry;
use App\Models\NotificationLog;
use App\Models\Order;
use App\Models\Review;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use RuntimeException;

class FcmService
{
    private function hasFcmTokensTable(): bool
    {
        try {
            return Schema::hasTable('fcm_tokens');
        } catch (\Throwable) {
            return false;
        }
    }

    private function hasNotificationLogsTable(): bool
    {
        try {
            return Schema::hasTable('notification_logs');
        } catch (\Throwable) {
            return false;
        }
    }

    /**
     * @return array<int, string>
     */
    private function safeAdminTokens(): array
    {
        if (! $this->hasFcmTokensTable()) {
            return [];
        }

        try {
            return FcmToken::query()->where('role', 'admin')->pluck('token')->all();
        } catch (\Throwable $e) {
            Log::warning('Failed to query admin FCM tokens: ' . $e->getMessage());
            return [];
        }
    }

    public function isConfigured(): bool
    {
        return $this->loadServiceAccount() !== null;
    }

    public function getProjectId(): string
    {
        $sa = $this->loadServiceAccount();
        if ($sa && ! empty($sa['project_id'])) {
            return (string) $sa['project_id'];
        }

        return (string) config('puredesi.firebase.project_id', 'puredesi-19946');
    }

    public function registerCustomerOrderToken(Order $order, ?string $token): void
    {
        $clean = trim((string) $token);
        if ($clean === '' || ! $this->hasFcmTokensTable()) {
            return;
        }

        $email = strtolower(trim((string) ($order->shipping_address['email'] ?? ''))) ?: null;

        try {
            FcmToken::query()->updateOrCreate(
                ['token_hash' => hash('sha256', $clean)],
                [
                    'token' => $clean,
                    'role' => 'customer',
                    'order_number' => $order->order_number,
                    'email' => $email,
                    'device_label' => 'Checkout Browser',
                    'last_seen_at' => now(),
                ]
            );
        } catch (\Throwable $e) {
            Log::warning('Failed to register customer FCM token: ' . $e->getMessage());
        }
    }

    /**
     * @return array<string, mixed>|null
     */
    public function loadServiceAccount(): ?array
    {
        $rawEnv = trim((string) config('puredesi.firebase.service_account_json', ''));
        if ($rawEnv !== '') {
            $decoded = json_decode($rawEnv, true);
            if (! is_array($decoded)) {
                $b64 = base64_decode($rawEnv, true);
                if ($b64 !== false) {
                    $decoded = json_decode($b64, true);
                }
            }
            if ($this->isValidServiceAccount($decoded)) {
                return $decoded;
            }
        }

        $path = (string) config('puredesi.firebase.credentials_path', '');
        if ($path !== '' && is_file($path)) {
            $decoded = json_decode((string) file_get_contents($path), true);
            if ($this->isValidServiceAccount($decoded)) {
                return $decoded;
            }
        }

        return null;
    }

    public function notifyAdminsNewOrder(Order $order, string $stage = 'placed'): ?NotificationLog
    {
        $address = $order->shipping_address ?? [];
        $customer = (string) ($address['fullName'] ?? 'Customer');
        $city = (string) ($address['city'] ?? '');
        $items = $order->items ?? [];
        $totalQty = array_sum(array_map(fn ($i) => (int) ($i['qty'] ?? 1), $items));
        $amount = number_format((float) $order->total_amount, 0, '.', ',');

        [$event, $title] = match ($stage) {
            'razorpay_paid' => ['order.paid', "Paid Order #{$order->order_number} (₹{$amount})"],
            'razorpay_initiated' => ['order.initiated', "Checkout Started #{$order->order_number} (₹{$amount})"],
            default => ['order.placed', "New COD Order #{$order->order_number} (₹{$amount})"],
        };

        $location = $city !== '' ? " from {$city}" : '';
        $body = "{$customer}{$location} ordered {$totalQty} item(s). Status: " . strtoupper((string) $order->order_status) . '.';

        $tokens = $this->safeAdminTokens();

        return $this->sendToTokens(
            event: $event,
            audience: 'admin',
            tokens: $tokens,
            title: $title,
            body: $body,
            link: '/admin/orders',
            data: [
                'orderId' => (string) $order->id,
                'orderNumber' => $order->order_number,
                'paymentMethod' => (string) $order->payment_method,
                'paymentStatus' => (string) $order->payment_status,
                'orderStatus' => (string) $order->order_status,
                'totalAmount' => (string) $order->total_amount,
            ],
            orderNumber: $order->order_number,
        );
    }

    public function notifyAdminsPaymentFailed(Order $order): ?NotificationLog
    {
        $amount = number_format((float) $order->total_amount, 0, '.', ',');
        $tokens = $this->safeAdminTokens();

        return $this->sendToTokens(
            event: 'order.payment_failed',
            audience: 'admin',
            tokens: $tokens,
            title: "Payment Failed: #{$order->order_number}",
            body: "Razorpay signature verification failed for ₹{$amount}.",
            link: '/admin/orders',
            data: [
                'orderId' => (string) $order->id,
                'orderNumber' => $order->order_number,
            ],
            orderNumber: $order->order_number,
        );
    }

    public function notifyCustomerOrderUpdate(Order $order, string $event, string $title, string $body): ?NotificationLog
    {
        $tokens = [];
        if ($this->hasFcmTokensTable()) {
            try {
                $email = strtolower(trim((string) ($order->shipping_address['email'] ?? '')));

                $query = FcmToken::query()->where('order_number', $order->order_number);
                if ($email !== '') {
                    $query->orWhere(function ($q) use ($email): void {
                        $q->where('role', 'customer')->where('email', $email);
                    });
                }

                $tokens = $query->pluck('token')->all();
            } catch (\Throwable $e) {
                Log::warning('Failed to query customer FCM tokens: ' . $e->getMessage());
            }
        }

        return $this->sendToTokens(
            event: $event,
            audience: 'customer',
            tokens: $tokens,
            title: $title,
            body: $body,
            link: '/track-order?q=' . urlencode($order->order_number),
            data: [
                'orderId' => (string) $order->id,
                'orderNumber' => $order->order_number,
                'orderStatus' => (string) $order->order_status,
                'paymentStatus' => (string) $order->payment_status,
                'awbCode' => (string) ($order->shiprocket_info['awbCode'] ?? ''),
            ],
            orderNumber: $order->order_number,
        );
    }

    public function notifyAdminsNewInquiry(Inquiry $inquiry): ?NotificationLog
    {
        $tokens = $this->safeAdminTokens();

        return $this->sendToTokens(
            event: 'inquiry.created',
            audience: 'admin',
            tokens: $tokens,
            title: "New Inquiry: {$inquiry->name}",
            body: "{$inquiry->topic} — " . mb_strimwidth((string) $inquiry->message, 0, 110, '...'),
            link: '/admin/inbox',
            data: [
                'inquiryId' => (string) $inquiry->id,
                'topic' => (string) $inquiry->topic,
            ],
        );
    }

    public function notifyAdminsNewReview(Review $review): ?NotificationLog
    {
        $tokens = $this->safeAdminTokens();
        $productLabel = $review->product_name ? " ({$review->product_name})" : '';

        return $this->sendToTokens(
            event: 'review.created',
            audience: 'admin',
            tokens: $tokens,
            title: "New {$review->rating}★ Review: {$review->customer_name}",
            body: mb_strimwidth((string) $review->comment, 0, 110, '...') . $productLabel,
            link: '/admin/reviews',
            data: [
                'reviewId' => (string) $review->id,
                'rating' => (string) $review->rating,
            ],
            orderNumber: $review->order_number,
        );
    }

    /**
     * @param  array<int, string>  $tokens
     * @param  array<string, string>  $data
     */
    public function sendToTokens(
        string $event,
        string $audience,
        array $tokens,
        string $title,
        string $body,
        string $link = '/admin/orders',
        array $data = [],
        ?string $orderNumber = null,
    ): ?NotificationLog {
        if (! $this->hasNotificationLogsTable()) {
            return null;
        }

        $uniqueTokens = array_values(array_unique(array_filter(array_map('trim', $tokens))));

        try {
            $log = NotificationLog::create([
                'event' => $event,
                'audience' => $audience,
                'order_number' => $orderNumber,
                'title' => $title,
                'body' => $body,
                'link' => $link,
                'data' => $data,
                'target_count' => count($uniqueTokens),
                'sent_count' => 0,
                'failed_count' => 0,
                'status' => 'queued',
            ]);
        } catch (\Throwable $e) {
            Log::warning('Failed to create notification log: ' . $e->getMessage());
            return null;
        }

        if (count($uniqueTokens) === 0) {
            $log->update(['status' => 'no_targets']);

            return $log;
        }

        $sa = $this->loadServiceAccount();
        if (! $sa) {
            $log->update([
                'status' => 'logged_only',
                'error_message' => 'Firebase service account JSON is not configured on server yet.',
            ]);

            return $log;
        }

        try {
            $accessToken = $this->getAccessToken($sa);
        } catch (\Throwable $e) {
            $log->update([
                'status' => 'failed',
                'failed_count' => count($uniqueTokens),
                'error_message' => $e->getMessage(),
            ]);

            return $log;
        }

        $projectId = (string) ($sa['project_id'] ?? $this->getProjectId());
        $endpoint = "https://fcm.googleapis.com/v1/projects/{$projectId}/messages:send";
        $baseUrl = rtrim((string) config('app.url', 'https://pure-desi.com'), '/');
        $fullLink = str_starts_with($link, 'http') ? $link : "{$baseUrl}{$link}";

        $stringData = [];
        foreach (array_merge($data, [
            'event' => $event,
            'title' => $title,
            'body' => $body,
            'link' => $link,
        ]) as $k => $v) {
            $stringData[(string) $k] = (string) $v;
        }

        $sent = 0;
        $failed = 0;
        $errors = [];

        foreach ($uniqueTokens as $token) {
            try {
                $response = Http::withToken($accessToken)
                    ->timeout(8)
                    ->post($endpoint, [
                        'message' => [
                            'token' => $token,
                            'notification' => [
                                'title' => $title,
                                'body' => $body,
                            ],
                            'data' => $stringData,
                            'android' => [
                                'priority' => 'high',
                                'notification' => [
                                    'channel_id' => 'puredesi_admin_alerts_v2',
                                    'sound' => 'puredesi_alert',
                                    'notification_priority' => 'PRIORITY_MAX',
                                    'visibility' => 'PUBLIC',
                                ],
                            ],
                            'webpush' => [
                                'headers' => [
                                    'Urgency' => 'high',
                                ],
                                'notification' => [
                                    'title' => $title,
                                    'body' => $body,
                                    'icon' => '/logo.png',
                                    'badge' => '/logo.png',
                                    'tag' => $orderNumber ? "puredesi-{$orderNumber}" : "puredesi-{$event}",
                                    'requireInteraction' => $audience === 'admin',
                                ],
                                'fcm_options' => [
                                    'link' => $fullLink,
                                ],
                            ],
                        ],
                    ]);

                if ($response->successful()) {
                    $sent++;
                    continue;
                }

                $failed++;
                $errCode = (string) ($response->json('error.details.0.errorCode') ?? $response->json('error.status') ?? '');
                $errMsg = (string) ($response->json('error.message') ?? $response->body());
                $errors[] = $errMsg;

                if (in_array($errCode, ['UNREGISTERED', 'NOT_FOUND', 'INVALID_ARGUMENT'], true)) {
                    FcmToken::query()->where('token_hash', hash('sha256', $token))->delete();
                }
            } catch (\Throwable $e) {
                $failed++;
                $errors[] = $e->getMessage();
            }
        }

        $status = match (true) {
            $sent > 0 && $failed === 0 => 'sent',
            $sent > 0 && $failed > 0 => 'partial',
            default => 'failed',
        };

        $log->update([
            'sent_count' => $sent,
            'failed_count' => $failed,
            'status' => $status,
            'error_message' => count($errors) > 0 ? implode(' | ', array_slice(array_unique($errors), 0, 3)) : null,
        ]);

        return $log;
    }

    /**
     * @param  mixed  $decoded
     */
    private function isValidServiceAccount(mixed $decoded): bool
    {
        return is_array($decoded)
            && ! empty($decoded['client_email'])
            && ! empty($decoded['private_key'])
            && ! empty($decoded['project_id']);
    }

    /**
     * @param  array<string, mixed>  $sa
     */
    private function getAccessToken(array $sa): string
    {
        $cacheKey = 'puredesi_fcm_oauth_' . md5((string) $sa['client_email']);

        return Cache::remember($cacheKey, now()->addMinutes(50), function () use ($sa): string {
            $now = time();
            $header = $this->base64UrlEncode(json_encode(['alg' => 'RS256', 'typ' => 'JWT'], JSON_THROW_ON_ERROR));
            $claims = $this->base64UrlEncode(json_encode([
                'iss' => $sa['client_email'],
                'scope' => 'https://www.googleapis.com/auth/firebase.messaging',
                'aud' => 'https://oauth2.googleapis.com/token',
                'iat' => $now,
                'exp' => $now + 3600,
            ], JSON_THROW_ON_ERROR));

            $signingInput = "{$header}.{$claims}";
            $signature = '';
            $ok = openssl_sign($signingInput, $signature, (string) $sa['private_key'], OPENSSL_ALGO_SHA256);
            if (! $ok) {
                throw new RuntimeException('Failed to sign Google OAuth2 assertion with Firebase private key.');
            }

            $jwt = $signingInput . '.' . $this->base64UrlEncode($signature);

            $response = Http::asForm()->timeout(10)->post('https://oauth2.googleapis.com/token', [
                'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                'assertion' => $jwt,
            ]);

            if ($response->failed() || empty($response->json('access_token'))) {
                throw new RuntimeException('Firebase OAuth2 token exchange failed: ' . $response->body());
            }

            return (string) $response->json('access_token');
        });
    }

    private function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
}
