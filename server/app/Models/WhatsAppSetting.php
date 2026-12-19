<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Crypt;

class WhatsAppSetting extends Model
{
    use SerializesApiAttributes;

    protected $table = 'whatsapp_settings';

    protected $fillable = [
        'key',
        'enabled',
        'sending_mode',
        'api_provider',
        'environment',
        'api_version',
        'business_account_id',
        'phone_number_id',
        'access_token_encrypted',
        'webhook_verify_token_encrypted',
        'app_secret_encrypted',
        'default_language',
        'default_country_code',
        'api_timeout_seconds',
        'max_retries',
        'retry_backoff_seconds',
        'rate_limit_per_minute',
        'queue_connection',
        'queue_name',
        'consent_required',
        'allow_text_fallback',
        'templates',
        'enabled_events',
        'reminder_schedule',
        'cost_rates',
        'last_connection_check_at',
        'last_connection_status',
        'last_connection_error',
    ];

    protected $hidden = [
        'access_token_encrypted',
        'webhook_verify_token_encrypted',
        'app_secret_encrypted',
    ];

    protected function casts(): array
    {
        return [
            'enabled' => 'boolean',
            'api_timeout_seconds' => 'integer',
            'max_retries' => 'integer',
            'retry_backoff_seconds' => 'array',
            'rate_limit_per_minute' => 'integer',
            'consent_required' => 'boolean',
            'allow_text_fallback' => 'boolean',
            'templates' => 'array',
            'enabled_events' => 'array',
            'reminder_schedule' => 'array',
            'cost_rates' => 'array',
            'last_connection_check_at' => 'datetime',
        ];
    }

