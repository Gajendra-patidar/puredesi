<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CustomerRewardCode extends Model
{
    use SerializesApiAttributes;

    public const STATUS_ACTIVE = 'active';
    public const STATUS_RESERVED = 'reserved';
    public const STATUS_REDEEMED = 'redeemed';
    public const STATUS_EXPIRED = 'expired';
    public const STATUS_DISABLED = 'disabled';
    public const STATUS_CANCELLED = 'cancelled';

    protected $table = 'customer_reward_codes';

    protected $fillable = [
        'reward_uid',
        'coupon_code',
        'qr_token',
        'user_id',
        'original_order_id',
        'original_order_number',
        'customer_name',
        'customer_email',
        'customer_phone',
        'customer_identity_key',
        'discount_amount',
        'min_order_amount',
        'status',
        'issued_at',
        'expires_at',
        'reserved_at',
        'reserved_for_order_id',
        'redeemed_at',
        'redeemed_order_id',
        'redeemed_order_number',
        'redeemed_discount_amount',
        'qr_image_path',
        'whatsapp_status',
        'whatsapp_attempts',
        'last_whatsapp_sent_at',
        'notes',
        'metadata',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'discount_amount' => 'float',
            'min_order_amount' => 'float',
            'redeemed_discount_amount' => 'float',
            'issued_at' => 'datetime',
            'expires_at' => 'datetime',
            'reserved_at' => 'datetime',
            'redeemed_at' => 'datetime',
            'last_whatsapp_sent_at' => 'datetime',
            'whatsapp_attempts' => 'integer',
            'metadata' => 'array',
        ];
    }

    public function originalOrder(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'original_order_id');
    }

    public function redeemedOrder(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'redeemed_order_id');
    }

    public function redemptionLogs(): HasMany
    {
        return $this->hasMany(RewardRedemptionLog::class, 'reward_id')->orderByDesc('id');
    }

    public function notificationLogs(): HasMany
    {
        return $this->hasMany(RewardNotificationLog::class, 'reward_id')->orderByDesc('id');
    }

    public static function normalizeEmail(?string $email): string
    {
        return strtolower(trim((string) $email));
    }

    public static function normalizePhone(?string $phone): string
    {
        $digits = preg_replace('/\D+/', '', (string) $phone) ?: '';
        if (strlen($digits) > 10) {
            $digits = substr($digits, -10);
        }

        return strlen($digits) === 10 ? $digits : '';
    }

    public static function buildIdentityKey(?string $email, ?string $phone): string
    {
        $cleanPhone = self::normalizePhone($phone);
        if ($cleanPhone !== '') {
            return hash('sha256', 'phone:' . $cleanPhone);
        }

        $cleanEmail = self::normalizeEmail($email);

        return hash('sha256', 'email:' . ($cleanEmail !== '' ? $cleanEmail : 'guest'));
    }

    public function isEffectivelyExpired(): bool
    {
        if ($this->status === self::STATUS_EXPIRED) {
            return true;
        }

        return in_array($this->status, [self::STATUS_ACTIVE, self::STATUS_RESERVED], true)
            && $this->expires_at !== null
            && $this->expires_at->isPast();
    }

    public function effectiveStatus(): string
    {
        if ($this->isEffectivelyExpired() && in_array($this->status, [self::STATUS_ACTIVE, self::STATUS_RESERVED], true)) {
            return self::STATUS_EXPIRED;
        }

        return (string) $this->status;
    }

    public function getRewardLandingUrl(): string
    {
        $base = rtrim((string) config('app.url', 'https://pure-desi.com'), '/');

        return "{$base}/reward/{$this->coupon_code}";
    }

    public function getQrImageUrl(): string
    {
        return "/api/rewards/{$this->coupon_code}/qr";
    }

    /**
     * Public-safe landing representation: NEVER exposes internal numeric IDs or customer PII.
     *
     * @return array<string, mixed>
     */
    public function toPublicLandingArray(): array
    {
        $status = $this->effectiveStatus();

        return [
            'rewardUid' => $this->reward_uid,
            'couponCode' => $this->coupon_code,
            'discountAmount' => (float) $this->discount_amount,
            'minOrderAmount' => (float) $this->min_order_amount,
            'status' => $status,
            'isRedeemable' => $status === self::STATUS_ACTIVE,
            'issuedAt' => $this->issued_at?->toISOString(),
            'expiresAt' => $this->expires_at?->toISOString(),
            'daysRemaining' => $this->expires_at ? max(0, (int) now()->diffInDays($this->expires_at, false)) : 0,
            'landingUrl' => $this->getRewardLandingUrl(),
            'qrImageUrl' => $this->getQrImageUrl(),
        ];
    }

    /**
     * Authenticated/verified customer representation (does not expose internal DB id).
     *
     * @return array<string, mixed>
     */
    public function toCustomerArray(): array
    {
        return array_merge($this->toPublicLandingArray(), [
            'originalOrderNumber' => $this->original_order_number,
            'redeemedOrderNumber' => $this->redeemed_order_number,
            'redeemedAt' => $this->redeemed_at?->toISOString(),
            'redeemedDiscountAmount' => $this->redeemed_discount_amount !== null ? (float) $this->redeemed_discount_amount : null,
        ]);
    }

    /**
     * Full admin representation.
     *
     * @return array<string, mixed>
     */
    public function toAdminArray(): array
    {
        $status = $this->effectiveStatus();

        return array_merge($this->apiBaseAttributes(), [
            'id' => (int) $this->id,
            'rewardUid' => $this->reward_uid,
            'couponCode' => $this->coupon_code,
            'qrToken' => $this->qr_token,
            'customerName' => $this->customer_name,
            'customerEmail' => $this->customer_email,
            'customerPhone' => $this->customer_phone,
            'originalOrderId' => (int) $this->original_order_id,
            'originalOrderNumber' => $this->original_order_number,
            'discountAmount' => (float) $this->discount_amount,
            'minOrderAmount' => (float) $this->min_order_amount,
            'status' => $status,
            'rawStatus' => $this->status,
            'issuedAt' => $this->issued_at?->toISOString(),
            'expiresAt' => $this->expires_at?->toISOString(),
            'reservedAt' => $this->reserved_at?->toISOString(),
            'reservedForOrderId' => $this->reserved_for_order_id ? (int) $this->reserved_for_order_id : null,
            'redeemedAt' => $this->redeemed_at?->toISOString(),
            'redeemedOrderId' => $this->redeemed_order_id ? (int) $this->redeemed_order_id : null,
            'redeemedOrderNumber' => $this->redeemed_order_number,
            'redeemedDiscountAmount' => $this->redeemed_discount_amount !== null ? (float) $this->redeemed_discount_amount : null,
            'qrImagePath' => $this->qr_image_path,
            'qrImageUrl' => $this->getQrImageUrl(),
            'landingUrl' => $this->getRewardLandingUrl(),
            'whatsappStatus' => $this->whatsapp_status,
            'whatsappAttempts' => (int) $this->whatsapp_attempts,
            'lastWhatsappSentAt' => $this->last_whatsapp_sent_at?->toISOString(),
            'notes' => $this->notes,
        ]);
    }
}
