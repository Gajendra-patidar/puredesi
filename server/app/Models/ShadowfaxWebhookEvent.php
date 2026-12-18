<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ShadowfaxWebhookEvent extends Model
{
    protected $fillable = [
        'event_hash',
        'awb_number',
        'client_order_id',
        'event',
        'status',
        'event_timestamp',
        'payload',
        'processing_status',
        'error_message',
        'processed_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'event_timestamp' => 'datetime',
            'payload' => 'array',
            'processed_at' => 'datetime',
        ];
    }
}
