<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Str;

class LoyaltyCycle extends Model
{
    use SerializesApiAttributes;

    protected $fillable = [
        'user_id',
        'cycle_number',
        'cycle_size',
        'completed_orders_count',
        'status',
        'started_at',
        'last_order_at',
        'completed_at',
        'last_inactivity_reminded_at',
        'qr_token',
    ];

    protected function casts(): array
    {
        return [
            'cycle_number' => 'integer',
            'cycle_size' => 'integer',
            'completed_orders_count' => 'integer',
            'started_at' => 'datetime',
            'last_order_at' => 'datetime',
            'completed_at' => 'datetime',
            'last_inactivity_reminded_at' => 'datetime',
        ];
    }

    public static function generateQrToken(): string
    {
        do {
            $token = 'pdqr_' . Str::lower(Str::random(24));
        } while (static::query()->where('qr_token', $token)->exists());

        return $token;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function stamps(): HasMany
    {
        return $this->hasMany(LoyaltyOrderStamp::class)->orderBy('step_number');
    }

    public function reward(): HasOne
    {
        return $this->hasOne(LoyaltyReward::class);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        $remaining = max(0, (int) $this->cycle_size - (int) $this->completed_orders_count);

        return array_merge($this->apiBaseAttributes(), [
            'userId' => (string) $this->user_id,
            'cycleNumber' => (int) $this->cycle_number,
            'cycleSize' => (int) $this->cycle_size,
            'completedOrdersCount' => (int) $this->completed_orders_count,
            'remainingOrders' => $remaining,
            'status' => $this->status,
            'startedAt' => $this->started_at?->toISOString(),
            'lastOrderAt' => $this->last_order_at?->toISOString(),
            'completedAt' => $this->completed_at?->toISOString(),
            'qrToken' => $this->qr_token,
        ]);
    }
}
