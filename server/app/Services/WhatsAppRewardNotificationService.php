<?php

namespace App\Services;

use App\Models\CustomerRewardCode;
use App\Models\LoyaltyRewardSetting;
use App\Models\RewardNotificationLog;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Schema;

class WhatsAppRewardNotificationService
{
    public function isConfigured(?LoyaltyRewardSetting $settings = null): bool
    {
        $settings = $settings ?: LoyaltyRewardSetting::getOrCreateDefault();

        return $settings->whatsapp_enabled
            && trim((string) ($settings->whatsapp_phone_number_id ?: config('puredesi.whatsapp.phone_number_id', ''))) !== ''
            && trim($settings->getWhatsappAccessToken()) !== ''
            && trim((string) $settings->whatsapp_template_name) !== '';
    }

    public function sendRewardNotification(
        CustomerRewardCode $reward,
        string $notificationType = 'activation',
        bool $allowDuplicate = false
    ): RewardNotificationLog {
        $settings = LoyaltyRewardSetting::getOrCreateDefault();
        $phone = CustomerRewardCode::normalizePhone($reward->customer_phone);

        if (! $allowDuplicate) {
            $alreadySent = RewardNotificationLog::query()
                ->where('reward_id', $reward->id)
                ->where('notification_type', $notificationType)
                ->whereIn('status', ['sent', 'delivered', 'read'])
                ->exists();

            if ($alreadySent) {
                return RewardNotificationLog::query()
                    ->where('reward_id', $reward->id)
                    ->where('notification_type', $notificationType)
                    ->latest('id')
                    ->first();
            }
        }

        $recipient = $phone !== '' ? '91' . $phone : '';
        $templateName = (string) ($settings->whatsapp_template_name ?: 'pure_desi_loyalty_reward');
        $provider = (string) ($settings->whatsapp_provider ?: 'meta_cloud');

        if ($recipient === '') {
            return $this->recordSkipped($reward, $notificationType, 'missing_phone', $provider, $templateName, 'Customer mobile number is missing or invalid.');
        }

        if ($reward->effectiveStatus() !== CustomerRewardCode::STATUS_ACTIVE) {
            return $this->recordSkipped($reward, $notificationType, $recipient, $provider, $templateName, 'Reward is not active (' . $reward->effectiveStatus() . ').');
        }

        if (! $settings->whatsapp_enabled) {
            return $this->recordSkipped($reward, $notificationType, $recipient, $provider, $templateName, 'WhatsApp reminders are disabled in Loyalty Settings.');
        }

        $token = trim($settings->getWhatsappAccessToken());
        $phoneNumberId = trim((string) ($settings->whatsapp_phone_number_id ?: config('puredesi.whatsapp.phone_number_id', '')));

        if ($token === '' || $phoneNumberId === '') {
            return $this->recordSkipped($reward, $notificationType, $recipient, $provider, $templateName, 'WhatsApp Business API credentials are not configured yet.');
        }

        $maxAttempts = max(1, (int) ($settings->whatsapp_max_attempts ?: 3));
        if (! $allowDuplicate && $reward->whatsapp_attempts >= $maxAttempts && $notificationType !== 'activation') {
            return $this->recordSkipped($reward, $notificationType, $recipient, $provider, $templateName, 'Maximum reminder attempts reached for this reward.');
        }

        // Enforce gentle rate limiting (30 messages per minute)
        $rateKey = 'whatsapp-loyalty-outbound';
        if (RateLimiter::tooManyAttempts($rateKey, 30)) {
            $log = RewardNotificationLog::create([
                'reward_id' => $reward->id,
                'channel' => 'whatsapp',
                'notification_type' => $notificationType,
                'recipient' => $recipient,
                'provider' => $provider,
                'template_name' => $templateName,
                'status' => 'queued',
                'attempts' => 1,
                'error_message' => 'Rate limit deferred; retry scheduled.',
                'scheduled_for' => now()->addMinute(),
            ]);

            return $log;
        }
        RateLimiter::hit($rateKey, 60);

        $baseUrl = rtrim((string) ($settings->whatsapp_api_url ?: config('puredesi.whatsapp.api_url', 'https://graph.facebook.com/v21.0')), '/');
        $endpoint = "{$baseUrl}/{$phoneNumberId}/messages";
        $language = (string) ($settings->whatsapp_template_language ?: 'en');

        $payload = [
            'messaging_product' => 'whatsapp',
            'recipient_type' => 'individual',
            'to' => $recipient,
            'type' => 'template',
            'template' => [
                'name' => $templateName,
                'language' => ['code' => $language],
                'components' => [
                    [
                        'type' => 'body',
                        'parameters' => [
                            ['type' => 'text', 'text' => $reward->customer_name ?: 'Valued Customer'],
                            ['type' => 'text', 'text' => $reward->coupon_code],
                            ['type' => 'text', 'text' => '₹' . number_format((float) $reward->discount_amount, 0)],
                            ['type' => 'text', 'text' => '₹' . number_format((float) $reward->min_order_amount, 0)],
                            ['type' => 'text', 'text' => $reward->expires_at?->format('d M Y') ?? ''],
                            ['type' => 'text', 'text' => $reward->getRewardLandingUrl()],
                        ],
                    ],
                ],
            ],
        ];

        $log = RewardNotificationLog::query()
            ->where('reward_id', $reward->id)
            ->where('notification_type', $notificationType)
            ->where('status', 'queued')
            ->latest('id')
            ->first();

        if ($log) {
            $log->update([
                'recipient' => $recipient,
                'provider' => $provider,
                'template_name' => $templateName,
                'attempts' => (int) $log->attempts + 1,
                'request_payload' => $payload,
            ]);
        } else {
            $log = RewardNotificationLog::create([
                'reward_id' => $reward->id,
                'channel' => 'whatsapp',
                'notification_type' => $notificationType,
                'recipient' => $recipient,
                'provider' => $provider,
                'template_name' => $templateName,
                'status' => 'queued',
                'attempts' => 1,
                'request_payload' => $payload,
                'scheduled_for' => now(),
            ]);
        }

        try {
            $response = Http::withToken($token)
                ->timeout(12)
                ->acceptJson()
                ->post($endpoint, $payload);

            $json = $response->json() ?? [];

            if ($response->successful() && ! empty($json['messages'][0]['id'])) {
                $messageId = (string) $json['messages'][0]['id'];
                $log->update([
                    'status' => 'sent',
                    'provider_message_id' => $messageId,
                    'response_payload' => $json,
                    'sent_at' => now(),
                ]);

                $reward->whatsapp_status = 'sent';
                $reward->whatsapp_attempts = (int) $reward->whatsapp_attempts + 1;
                $reward->last_whatsapp_sent_at = now();
                $reward->save();

                return $log;
            }

            $errMsg = (string) ($json['error']['message'] ?? $response->body() ?: 'WhatsApp API rejected message');
            $log->update([
                'status' => 'failed',
                'error_message' => mb_strimwidth($errMsg, 0, 500, '...'),
                'response_payload' => is_array($json) ? $json : ['raw' => $response->body()],
                'failed_at' => now(),
            ]);

            $reward->whatsapp_status = 'failed';
            $reward->whatsapp_attempts = (int) $reward->whatsapp_attempts + 1;
            $reward->save();

            return $log;
        } catch (\Throwable $e) {
            Log::error('WhatsApp reward notification exception', [
                'reward_id' => $reward->id,
                'error' => $e->getMessage(),
            ]);

            $log->update([
                'status' => 'failed',
                'error_message' => mb_strimwidth($e->getMessage(), 0, 500, '...'),
                'failed_at' => now(),
            ]);

            $reward->whatsapp_status = 'failed';
            $reward->whatsapp_attempts = (int) $reward->whatsapp_attempts + 1;
            $reward->save();

            throw $e;
        }
    }

