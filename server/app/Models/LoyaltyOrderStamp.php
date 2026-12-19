<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LoyaltyOrderStamp extends Model
{
    use SerializesApiAttributes;

    protected $fillable = [
        'order_id',
        'user_id',
        'loyalty_cycle_id',
        'step_number',
        'status',
        'counted_at',
        'revoked_at',
        'revoke_reason',
    ];

    protected function casts(): array
    {
        return [
            'step_number' => 'integer',
            'counted_at' => 'datetime',
            'revoked_at' => 'datetime',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function cycle(): BelongsTo
    {
        return $this->belongsTo(LoyaltyCycle::class, 'loyalty_cycle_id');
    }
}
