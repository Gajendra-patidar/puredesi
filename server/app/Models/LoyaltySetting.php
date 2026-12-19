<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;

class LoyaltySetting extends Model
{
    use SerializesApiAttributes;

    protected $fillable = [
        'key',
        'is_enabled',
        'cycle_size',
        'reward_amount',
        'min_order_amount',
        'min_qualifying_order_amount',
        'coupon_validity_days',
        'auto_reset_cycle_on_redemption',
        'count_admin_orders',
        'count_test_orders',
        'whatsapp_enabled',
        'first_order_msg_enabled',
        'progress_msg_enabled',
        'reward_unlocked_msg_enabled',
        'reminder_msg_enabled',
        'require_whatsapp_consent',
        'inactivity_reminder_days',
        'expiry_reminder_days_primary',
        'expiry_reminder_days_final',
        'reminder_cooldown_hours',
        'max_retries',
        'retry_backoff_seconds',
        'qr_base_url',
        'updated_by_user_id',
    ];

    protected function casts(): array
    {
        return [
            'is_enabled' => 'boolean',
            'cycle_size' => 'integer',
            'reward_amount' => 'float',
            'min_order_amount' => 'float',
            'min_qualifying_order_amount' => 'float',
            'coupon_validity_days' => 'integer',
            'auto_reset_cycle_on_redemption' => 'boolean',
            'count_admin_orders' => 'boolean',
            'count_test_orders' => 'boolean',
            'whatsapp_enabled' => 'boolean',
            'first_order_msg_enabled' => 'boolean',
            'progress_msg_enabled' => 'boolean',
            'reward_unlocked_msg_enabled' => 'boolean',
            'reminder_msg_enabled' => 'boolean',
            'require_whatsapp_consent' => 'boolean',
            'inactivity_reminder_days' => 'integer',
            'expiry_reminder_days_primary' => 'integer',
            'expiry_reminder_days_final' => 'integer',
            'reminder_cooldown_hours' => 'integer',
            'max_retries' => 'integer',
            'retry_backoff_seconds' => 'array',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function defaultPayload(): array
    {
        return [
            'key' => 'main',
            'is_enabled' => true,
            'cycle_size' => 5,
            'reward_amount' => 159.0,
            'min_order_amount' => 0.0,
            'min_qualifying_order_amount' => 0.0,
            'coupon_validity_days' => 90,
            'auto_reset_cycle_on_redemption' => true,
            'count_admin_orders' => false,
            'count_test_orders' => false,
            'whatsapp_enabled' => false,
            'first_order_msg_enabled' => true,
            'progress_msg_enabled' => true,
            'reward_unlocked_msg_enabled' => true,
            'reminder_msg_enabled' => true,
            'require_whatsapp_consent' => true,
            'inactivity_reminder_days' => 21,
            'expiry_reminder_days_primary' => 30,
            'expiry_reminder_days_final' => 7,
            'reminder_cooldown_hours' => 72,
            'max_retries' => 3,
            'retry_backoff_seconds' => [60, 300, 900],
            'qr_base_url' => rtrim((string) config('puredesi.client_url', config('app.url', 'https://pure-desi.com')), '/'),
        ];
    }

    public static function getOrCreateDefault(): self
    {
        return static::firstOrCreate(['key' => 'main'], static::defaultPayload());
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return array_merge($this->apiBaseAttributes(), [
            'key' => $this->key,
            'isEnabled' => (bool) $this->is_enabled,
            'cycleSize' => (int) ($this->cycle_size ?: 5),
            'rewardAmount' => (float) $this->reward_amount,
            'minOrderAmount' => (float) $this->min_order_amount,
            'minQualifyingOrderAmount' => (float) $this->min_qualifying_order_amount,
            'couponValidityDays' => (int) $this->coupon_validity_days,
            'autoResetCycleOnRedemption' => (bool) $this->auto_reset_cycle_on_redemption,
            'countAdminOrders' => (bool) $this->count_admin_orders,
            'countTestOrders' => (bool) $this->count_test_orders,
            'whatsappEnabled' => (bool) $this->whatsapp_enabled,
            'firstOrderMsgEnabled' => (bool) $this->first_order_msg_enabled,
            'progressMsgEnabled' => (bool) $this->progress_msg_enabled,
            'rewardUnlockedMsgEnabled' => (bool) $this->reward_unlocked_msg_enabled,
            'reminderMsgEnabled' => (bool) $this->reminder_msg_enabled,
            'requireWhatsappConsent' => (bool) $this->require_whatsapp_consent,
            'inactivityReminderDays' => (int) $this->inactivity_reminder_days,
            'expiryReminderDaysPrimary' => (int) $this->expiry_reminder_days_primary,
            'expiryReminderDaysFinal' => (int) $this->expiry_reminder_days_final,
            'reminderCooldownHours' => (int) $this->reminder_cooldown_hours,
            'maxRetries' => (int) $this->max_retries,
            'retryBackoffSeconds' => $this->retry_backoff_seconds ?: [60, 300, 900],
            'qrBaseUrl' => $this->qr_base_url ?: rtrim((string) config('app.url', 'https://pure-desi.com'), '/'),
        ]);
    }
}
