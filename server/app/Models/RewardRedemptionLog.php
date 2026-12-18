<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RewardRedemptionLog extends Model
{
    public $timestamps = false;

    protected $table = 'reward_redemption_logs';

    protected $fillable = [
        'reward_id',
        'order_id',
        'order_number',
        'action',
        'actor_type',
        'actor_identifier',
        'cart_subtotal',
        'discount_applied',
        'ip_address',
        'user_agent',
        'details',
        'created_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'cart_subtotal' => 'float',
            'discount_applied' => 'float',
            'details' => 'array',
            'created_at' => 'datetime',
        ];
    }

    public function reward(): BelongsTo
    {
        return $this->belongsTo(CustomerRewardCode::class, 'reward_id');
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'id' => (int) $this->id,
            'rewardId' => (int) $this->reward_id,
            'orderId' => $this->order_id ? (int) $this->order_id : null,
            'orderNumber' => $this->order_number,
            'action' => $this->action,
            'actorType' => $this->actor_type,
            'actorIdentifier' => $this->actor_identifier,
            'cartSubtotal' => $this->cart_subtotal !== null ? (float) $this->cart_subtotal : null,
            'discountApplied' => $this->discount_applied !== null ? (float) $this->discount_applied : null,
            'details' => $this->details ?? [],
            'createdAt' => $this->created_at?->toISOString(),
        ];
    }
}