    /**
     * Verify Meta Cloud API webhook signature (X-Hub-Signature-256).
     */
    public function verifyWebhookSignature(string $rawBody, ?string $signatureHeader): bool
    {
        $settings = LoyaltyRewardSetting::getOrCreateDefault();
        $appSecret = trim($settings->getWhatsappAppSecret());

        if ($appSecret === '') {
            return true;
        }

        if (empty($signatureHeader) || ! str_starts_with($signatureHeader, 'sha256=')) {
            return false;
        }

        $expected = 'sha256=' . hash_hmac('sha256', $rawBody, $appSecret);

        return hash_equals($expected, $signatureHeader);
    }

    /**
     * Process WhatsApp webhook status callbacks (sent, delivered, read, failed).
     *
     * @param  array<string, mixed>  $payload
     */
    public function handleWebhookPayload(array $payload): int
    {
        if (! Schema::hasTable('reward_notification_logs')) {
            return 0;
        }

        $updated = 0;

        foreach (($payload['entry'] ?? []) as $entry) {
            foreach (($entry['changes'] ?? []) as $change) {
                $statuses = $change['value']['statuses'] ?? [];
                foreach ($statuses as $st) {
                    $msgId = (string) ($st['id'] ?? '');
                    $status = strtolower((string) ($st['status'] ?? ''));
                    if ($msgId === '' || $status === '') {
                        continue;
                    }

                    /** @var RewardNotificationLog|null $log */
                    $log = RewardNotificationLog::query()
                        ->where('provider_message_id', $msgId)
                        ->first();

                    if (! $log) {
                        continue;
                    }

                    $allowed = ['sent', 'delivered', 'read', 'failed'];
                    if (! in_array($status, $allowed, true)) {
                        continue;
                    }

                    $log->status = $status;
                    if ($status === 'delivered' && $log->delivered_at === null) {
                        $log->delivered_at = now();
                    }
                    if ($status === 'read' && $log->read_at === null) {
                        $log->read_at = now();
                        if ($log->delivered_at === null) {
                            $log->delivered_at = now();
                        }
                    }
                    if ($status === 'failed') {
                        $log->failed_at = now();
                        $errTitle = (string) ($st['errors'][0]['title'] ?? $st['errors'][0]['message'] ?? 'Delivery failed');
                        $log->error_message = $errTitle;
                    }
                    $log->response_payload = array_merge($log->response_payload ?? [], ['webhook_status' => $st]);
                    $log->save();

                    if ($log->reward) {
                        $log->reward->whatsapp_status = $status;
                        $log->reward->save();
                    }

                    $updated++;
                }
            }
        }

        return $updated;
    }

    private function recordSkipped(
        CustomerRewardCode $reward,
        string $notificationType,
        string $recipient,
        string $provider,
        string $templateName,
        string $reason
    ): RewardNotificationLog {
        $log = RewardNotificationLog::create([
            'reward_id' => $reward->id,
            'channel' => 'whatsapp',
            'notification_type' => $notificationType,
            'recipient' => $recipient,
            'provider' => $provider,
            'template_name' => $templateName,
            'status' => 'skipped',
            'attempts' => 0,
            'error_message' => $reason,
        ]);

        if ($reward->whatsapp_status === 'not_sent') {
            $reward->whatsapp_status = 'skipped';
            $reward->save();
        }

        return $log;
    }
}
