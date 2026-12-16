<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ShipmentTrackingHistory extends Model
{
    protected $fillable = [
        'shipment_id',
        'event_code',
        'status_label',
        'location',
        'remarks',
        'event_timestamp',
        'raw_payload',
        'source',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'event_timestamp' => 'datetime',
            'raw_payload' => 'array',
        ];
    }

    public function shipment(): BelongsTo
    {
        return $this->belongsTo(Shipment::class);
    }

    /**
     * @return array<string, mixed>
     */
    public function toPublicArray(): array
    {
        return [
            'id' => $this->id,
            'eventCode' => $this->event_code,
            'statusLabel' => $this->status_label,
            'location' => $this->location,
            'remarks' => $this->remarks,
            'eventTimestamp' => $this->event_timestamp?->toISOString(),
            'source' => $this->source,
        ];
    }
}
