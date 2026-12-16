<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Shipment extends Model
{
    protected $fillable = [
        'order_id',
        'courier',
        'client_order_id',
        'awb_number',
        'shipment_status',
        'payment_mode',
        'cod_amount',
        'shipping_charge',
        'pickup_address',
        'delivery_address',
        'request_payload',
        'response_payload',
        'tracking_payload',
        'label_url',
        'label_expires_at',
        'pod_payload',
        'cancellation_reason',
        'booked_at',
        'delivered_at',
        'cancelled_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'cod_amount' => 'float',
            'shipping_charge' => 'float',
            'pickup_address' => 'array',
            'delivery_address' => 'array',
            'request_payload' => 'array',
            'response_payload' => 'array',
            'tracking_payload' => 'array',
            'pod_payload' => 'array',
            'label_expires_at' => 'datetime',
            'booked_at' => 'datetime',
            'delivered_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function trackingHistories(): HasMany
    {
        return $this->hasMany(ShipmentTrackingHistory::class)->orderBy('event_timestamp')->orderBy('id');
    }

    public function isCancellable(): bool
    {
        return ! in_array($this->shipment_status, ['delivered', 'rto_d', 'rts_d', 'cancelled', 'cancelled_by_customer'], true);
    }

    public function isTerminal(): bool
    {
        return in_array($this->shipment_status, ['delivered', 'rto_d', 'rts_d', 'cancelled', 'cancelled_by_customer'], true);
    }

    /**
     * Public-safe summary without internal request/response payloads.
     *
     * @return array<string, mixed>
     */
    public function toPublicSummary(): array
    {
        $latestHistory = $this->relationLoaded('trackingHistories')
            ? $this->trackingHistories->last()
            : $this->trackingHistories()->latest('event_timestamp')->latest('id')->first();

        return [
            'id' => $this->id,
            'courier' => $this->courier,
            'courierName' => ucfirst($this->courier),
            'clientOrderId' => $this->client_order_id,
            'awbNumber' => $this->awb_number,
            'shipmentStatus' => $this->shipment_status,
            'paymentMode' => $this->payment_mode,
            'codAmount' => (float) $this->cod_amount,
            'shippingCharge' => $this->shipping_charge !== null ? (float) $this->shipping_charge : null,
            'bookedAt' => $this->booked_at?->toISOString(),
            'deliveredAt' => $this->delivered_at?->toISOString(),
            'cancelledAt' => $this->cancelled_at?->toISOString(),
            'cancellationReason' => $this->cancellation_reason,
            'promisedDeliveryDate' => $this->response_payload['data']['promised_delivery_date']
                ?? $this->tracking_payload['order_details']['promised_delivery_date']
                ?? null,
            'lastTrackingUpdate' => $latestHistory ? [
                'eventCode' => $latestHistory->event_code,
                'statusLabel' => $latestHistory->status_label,
                'location' => $latestHistory->location,
                'remarks' => $latestHistory->remarks,
                'eventTimestamp' => $latestHistory->event_timestamp?->toISOString(),
            ] : null,
        ];
    }
}
