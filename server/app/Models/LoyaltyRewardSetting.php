<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Crypt;

class LoyaltyRewardSetting extends Model
{
    use SerializesApiAttributes;

    protected $table = 'loyalty_reward_settings';

    protected $fillable = [
        'key',
        'is_enabled',
        'reward_amount',
        'min_order_amount',
        'validity_days',
        'code_prefix',
        'first_order_only',
        'min_qualifying_order_amount',
        'require_paid_order',
        'generate_after_delivery',
        'eligible_product_codes',
        'eligible_categories',
        'allow_coupon_combination',
        'enforce_customer_ownership',
        'release_on_cancel_or_refund',
        'reservation_ttl_minutes',
        'whatsapp_enabled',
        'whatsapp_provider',
        'whatsapp_api_url',
        'whatsapp_phone_number_id',
        'whatsapp_sender_number',
        'whatsapp_access_token_encrypted',
        'whatsapp_app_secret_encrypted',
        'whatsapp_verify_token',
        'whatsapp_template_name',
        'whatsapp_template_language',
        'whatsapp_send_on_activation',
        'whatsapp_reminder_days_before',
        'whatsapp_max_attempts',
        'qr_landing_config',
        'card_design_config',
    ];

    protected $hidden = [
        'whatsapp_access_token_encrypted',
        'whatsapp_app_secret_encrypted',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_enabled' => 'boolean',
            'reward_amount' => 'float',
            'min_order_amount' => 'float',
            'validity_days' => 'integer',
            'first_order_only' => 'boolean',
            'min_qualifying_order_amount' => 'float',
            'require_paid_order' => 'boolean',
            'generate_after_delivery' => 'boolean',
            'eligible_product_codes' => 'array',
            'eligible_categories' => 'array',
            'allow_coupon_combination' => 'boolean',
            'enforce_customer_ownership' => 'boolean',
            'release_on_cancel_or_refund' => 'boolean',
            'reservation_ttl_minutes' => 'integer',
            'whatsapp_enabled' => 'boolean',
            'whatsapp_send_on_activation' => 'boolean',
            'whatsapp_reminder_days_before' => 'array',
            'whatsapp_max_attempts' => 'integer',
            'qr_landing_config' => 'array',
            'card_design_config' => 'array',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function defaultPayload(): array
    {
        return [
            'key' => 'default',
            'is_enabled' => true,
            'reward_amount' => 100.00,
            'min_order_amount' => 999.00,
            'validity_days' => 90,
            'code_prefix' => 'PD',
            'first_order_only' => true,
            'min_qualifying_order_amount' => 0.00,
            'require_paid_order' => true,
            'generate_after_delivery' => true,
            'eligible_product_codes' => [],
            'eligible_categories' => [],
            'allow_coupon_combination' => false,
            'enforce_customer_ownership' => true,
            'release_on_cancel_or_refund' => true,
            'reservation_ttl_minutes' => 30,
            'whatsapp_enabled' => (bool) config('puredesi.whatsapp.enabled', false),
            'whatsapp_provider' => (string) config('puredesi.whatsapp.provider', 'meta_cloud'),
            'whatsapp_api_url' => (string) config('puredesi.whatsapp.api_url', 'https://graph.facebook.com/v21.0'),
            'whatsapp_phone_number_id' => (string) config('puredesi.whatsapp.phone_number_id', ''),
            'whatsapp_sender_number' => (string) config('puredesi.whatsapp.sender_number', ''),
            'whatsapp_verify_token' => (string) config('puredesi.whatsapp.verify_token', ''),
            'whatsapp_template_name' => (string) config('puredesi.whatsapp.template_name', 'pure_desi_loyalty_reward'),
            'whatsapp_template_language' => (string) config('puredesi.whatsapp.template_language', 'en'),
            'whatsapp_send_on_activation' => true,
            'whatsapp_reminder_days_before' => [30, 7],
            'whatsapp_max_attempts' => 3,
            'qr_landing_config' => [
                'headline' => 'Thank you for choosing Pure Desi. Enjoy ₹100 OFF on your next purchase.',
                'subheadline' => 'Crafted at dawn using Vedic Bilona churning — here is a golden thank-you gift for your kitchen.',
                'ctaText' => 'Shop Again',
                'instructions' => [
                    'Add Pure Desi A2 Gir Cow Ghee or Haldi Ghee worth ₹999 or more to your basket.',
                    'Enter your unique reward code at checkout and click Apply Coupon.',
                    'Enjoy instant ₹100 savings on your repeat order before expiry.',
                ],
            ],
            'card_design_config' => [
                'templateName' => 'vedic_gold_ivory',
                'brandHeadline' => 'PURE DESI',
                'frontSubtitle' => 'A Little Gift for Your Next Order',
                'frontNote' => 'Thank you for choosing Pure Desi',
                'websiteLabel' => 'pure-desi.com',
                'backgroundColor' => '#fbf7ee',
                'primaryColor' => '#143d29',
                'accentColor' => '#c88a1e',
                'cardWidthMm' => 90,
                'cardHeightMm' => 54,
                'bleedMm' => 3,
                'showCropMarks' => true,
            ],
        ];
    }

    public static function getOrCreateDefault(): self
    {
        return static::firstOrCreate(
            ['key' => 'default'],
            static::defaultPayload()
        );
    }

    public function setWhatsappAccessToken(?string $plain): void
    {
        $clean = trim((string) $plain);
        $this->whatsapp_access_token_encrypted = $clean !== '' ? Crypt::encryptString($clean) : null;
    }

    public function getWhatsappAccessToken(): string
    {
        if (! empty($this->whatsapp_access_token_encrypted)) {
            try {
                return Crypt::decryptString($this->whatsapp_access_token_encrypted);
            } catch (\Throwable) {
                return '';
            }
        }

        return (string) config('puredesi.whatsapp.access_token', '');
    }

    public function setWhatsappAppSecret(?string $plain): void
    {
        $clean = trim((string) $plain);
        $this->whatsapp_app_secret_encrypted = $clean !== '' ? Crypt::encryptString($clean) : null;
    }

    public function getWhatsappAppSecret(): string
    {
        if (! empty($this->whatsapp_app_secret_encrypted)) {
            try {
                return Crypt::decryptString($this->whatsapp_app_secret_encrypted);
            } catch (\Throwable) {
                return '';
            }
        }

        return (string) config('puredesi.whatsapp.app_secret', '');
    }

    /**
     * Public-safe configuration for storefront landing sections.
     *
     * @return array<string, mixed>
     */
    public function toPublicConfig(): array
    {
        $defaults = static::defaultPayload();

        return [
            'isEnabled' => (bool) $this->is_enabled,
            'rewardAmount' => (float) $this->reward_amount,
            'minOrderAmount' => (float) $this->min_order_amount,
            'validityDays' => (int) $this->validity_days,
            'allowCouponCombination' => (bool) $this->allow_coupon_combination,
            'qrLandingConfig' => array_merge($defaults['qr_landing_config'], $this->qr_landing_config ?? []),
        ];
    }

    /**
     * Full settings representation for admin panel (secrets masked).
     *
     * @return array<string, mixed>
     */
    public function toAdminArray(): array
    {
        $defaults = static::defaultPayload();
        $hasToken = $this->getWhatsappAccessToken() !== '';
        $hasAppSecret = $this->getWhatsappAppSecret() !== '';

        return array_merge($this->apiBaseAttributes(), [
            'isEnabled' => (bool) $this->is_enabled,
            'rewardAmount' => (float) $this->reward_amount,
            'minOrderAmount' => (float) $this->min_order_amount,
            'validityDays' => (int) $this->validity_days,
            'codePrefix' => (string) $this->code_prefix,
            'firstOrderOnly' => (bool) $this->first_order_only,
            'minQualifyingOrderAmount' => (float) $this->min_qualifying_order_amount,
            'requirePaidOrder' => (bool) $this->require_paid_order,
            'generateAfterDelivery' => (bool) $this->generate_after_delivery,
            'eligibleProductCodes' => $this->eligible_product_codes ?? [],
            'eligibleCategories' => $this->eligible_categories ?? [],
            'allowCouponCombination' => (bool) $this->allow_coupon_combination,
            'enforceCustomerOwnership' => (bool) $this->enforce_customer_ownership,
            'releaseOnCancelOrRefund' => (bool) $this->release_on_cancel_or_refund,
            'reservationTtlMinutes' => (int) $this->reservation_ttl_minutes,
            'whatsappEnabled' => (bool) $this->whatsapp_enabled,
            'whatsappProvider' => (string) $this->whatsapp_provider,
            'whatsappApiUrl' => (string) ($this->whatsapp_api_url ?: 'https://graph.facebook.com/v21.0'),
            'whatsappPhoneNumberId' => (string) ($this->whatsapp_phone_number_id ?: config('puredesi.whatsapp.phone_number_id', '')),
            'whatsappSenderNumber' => (string) ($this->whatsapp_sender_number ?: config('puredesi.whatsapp.sender_number', '')),
            'whatsappAccessTokenConfigured' => $hasToken,
            'whatsappAppSecretConfigured' => $hasAppSecret,
            'whatsappVerifyToken' => (string) ($this->whatsapp_verify_token ?: config('puredesi.whatsapp.verify_token', '')),
            'whatsappTemplateName' => (string) $this->whatsapp_template_name,
            'whatsappTemplateLanguage' => (string) $this->whatsapp_template_language,
            'whatsappSendOnActivation' => (bool) $this->whatsapp_send_on_activation,
            'whatsappReminderDaysBefore' => $this->whatsapp_reminder_days_before ?? [30, 7],
            'whatsappMaxAttempts' => (int) $this->whatsapp_max_attempts,
            'qrLandingConfig' => array_merge($defaults['qr_landing_config'], $this->qr_landing_config ?? []),
            'cardDesignConfig' => array_merge($defaults['card_design_config'], $this->card_design_config ?? []),
        ]);
    }
}