    /**
     * Default template definitions with Meta category classification.
     * Note: Meta classifies loyalty progress, rewards, and promotional reminders as MARKETING.
     * Only strict transactional order/shipping confirmations qualify as UTILITY upon Meta approval.
     *
     * @return array<string, array<string, mixed>>
     */
    public static function defaultTemplates(): array
    {
        return [
            'first_order_delivered' => [
                'name' => 'puredesi_loyalty_first_order',
                'category' => 'marketing',
                'language' => 'en',
                'variableCount' => 2,
                'variables' => ['customer_name', 'rewards_url'],
                'sampleBody' => "Hi {{1}}! Thank you for choosing Pure Desi.\n\nYour Pure Desi Loyalty Rewards journey has officially started!\n\nComplete 5 eligible orders and unlock a special ₹159 reward.\n\nTrack your progress:\n{{2}}\n\nThank you for being part of Pure Desi ❤️",
            ],
            'second_order_delivered' => [
                'name' => 'puredesi_loyalty_second_order',
                'category' => 'marketing',
                'language' => 'en',
                'variableCount' => 3,
                'variables' => ['customer_name', 'completed_count', 'rewards_url'],
                'sampleBody' => "Hi {{1}}! Thank you for ordering from Pure Desi again.\n\nYour loyalty progress is now {{2}}/5 orders completed.\n\nYou are getting closer to your ₹159 reward!\n\nTrack your rewards:\n{{3}}\n\nPure Desi – Asli Swad, Apno Ke Naam.",
            ],
            'third_order_delivered' => [
                'name' => 'puredesi_loyalty_third_order',
                'category' => 'marketing',
                'language' => 'en',
                'variableCount' => 3,
                'variables' => ['customer_name', 'completed_count', 'rewards_url'],
                'sampleBody' => "Hi {{1}}! You are halfway through your Pure Desi Rewards journey.\n\n{{2}}/5 orders completed.\n\nJust 2 more eligible orders to unlock your ₹159 reward!\n\nTrack your progress:\n{{3}}",
            ],
            'fourth_order_delivered' => [
                'name' => 'puredesi_loyalty_fourth_order',
                'category' => 'marketing',
                'language' => 'en',
                'variableCount' => 2,
                'variables' => ['customer_name', 'rewards_url'],
                'sampleBody' => "Hi {{1}}! Amazing!\n\nYou have completed 4 out of 5 Pure Desi loyalty orders.\n\nYour next eligible order will complete your reward journey and unlock ₹159 OFF.\n\nTrack your progress:\n{{2}}",
            ],
            'fifth_order_reward_unlocked' => [
                'name' => 'puredesi_loyalty_reward_unlocked',
                'category' => 'marketing',
                'language' => 'en',
                'variableCount' => 5,
                'variables' => ['customer_name', 'reward_code', 'min_order', 'valid_until', 'shop_url'],
                'sampleBody' => "Congratulations {{1}}!\n\nYou have completed all 5 Pure Desi Loyalty Rewards orders.\n\nYour ₹159 OFF reward is now unlocked!\n\nReward Code: {{2}}\n\nMinimum Order: {{3}}\n\nValid Until: {{4}}\n\nShop Now:\n{{5}}\n\nThank you for choosing Pure Desi ❤️",
            ],
            'loyalty_progress_generic' => [
                'name' => 'puredesi_loyalty_progress',
                'category' => 'marketing',
                'language' => 'en',
                'variableCount' => 3,
                'variables' => ['customer_name', 'completed_count', 'rewards_url'],
            ],
            'loyalty_reminder_inactivity' => [
                'name' => 'puredesi_loyalty_inactivity_reminder',
                'category' => 'marketing',
                'language' => 'en',
                'variableCount' => 3,
                'variables' => ['customer_name', 'completed_count', 'rewards_url'],
                'sampleBody' => "Hi {{1}}! You already have {{2}}/5 Pure Desi Loyalty orders completed. Place your next order to move closer to ₹159 OFF!\n\nTrack your rewards:\n{{3}}",
            ],
            'loyalty_reminder_expiry' => [
                'name' => 'puredesi_loyalty_expiry_reminder',
                'category' => 'marketing',
                'language' => 'en',
                'variableCount' => 4,
                'variables' => ['customer_name', 'reward_code', 'valid_until', 'shop_url'],
                'sampleBody' => "Hi {{1}}! Reminder: Your Pure Desi ₹159 OFF reward ({{2}}) expires on {{3}}. Use it on your next order!\n\nShop Now:\n{{4}}",
            ],
            'order_utility_update' => [
                'name' => 'puredesi_order_status_utility',
                'category' => 'utility',
                'language' => 'en',
                'variableCount' => 3,
                'variables' => ['customer_name', 'order_number', 'tracking_url'],
            ],
            'marketing_campaign' => [
                'name' => 'puredesi_marketing_offer',
                'category' => 'marketing',
                'language' => 'en',
                'variableCount' => 2,
                'variables' => ['customer_name', 'shop_url'],
            ],
        ];
    }

