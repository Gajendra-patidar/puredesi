<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;

class FcmToken extends Model
{
    use SerializesApiAttributes;

    protected $fillable = [
        'token',
        'token_hash',
        'role',
        'order_number',
        'email',
        'device_label',
        'last_seen_at',
    ];

    protected function casts(): array
    {
        return [
            'last_seen_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (FcmToken $record): void {
            $record->token_hash = hash('sha256', (string) $record->token);
        });
    }

    public function toArray(): array
    {
        return array_merge($this->apiBaseAttributes(), [
            'role' => $this->role ?? 'customer',
            'orderNumber' => $this->order_number,
            'email' => $this->email,
            'deviceLabel' => $this->device_label,
            'lastSeenAt' => $this->last_seen_at?->toISOString(),
        ]);
    }
}
