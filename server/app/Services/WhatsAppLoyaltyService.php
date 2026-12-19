<?php

namespace App\Services;

use App\Jobs\SendWhatsAppMessageJob;
use App\Models\LoyaltyCycle;
use App\Models\LoyaltyReward;
use App\Models\LoyaltySetting;
use App\Models\Order;
use App\Models\User;
use App\Models\WhatsAppMessageLog;
use App\Models\WhatsAppSetting;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class WhatsAppLoyaltyService
{
    public function __construct(
        private readonly PhoneNumberService $phoneService,
        private readonly WhatsAppConsentService $consentService,
        private readonly WhatsAppCloudApiService $cloudApi,
        private readonly RewardQrCodeService $qrService,
    ) {}

    public function queueOrderMilestoneMessage(
        Order $order,
        User $user,
        LoyaltyCycle $cycle,
        int $stepNumber,
        ?LoyaltyReward $reward = null,
    ): ?WhatsAppMessageLog {
        $waSettings = WhatsAppSetting::getOrCreateDefault();
        $loyaltySettings = LoyaltySetting::getOrCreateDefault();

        if (! $waSettings->isEnabled() || ! $loyaltySettings->whatsapp_enabled) {
            return null;
        }

        if (! $waSettings->isManualMode() && ! $waSettings->hasCredentials()) {
            return null;
        }

        $eventMap = $this->resolveMilestoneEvent($stepNumber, $cycle->cycle_size, $reward);
        if (! $eventMap) {
            return null;
        }

        [$eventKey, $messageType, $templateKey, $loyaltyToggle] = $eventMap;

        if (! $loyaltySettings->{$loyaltyToggle} || ! $waSettings->isEventEnabled($eventKey)) {
            return null;
        }

        $rawPhone = (string) ($order->shipping_address['phone'] ?? $user->normalized_phone ?? $user->phone ?? '');
        $phone = $this->phoneService->normalize($rawPhone, $waSettings->default_country_code ?: '91');
        if ($phone === '') {
            return null;
        }

        $templateCfg = $waSettings->getTemplateConfig($templateKey);
        $category = strtolower((string) ($templateCfg['category'] ?? 'marketing'));
        $consentRequired = (bool) ($waSettings->consent_required && $loyaltySettings->require_whatsapp_consent);

        $consentCheck = $this->consentService->canSend($phone, $user, $category, $consentRequired);
        if (! $consentCheck['allowed']) {
            return $this->recordSkippedLog(
                customerId: $user->id,
                orderId: $order->id,
                cycleId: $cycle->id,
                rewardId: $reward?->id,
                phone: $phone,
                messageType: $messageType,
                templateCfg: $templateCfg,
                reason: $consentCheck['reason'],
                errorCode: 'OPTED_OUT_OR_NO_CONSENT',
                idempotencyKey: "loyalty:{$cycle->id}:step:{$stepNumber}:order:{$order->id}",
            );
        }

        $customerName = trim((string) ($order->shipping_address['fullName'] ?? $user->name ?? 'Friend')) ?: 'Friend';
        $rewardsUrl = $this->qrService->buildRewardsUrl($cycle->qr_token);
        $shopUrl = rtrim((string) config('puredesi.client_url', config('app.url', 'https://pure-desi.com')), '/') . '/shop';

        $bodyParams = match ($templateKey) {
            'first_order_delivered', 'fourth_order_delivered' => [
                $customerName,
                $rewardsUrl,
            ],
            'second_order_delivered', 'third_order_delivered' => [
                $customerName,
                (string) $stepNumber,
                $rewardsUrl,
            ],
            'fifth_order_reward_unlocked' => [
                $customerName,
                (string) ($reward?->reward_code ?? 'PD159'),
                ($reward && $reward->min_order_amount > 0) ? ('₹' . number_format((float) $reward->min_order_amount, 0)) : 'No minimum order',
                $reward?->expires_at?->format('d M Y') ?? 'No expiry',
                $shopUrl,
            ],
            default => [$customerName, (string) $stepNumber, $rewardsUrl],
        };

        $idempotencyKey = "loyalty:{$cycle->id}:step:{$stepNumber}:order:{$order->id}";

        return $this->createAndDispatchLog(
            waSettings: $waSettings,
            customerId: $user->id,
            orderId: $order->id,
            cycleId: $cycle->id,
            rewardId: $reward?->id,
            phone: $phone,
            messageType: $messageType,
            templateCfg: $templateCfg,
            bodyParams: $bodyParams,
            idempotencyKey: $idempotencyKey,
        );
    }

    public function queueInactivityReminder(LoyaltyCycle $cycle): ?WhatsAppMessageLog
    {
        $waSettings = WhatsAppSetting::getOrCreateDefault();
        $loyaltySettings = LoyaltySetting::getOrCreateDefault();

        if (! $waSettings->isEnabled() || ! $loyaltySettings->whatsapp_enabled || ! $loyaltySettings->reminder_msg_enabled) {
            return null;
        }

        if (! $waSettings->isManualMode() && ! $waSettings->hasCredentials()) {
            return null;
        }

        if (! $waSettings->isEventEnabled('inactivity_reminder')) {
            return null;
        }

        $user = $cycle->user;
        if (! $user) {
            return null;
        }

        $phone = $this->phoneService->normalize((string) ($user->normalized_phone ?? $user->phone ?? ''), $waSettings->default_country_code ?: '91');
        if ($phone === '') {
            return null;
        }

        $templateCfg = $waSettings->getTemplateConfig('loyalty_reminder_inactivity');
        $category = strtolower((string) ($templateCfg['category'] ?? 'marketing'));
        $consentRequired = (bool) ($waSettings->consent_required && $loyaltySettings->require_whatsapp_consent);

        $consentCheck = $this->consentService->canSend($phone, $user, $category, $consentRequired);
        if (! $consentCheck['allowed']) {
            return null;
        }

        if ($this->hasRecentMessageForCustomer($user->id, (int) ($loyaltySettings->reminder_cooldown_hours ?: 72))) {
            return null;
        }

        $rewardsUrl = $this->qrService->buildRewardsUrl($cycle->qr_token);
        $bodyParams = [
            trim((string) ($user->name ?: 'Friend')),
            (string) $cycle->completed_orders_count,
            $rewardsUrl,
        ];

        $idempotencyKey = "reminder:inactivity:cycle:{$cycle->id}:step:{$cycle->completed_orders_count}";

        $log = $this->createAndDispatchLog(
            waSettings: $waSettings,
            customerId: $user->id,
            orderId: null,
            cycleId: $cycle->id,
            rewardId: null,
            phone: $phone,
            messageType: 'inactivity_reminder',
            templateCfg: $templateCfg,
            bodyParams: $bodyParams,
            idempotencyKey: $idempotencyKey,
        );

        if ($log) {
            $cycle->last_inactivity_reminded_at = now();
            $cycle->save();
        }

        return $log;
    }

    public function queueExpiryReminder(LoyaltyReward $reward, string $tier): ?WhatsAppMessageLog
    {
        $waSettings = WhatsAppSetting::getOrCreateDefault();
        $loyaltySettings = LoyaltySetting::getOrCreateDefault();

        if (! $waSettings->isEnabled() || ! $loyaltySettings->whatsapp_enabled || ! $loyaltySettings->reminder_msg_enabled) {
            return null;
        }

        if (! $waSettings->isManualMode() && ! $waSettings->hasCredentials()) {
            return null;
        }

        if (! $waSettings->isEventEnabled('expiry_reminder')) {
            return null;
        }

        if (! $reward->isRedeemable()) {
            return null;
        }

        $user = $reward->user;
        if (! $user) {
            return null;
        }

        $phone = $this->phoneService->normalize((string) ($user->normalized_phone ?? $user->phone ?? ''), $waSettings->default_country_code ?: '91');
        if ($phone === '') {
            return null;
        }

        $templateCfg = $waSettings->getTemplateConfig('loyalty_reminder_expiry');
        $category = strtolower((string) ($templateCfg['category'] ?? 'marketing'));
        $consentRequired = (bool) ($waSettings->consent_required && $loyaltySettings->require_whatsapp_consent);

        $consentCheck = $this->consentService->canSend($phone, $user, $category, $consentRequired);
        if (! $consentCheck['allowed']) {
            return null;
        }

        if ($this->hasRecentMessageForCustomer($user->id, (int) ($loyaltySettings->reminder_cooldown_hours ?: 72))) {
            return null;
        }

        $shopUrl = rtrim((string) config('puredesi.client_url', config('app.url', 'https://pure-desi.com')), '/') . '/shop';
        $bodyParams = [
            trim((string) ($user->name ?: 'Friend')),
            $reward->reward_code,
            $reward->expires_at?->format('d M Y') ?? '',
            $shopUrl,
        ];

        $messageType = $tier === 'final' ? 'expiry_reminder_7d' : 'expiry_reminder_30d';
        $idempotencyKey = "reminder:expiry:{$tier}:reward:{$reward->id}";

        $log = $this->createAndDispatchLog(
            waSettings: $waSettings,
            customerId: $user->id,
            orderId: null,
            cycleId: $reward->loyalty_cycle_id,
            rewardId: $reward->id,
            phone: $phone,
            messageType: $messageType,
            templateCfg: $templateCfg,
            bodyParams: $bodyParams,
            idempotencyKey: $idempotencyKey,
        );

        if ($log) {
            if ($tier === 'final') {
                $reward->reminded_final_at = now();
            } else {
                $reward->reminded_primary_at = now();
            }
            $reward->save();
        }

        return $log;
    }

    /**
     * Send a test message directly (synchronously reports real Meta API result for Admin verification).
     *
     * @param  array<int, string>  $params
     * @return array{ok: bool, log: WhatsAppMessageLog, error: string|null}
     */
    public function sendTestMessage(
        string $rawPhone,
        string $mode = 'template',
        string $templateKey = 'first_order_delivered',
        ?string $customText = null,
        array $params = [],
    ): array {
        $waSettings = WhatsAppSetting::getOrCreateDefault();
        $phone = $this->phoneService->normalize($rawPhone, $waSettings->default_country_code ?: '91');

        if ($mode === 'text') {
            $body = trim((string) ($customText ?: 'Pure Desi WhatsApp Cloud API live test message.'));
            $payload = $this->cloudApi->buildTextPayload($phone, $body);
            $templateName = null;
            $language = $waSettings->default_language ?: 'en';
            $category = 'service';
            $preview = $body;
        } else {
            $tpl = $waSettings->getTemplateConfig($templateKey);
            $templateName = (string) ($tpl['name'] ?? 'hello_world');
            $language = (string) ($tpl['language'] ?? $waSettings->default_language ?: 'en');
            $category = strtolower((string) ($tpl['category'] ?? 'marketing'));
            $effectiveParams = count($params) > 0
                ? $params
                : $this->sampleParamsForTemplate($templateKey);
            $payload = $this->cloudApi->buildTemplatePayload($phone, $templateName, $language, $effectiveParams);
            $preview = $this->renderPreview((string) ($tpl['sampleBody'] ?? $templateName), $effectiveParams);
        }

        $log = WhatsAppMessageLog::create([
            'phone_number' => $phone,
            'message_type' => 'test_message',
            'template_category' => $category,
            'template_name' => $templateName,
            'template_language' => $language,
            'message_payload' => $payload,
            'rendered_preview' => $preview,
            'idempotency_key' => 'test:' . Str::uuid(),
            'status' => WhatsAppMessageLog::STATUS_PENDING,
            'estimated_cost' => $waSettings->estimateCostForCategory($category),
            'cost_currency' => (string) ($waSettings->cost_rates['currency'] ?? 'INR'),
            'is_test' => true,
            'queued_at' => now(),
        ]);

        $result = $this->cloudApi->sendPayload($payload, $waSettings);

        if ($result['ok']) {
            $log->forceFill([
                'status' => WhatsAppMessageLog::STATUS_SENT,
                'meta_message_id' => $result['metaMessageId'],
                'sent_at' => now(),
            ])->save();

            return ['ok' => true, 'log' => $log->fresh(), 'error' => null];
        }

        $log->forceFill([
            'status' => WhatsAppMessageLog::STATUS_FAILED,
            'failed_at' => now(),
            'error_code' => $result['errorCode'],
            'error_message' => $result['errorMessage'],
        ])->save();

        return ['ok' => false, 'log' => $log->fresh(), 'error' => $result['errorMessage']];
    }

    /**
     * Retry a failed message without duplicating already-successful messages.
     *
     * @return array{ok: bool, message: string, log: WhatsAppMessageLog}
     */
    public function retryFailedLog(WhatsAppMessageLog $log): array
    {
        return DB::transaction(function () use ($log): array {
            /** @var WhatsAppMessageLog $locked */
            $locked = WhatsAppMessageLog::query()->whereKey($log->id)->lockForUpdate()->firstOrFail();

            if (in_array($locked->status, [
                WhatsAppMessageLog::STATUS_SENT,
                WhatsAppMessageLog::STATUS_DELIVERED,
                WhatsAppMessageLog::STATUS_READ,
            ], true)) {
                return [
                    'ok' => false,
                    'message' => 'Message has already been sent/delivered and cannot be retried.',
                    'log' => $locked,
                ];
            }

            if ($locked->status === WhatsAppMessageLog::STATUS_CANCELLED) {
                return [
                    'ok' => false,
                    'message' => 'Cancelled messages cannot be retried.',
                    'log' => $locked,
                ];
            }

            $waSettings = WhatsAppSetting::getOrCreateDefault();
            $locked->forceFill([
                'status' => WhatsAppMessageLog::STATUS_QUEUED,
                'queued_at' => now(),
                'failed_at' => null,
                'error_code' => null,
                'error_message' => null,
            ])->save();

            $this->dispatchJob($locked->id, $waSettings);

            return [
                'ok' => true,
                'message' => 'Message re-queued for WhatsApp delivery.',
                'log' => $locked->fresh(),
            ];
        });
    }

    public function cancelLog(WhatsAppMessageLog $log): WhatsAppMessageLog
    {
        if (in_array($log->status, [WhatsAppMessageLog::STATUS_PENDING, WhatsAppMessageLog::STATUS_QUEUED], true)) {
            $log->forceFill([
                'status' => WhatsAppMessageLog::STATUS_CANCELLED,
                'cancelled_at' => now(),
                'error_code' => 'CANCELLED_BY_ADMIN',
                'error_message' => 'Cancelled by administrator before dispatch.',
            ])->save();
        }

        return $log->fresh();
    }

    public function markManualLogSent(WhatsAppMessageLog $log): WhatsAppMessageLog
    {
        if (! in_array($log->status, [WhatsAppMessageLog::STATUS_DELIVERED, WhatsAppMessageLog::STATUS_READ], true)) {
            $log->forceFill([
                'status' => WhatsAppMessageLog::STATUS_SENT,
                'sent_at' => $log->sent_at ?: now(),
                'meta_message_id' => $log->meta_message_id ?: ('manual_' . $log->id),
                'estimated_cost' => 0,
                'error_code' => null,
                'error_message' => null,
            ])->save();
        }

        return $log->fresh(['customer', 'order']);
    }

    /**
     * Build (or retrieve) a manual click-to-chat WhatsApp draft for an Order or LoyaltyCycle.
     *
     * @return array{log: WhatsAppMessageLog, consentAllowed: bool, consentReason: string}
     */
    public function createManualDraft(
        ?Order $order = null,
        ?LoyaltyCycle $cycle = null,
        ?string $customMessage = null,
    ): array {
        $waSettings = WhatsAppSetting::getOrCreateDefault();
        $user = $order?->user ?? $cycle?->user;
        $rawPhone = (string) ($order?->shipping_address['phone'] ?? $user?->normalized_phone ?? $user?->phone ?? '');
        $phone = $this->phoneService->normalize($rawPhone, $waSettings->default_country_code ?: '91');

        $customerName = trim((string) ($order?->shipping_address['fullName'] ?? $user?->name ?? 'Friend')) ?: 'Friend';
        $rewardsUrl = $this->qrService->buildRewardsUrl($cycle?->qr_token ?? $order?->loyaltyCycle?->qr_token);
        $shopUrl = rtrim((string) config('puredesi.client_url', config('app.url', 'https://pure-desi.com')), '/') . '/shop';

        $effectiveCycle = $cycle ?? $order?->loyaltyCycle;
        $step = (int) ($order?->loyalty_step ?? $effectiveCycle?->completed_orders_count ?? 0);
        $reward = $effectiveCycle?->reward;

        if ($customMessage !== null && trim($customMessage) !== '') {
            $preview = trim($customMessage);
            $messageType = 'manual_custom';
            $templateKey = 'marketing_campaign';
        } elseif ($order && $order->order_status !== 'delivered') {
            $trackUrl = rtrim((string) config('puredesi.client_url', config('app.url', 'https://pure-desi.com')), '/') . '/track-order/' . $order->order_number;
            $preview = "Hi {$customerName}! Thank you for your Pure Desi order #{$order->order_number} (Status: " . strtoupper((string) $order->order_status) . ").\n\nTrack your shipment:\n{$trackUrl}\n\nPure Desi — Asli Swad, Apno Ke Naam ❤️";
            $messageType = 'manual_order_update';
            $templateKey = 'order_utility_update';
        } else {
            $eventMap = $this->resolveMilestoneEvent(max(1, $step), max(1, (int) ($effectiveCycle?->cycle_size ?? 5)), $reward);
            $messageType = $eventMap ? $eventMap[1] : 'first_order_delivered';
            $templateKey = $eventMap ? $eventMap[2] : 'first_order_delivered';
            $tpl = $waSettings->getTemplateConfig($templateKey);
            $params = match ($templateKey) {
                'first_order_delivered', 'fourth_order_delivered' => [$customerName, $rewardsUrl],
                'second_order_delivered', 'third_order_delivered' => [$customerName, (string) max(1, $step), $rewardsUrl],
                'fifth_order_reward_unlocked' => [
                    $customerName,
                    (string) ($reward?->reward_code ?? 'PD159'),
                    ($reward && $reward->min_order_amount > 0) ? ('₹' . number_format((float) $reward->min_order_amount, 0)) : 'No minimum order',
                    $reward?->expires_at?->format('d M Y') ?? 'No expiry',
                    $shopUrl,
                ],
                default => [$customerName, $rewardsUrl],
            };
            $preview = $this->renderPreview((string) ($tpl['sampleBody'] ?? $templateKey), $params);
        }

        $tplCfg = $waSettings->getTemplateConfig($templateKey);
        $category = strtolower((string) ($tplCfg['category'] ?? 'marketing'));
        $consentCheck = $this->consentService->canSend($phone, $user, $category, (bool) $waSettings->consent_required);

        $log = WhatsAppMessageLog::create([
            'customer_id' => $user?->id,
            'order_id' => $order?->id,
            'loyalty_cycle_id' => $effectiveCycle?->id,
            'reward_id' => $reward?->id,
            'phone_number' => $phone,
            'message_type' => $messageType,
            'template_category' => $category,
            'template_name' => (string) ($tplCfg['name'] ?? $templateKey),
            'template_language' => (string) ($tplCfg['language'] ?? $waSettings->default_language ?: 'en'),
            'message_payload' => [
                'mode' => 'manual_wa_me',
                'phone' => $phone,
                'text' => $preview,
            ],
            'rendered_preview' => $preview,
            'idempotency_key' => 'manual:' . Str::uuid(),
            'status' => WhatsAppMessageLog::STATUS_PENDING,
            'estimated_cost' => 0,
            'cost_currency' => (string) ($waSettings->cost_rates['currency'] ?? 'INR'),
            'is_test' => false,
            'queued_at' => now(),
        ]);

        return [
            'log' => $log->fresh(['customer', 'order']),
            'consentAllowed' => $consentCheck['allowed'],
            'consentReason' => $consentCheck['reason'],
        ];
    }

    /**
     * @param  array<string, mixed>  $templateCfg
     * @param  array<int, string>  $bodyParams
     */
    private function createAndDispatchLog(
        WhatsAppSetting $waSettings,
        ?int $customerId,
        ?int $orderId,
        ?int $cycleId,
        ?int $rewardId,
        string $phone,
        string $messageType,
        array $templateCfg,
        array $bodyParams,
        string $idempotencyKey,
    ): ?WhatsAppMessageLog {
        $existing = WhatsAppMessageLog::query()->where('idempotency_key', $idempotencyKey)->first();
        if ($existing) {
            return $existing;
        }

        $templateName = (string) ($templateCfg['name'] ?? '');
        $language = (string) ($templateCfg['language'] ?? $waSettings->default_language ?: 'en');
        $category = strtolower((string) ($templateCfg['category'] ?? 'marketing'));
        $preview = $this->renderPreview((string) ($templateCfg['sampleBody'] ?? $templateName), $bodyParams);

        if ($waSettings->isManualMode()) {
            return WhatsAppMessageLog::create([
                'customer_id' => $customerId,
                'order_id' => $orderId,
                'loyalty_cycle_id' => $cycleId,
                'reward_id' => $rewardId,
                'phone_number' => $phone,
                'message_type' => $messageType,
                'template_category' => $category,
                'template_name' => $templateName,
                'template_language' => $language,
                'message_payload' => [
                    'mode' => 'manual_wa_me',
                    'phone' => $phone,
                    'text' => $preview,
                ],
                'rendered_preview' => $preview,
                'idempotency_key' => $idempotencyKey,
                'status' => WhatsAppMessageLog::STATUS_PENDING,
                'estimated_cost' => 0,
                'cost_currency' => (string) ($waSettings->cost_rates['currency'] ?? 'INR'),
                'is_test' => false,
                'queued_at' => now(),
            ]);
        }

        $payload = $this->cloudApi->buildTemplatePayload($phone, $templateName, $language, $bodyParams);

        $log = WhatsAppMessageLog::create([
            'customer_id' => $customerId,
            'order_id' => $orderId,
            'loyalty_cycle_id' => $cycleId,
            'reward_id' => $rewardId,
            'phone_number' => $phone,
            'message_type' => $messageType,
            'template_category' => $category,
            'template_name' => $templateName,
            'template_language' => $language,
            'message_payload' => $payload,
            'rendered_preview' => $preview,
            'idempotency_key' => $idempotencyKey,
            'status' => WhatsAppMessageLog::STATUS_QUEUED,
            'estimated_cost' => $waSettings->estimateCostForCategory($category),
            'cost_currency' => (string) ($waSettings->cost_rates['currency'] ?? 'INR'),
            'is_test' => false,
            'queued_at' => now(),
        ]);

        $this->dispatchJob($log->id, $waSettings);

        return $log;
    }

    /**
     * @param  array<string, mixed>  $templateCfg
     */
    private function recordSkippedLog(
        ?int $customerId,
        ?int $orderId,
        ?int $cycleId,
        ?int $rewardId,
        string $phone,
        string $messageType,
        array $templateCfg,
        string $reason,
        string $errorCode,
        string $idempotencyKey,
    ): WhatsAppMessageLog {
        return WhatsAppMessageLog::firstOrCreate(
            ['idempotency_key' => $idempotencyKey],
            [
                'customer_id' => $customerId,
                'order_id' => $orderId,
                'loyalty_cycle_id' => $cycleId,
                'reward_id' => $rewardId,
                'phone_number' => $phone,
                'message_type' => $messageType,
                'template_category' => strtolower((string) ($templateCfg['category'] ?? 'marketing')),
                'template_name' => (string) ($templateCfg['name'] ?? ''),
                'template_language' => (string) ($templateCfg['language'] ?? 'en'),
                'status' => WhatsAppMessageLog::STATUS_CANCELLED,
                'error_code' => $errorCode,
                'error_message' => $reason,
                'estimated_cost' => 0,
                'cancelled_at' => now(),
            ]
        );
    }

    private function dispatchJob(int $logId, WhatsAppSetting $waSettings): void
    {
        $job = new SendWhatsAppMessageJob($logId);
        $queueName = trim((string) ($waSettings->queue_name ?: 'default'));
        $queueConnection = trim((string) ($waSettings->queue_connection ?: config('queue.default', 'database')));

        if (config('queue.default') !== 'sync' && $queueConnection !== '') {
            $job->onConnection($queueConnection);
        }
        if ($queueName !== '' && $queueName !== 'default') {
            $job->onQueue($queueName);
        }

        dispatch($job);
    }

    private function hasRecentMessageForCustomer(int $userId, int $cooldownHours): bool
    {
        if ($cooldownHours <= 0) {
            return false;
        }

        return WhatsAppMessageLog::query()
            ->where('customer_id', $userId)
            ->where('is_test', false)
            ->whereIn('status', [
                WhatsAppMessageLog::STATUS_QUEUED,
                WhatsAppMessageLog::STATUS_SENT,
                WhatsAppMessageLog::STATUS_DELIVERED,
                WhatsAppMessageLog::STATUS_READ,
            ])
            ->where('created_at', '>=', now()->subHours($cooldownHours))
            ->exists();
    }

    /**
     * @return array{0: string, 1: string, 2: string, 3: string}|null
     */
    private function resolveMilestoneEvent(int $stepNumber, int $cycleSize, ?LoyaltyReward $reward): ?array
    {
        if ($reward !== null || $stepNumber >= $cycleSize) {
            return ['fifth_order_reward', 'reward_unlocked', 'fifth_order_reward_unlocked', 'reward_unlocked_msg_enabled'];
        }

        return match ($stepNumber) {
            1 => ['first_order', 'first_order_delivered', 'first_order_delivered', 'first_order_msg_enabled'],
            2 => ['second_order', 'second_order_delivered', 'second_order_delivered', 'progress_msg_enabled'],
            3 => ['third_order', 'third_order_delivered', 'third_order_delivered', 'progress_msg_enabled'],
            4 => ['fourth_order', 'fourth_order_delivered', 'fourth_order_delivered', 'progress_msg_enabled'],
            default => ['second_order', "order_{$stepNumber}_delivered", 'loyalty_progress_generic', 'progress_msg_enabled'],
        };
    }

    /**
     * @param  array<int, string>  $params
     */
    private function renderPreview(string $template, array $params): string
    {
        $rendered = $template;
        foreach (array_values($params) as $idx => $val) {
            $pos = $idx + 1;
            $rendered = str_replace('{{' . $pos . '}}', $val, $rendered);
        }

        return $rendered;
    }

    /**
     * @return array<int, string>
     */
    private function sampleParamsForTemplate(string $templateKey): array
    {
        $baseUrl = rtrim((string) config('puredesi.client_url', config('app.url', 'https://pure-desi.com')), '/');

        return match ($templateKey) {
            'first_order_delivered', 'fourth_order_delivered' => ['Aarav', $baseUrl . '/my-rewards'],
            'second_order_delivered' => ['Aarav', '2', $baseUrl . '/my-rewards'],
            'third_order_delivered', 'loyalty_progress_generic' => ['Aarav', '3', $baseUrl . '/my-rewards'],
            'fifth_order_reward_unlocked' => ['Aarav', 'PD159-TEST99', '₹499', now()->addDays(90)->format('d M Y'), $baseUrl . '/shop'],
            'loyalty_reminder_inactivity' => ['Aarav', '2', $baseUrl . '/my-rewards'],
            'loyalty_reminder_expiry' => ['Aarav', 'PD159-TEST99', now()->addDays(7)->format('d M Y'), $baseUrl . '/shop'],
            'order_utility_update' => ['Aarav', 'PD-100001', $baseUrl . '/track-order'],
            default => ['Aarav', $baseUrl . '/shop'],
        };
    }
}