    /**
     * @return array<string, bool>
     */
    public static function defaultEnabledEvents(): array
    {
        return [
            'first_order' => true,
            'second_order' => true,
            'third_order' => true,
            'fourth_order' => true,
            'fifth_order_reward' => true,
            'inactivity_reminder' => true,
            'expiry_reminder' => true,
            'order_utility' => false,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function defaultCostRates(): array
    {
        return [
            'currency' => 'INR',
            'marketing' => 0.88,
            'utility' => 0.14,
            'authentication' => 0.14,
            'service' => 0.00,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function defaultPayload(): array
    {
        return [
            'key' => 'main',
            'enabled' => (bool) config('services.whatsapp.enabled', false),
            'sending_mode' => 'manual',
            'api_provider' => 'meta_cloud_api',
            'environment' => (string) config('services.whatsapp.environment', 'production'),
            'api_version' => (string) config('services.whatsapp.api_version', 'v21.0'),
            'business_account_id' => (string) config('services.whatsapp.business_account_id', ''),
            'phone_number_id' => (string) config('services.whatsapp.phone_number_id', ''),
            'default_language' => (string) config('services.whatsapp.default_language', 'en'),
            'default_country_code' => (string) config('services.whatsapp.default_country_code', '91'),
            'api_timeout_seconds' => (int) config('services.whatsapp.timeout', 15),
            'max_retries' => 3,
            'retry_backoff_seconds' => [60, 300, 900],
            'rate_limit_per_minute' => (int) config('services.whatsapp.rate_limit_per_minute', 60),
            'queue_connection' => (string) config('services.whatsapp.queue_connection', config('queue.default', 'database')),
            'queue_name' => (string) config('services.whatsapp.queue_name', 'default'),
            'consent_required' => true,
            'allow_text_fallback' => false,
            'templates' => static::defaultTemplates(),
            'enabled_events' => static::defaultEnabledEvents(),
            'reminder_schedule' => [
                'inactivity_days' => 21,
                'expiry_primary_days' => 30,
                'expiry_final_days' => 7,
                'cooldown_hours' => 72,
            ],
            'cost_rates' => static::defaultCostRates(),
        ];
    }

    public static function getOrCreateDefault(): self
    {
        return static::firstOrCreate(['key' => 'main'], static::defaultPayload());
    }

    public function setAccessToken(?string $plain): void
    {
        $val = trim((string) $plain);
        $this->access_token_encrypted = $val !== '' ? Crypt::encryptString($val) : null;
    }

    public function getAccessToken(): string
    {
        if (! empty($this->access_token_encrypted)) {
            try {
                return Crypt::decryptString($this->access_token_encrypted);
            } catch (\Throwable) {
                return '';
            }
        }

        return (string) config('services.whatsapp.access_token', '');
    }

    public function setWebhookVerifyToken(?string $plain): void
    {
        $val = trim((string) $plain);
        $this->webhook_verify_token_encrypted = $val !== '' ? Crypt::encryptString($val) : null;
    }

    public function getWebhookVerifyToken(): string
    {
        if (! empty($this->webhook_verify_token_encrypted)) {
            try {
                return Crypt::decryptString($this->webhook_verify_token_encrypted);
            } catch (\Throwable) {
                return '';
            }
        }

        return (string) config('services.whatsapp.webhook_verify_token', '');
    }

    public function setAppSecret(?string $plain): void
    {
        $val = trim((string) $plain);
        $this->app_secret_encrypted = $val !== '' ? Crypt::encryptString($val) : null;
    }

    public function getAppSecret(): string
    {
        if (! empty($this->app_secret_encrypted)) {
            try {
                return Crypt::decryptString($this->app_secret_encrypted);
            } catch (\Throwable) {
                return '';
            }
        }

        return (string) config('services.whatsapp.app_secret', '');
    }

    public function getEffectivePhoneNumberId(): string
    {
        $db = trim((string) $this->phone_number_id);

        return $db !== '' ? $db : trim((string) config('services.whatsapp.phone_number_id', ''));
    }

    public function getEffectiveBusinessAccountId(): string
    {
        $db = trim((string) $this->business_account_id);

        return $db !== '' ? $db : trim((string) config('services.whatsapp.business_account_id', ''));
    }

    public function getEffectiveApiVersion(): string
    {
        $db = trim((string) $this->api_version);

        return $db !== '' ? $db : trim((string) config('services.whatsapp.api_version', 'v21.0'));
    }

    public function isEnabled(): bool
    {
        return (bool) ($this->enabled || config('services.whatsapp.enabled', false));
    }

    public function isManualMode(): bool
    {
        return ($this->sending_mode ?: 'manual') !== 'auto_api';
    }

    public function hasCredentials(): bool
    {
        return $this->getEffectivePhoneNumberId() !== '' && $this->getAccessToken() !== '';
    }

    public function getTemplateConfig(string $key): array
    {
        $defaults = static::defaultTemplates()[$key] ?? [];
        $stored = is_array($this->templates) ? ($this->templates[$key] ?? []) : [];

        return array_merge($defaults, is_array($stored) ? $stored : []);
    }

    public function isEventEnabled(string $eventKey): bool
    {
        $events = array_merge(static::defaultEnabledEvents(), is_array($this->enabled_events) ? $this->enabled_events : []);

        return (bool) ($events[$eventKey] ?? false);
    }

    public function estimateCostForCategory(string $category): float
    {
        $rates = array_merge(static::defaultCostRates(), is_array($this->cost_rates) ? $this->cost_rates : []);
        $cat = strtolower($category);

        return (float) ($rates[$cat] ?? 0.0);
    }

    public static function maskSecret(?string $value): string
    {
        $val = trim((string) $value);
        if ($val === '') {
            return '';
        }
        $len = strlen($val);
        if ($len <= 8) {
            return str_repeat('•', $len);
        }

        return substr($val, 0, 4) . str_repeat('•', min(16, $len - 8)) . substr($val, -4);
    }

    /**
     * Safe serialized view for Admin UI (never exposes raw tokens/secrets).
     *
     * @return array<string, mixed>
     */
    public function toAdminArray(): array
    {
        $accessToken = $this->getAccessToken();
        $verifyToken = $this->getWebhookVerifyToken();
        $appSecret = $this->getAppSecret();

        $templates = static::defaultTemplates();
        if (is_array($this->templates)) {
            foreach ($this->templates as $k => $v) {
                if (is_array($v)) {
                    $templates[$k] = array_merge($templates[$k] ?? [], $v);
                }
            }
        }

        return array_merge($this->apiBaseAttributes(), [
            'enabled' => $this->isEnabled(),
            'sendingMode' => $this->sending_mode ?: 'manual',
            'apiProvider' => $this->api_provider ?: 'meta_cloud_api',
            'environment' => $this->environment ?: 'production',
            'apiVersion' => $this->getEffectiveApiVersion(),
            'businessAccountId' => $this->getEffectiveBusinessAccountId(),
            'phoneNumberId' => $this->getEffectivePhoneNumberId(),
            'hasAccessToken' => $accessToken !== '',
            'accessTokenMasked' => static::maskSecret($accessToken),
            'hasWebhookVerifyToken' => $verifyToken !== '',
            'webhookVerifyTokenMasked' => static::maskSecret($verifyToken),
            'hasAppSecret' => $appSecret !== '',
            'appSecretMasked' => static::maskSecret($appSecret),
            'defaultLanguage' => $this->default_language ?: 'en',
            'defaultCountryCode' => $this->default_country_code ?: '91',
            'apiTimeoutSeconds' => (int) ($this->api_timeout_seconds ?: 15),
            'maxRetries' => (int) ($this->max_retries ?: 3),
            'retryBackoffSeconds' => $this->retry_backoff_seconds ?: [60, 300, 900],
            'rateLimitPerMinute' => (int) ($this->rate_limit_per_minute ?: 60),
            'queueConnection' => $this->queue_connection ?: config('queue.default', 'database'),
            'queueName' => $this->queue_name ?: 'default',
            'consentRequired' => (bool) $this->consent_required,
            'allowTextFallback' => (bool) $this->allow_text_fallback,
            'templates' => $templates,
            'marketingTemplateName' => $templates['marketing_campaign']['name'] ?? '',
            'utilityTemplateName' => $templates['order_utility_update']['name'] ?? '',
            'loyaltyProgressTemplateName' => $templates['loyalty_progress_generic']['name'] ?? '',
            'rewardUnlockedTemplateName' => $templates['fifth_order_reward_unlocked']['name'] ?? '',
            'enabledEvents' => array_merge(static::defaultEnabledEvents(), is_array($this->enabled_events) ? $this->enabled_events : []),
            'reminderSchedule' => array_merge([
                'inactivity_days' => 21,
                'expiry_primary_days' => 30,
                'expiry_final_days' => 7,
                'cooldown_hours' => 72,
            ], is_array($this->reminder_schedule) ? $this->reminder_schedule : []),
            'costRates' => array_merge(static::defaultCostRates(), is_array($this->cost_rates) ? $this->cost_rates : []),
            'credentialsConfigured' => $this->hasCredentials(),
            'lastConnectionCheckAt' => $this->last_connection_check_at?->toISOString(),
            'lastConnectionStatus' => $this->last_connection_status,
            'lastConnectionError' => $this->last_connection_error,
            'webhookUrl' => rtrim((string) config('app.url', 'https://pure-desi.com'), '/') . '/api/webhooks/whatsapp',
        ]);
    }
}
