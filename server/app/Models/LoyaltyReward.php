<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class LoyaltyReward extends Model
{
    use SerializesApiAttributes;

    protected $fillable = [
        'user_id',
        'loyalty_cycle_id',
        'reward_code',
        'reward_amount',
        'min_order_amount',
        'status',
        'issued_at',
        'expires_at',
        'redeemed_at',
        'redeemed_order_id',
        'reminded_primary_at',
        'reminded_final_at',
        'metadata',
    ];

    protected function casts(): array
    {
        return [
            'reward_amount' => 'float',
            'min_order_amount' => 'float',
            'issued_at' => 'datetime',
            'expires_at' => 'datetime',
            'redeemed_at' => 'datetime',
            'reminded_primary_at' => 'datetime',
            'reminded_final_at' => 'datetime',
            'metadata' => 'array',
        ];
    }

    public static function generateRewardCode(float $amount = 159.0): string
    {
        $prefix = 'PD' . (int) round($amount) . '-';
        do {
            $code = $prefix . strtoupper(Str::random(6));
        } while (static::query()->where('reward_code', $code)->exists());

        return $code;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function cycle(): BelongsTo
    {
        return $this->belongsTo(LoyaltyCycle::class, 'loyalty_cycle_id');
    }

    public function redeemedOrder(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'redeemed_order_id');
    }

    public function isExpired(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isPast();
    }

    public function isRedeemable(): bool
    {
        return $this->status === 'active' && ! $this->isExpired();
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return array_merge($this->apiBaseAttributes(), [
            'userId' => (string) $this->user_id,
            'loyaltyCycleId' => (string) $this->loyalty_cycle_id,
            'rewardCode' => $this->reward_code,
            'rewardAmount' => (float) $this->reward_amount,
            'minOrderAmount' => (float) $this->min_order_amount,
            'status' => $this->status,
            'issuedAt' => $this->issued_at?->toISOString(),
            'expiresAt' => $this->expires_at?->toISOString(),
            'redeemedAt' => $this->redeemed_at?->toISOString(),
            'redeemedOrderId' => $this->redeemed_order_id ? (string) $this->redeemed_order_id : null,
        ]);
    }
}
