<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Facades\Schema;

class Order extends Model
{
    use SerializesApiAttributes;

    protected $fillable = [
        'order_number',
        'items',
        'shipping_address',
        'subtotal',
        'shipping_fee',
        'total_amount',
        'payment_method',
        'payment_status',
        'payment_info',
        'order_status',
        'shiprocket_info',
        'shiprocket_awb_code',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'items' => 'array',
            'shipping_address' => 'array',
            'subtotal' => 'float',
            'shipping_fee' => 'float',
            'total_amount' => 'float',
            'payment_info' => 'array',
            'shiprocket_info' => 'array',
        ];
    }

    public function shipments(): HasMany
    {
        return $this->hasMany(Shipment::class)->orderByDesc('id');
    }

    public function shadowfaxShipment(): HasOne
    {
        return $this->hasOne(Shipment::class)
            ->where('courier', 'shadowfax')
            ->latestOfMany();
    }

    protected static function booted(): void
    {
        static::saving(function (Order $order): void {
            $awb = $order->shiprocket_info['awbCode'] ?? null;
            $order->shiprocket_awb_code = $awb !== '' ? $awb : null;
        });
    }

    public static function generateOrderNumber(): string
    {
        do {
            $millis = (string) (int) (microtime(true) * 1000);
            $candidate = 'PD-' . substr($millis, -6);
            if (! static::query()->where('order_number', $candidate)->exists()) {
                return $candidate;
            }
            usleep(1000);
        } while (true);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        $defaultShiprocket = [
            'synced' => false,
            'statusText' => 'Awaiting Dispatch',
            'mode' => 'live',
        ];

        $sfxShipment = null;
        if ($this->relationLoaded('shadowfaxShipment')) {
            $sfxShipment = $this->shadowfaxShipment;
        } elseif (Schema::hasTable('shipments')) {
            $query = $this->shadowfaxShipment();
            if (Schema::hasTable('shipment_tracking_histories')) {
                $query->with('trackingHistories');
            }
            $sfxShipment = $query->first();
        }

        return array_merge($this->apiBaseAttributes(), [
            'orderNumber' => $this->order_number,
            'items' => $this->items ?? [],
            'shippingAddress' => $this->shipping_address ?? [],
            'subtotal' => (float) $this->subtotal,
            'shippingFee' => (float) $this->shipping_fee,
            'totalAmount' => (float) $this->total_amount,
            'paymentMethod' => $this->payment_method,
            'paymentStatus' => $this->payment_status,
            'paymentInfo' => array_merge(['mode' => 'live'], $this->payment_info ?? []),
            'orderStatus' => $this->order_status,
            'shiprocketInfo' => array_merge($defaultShiprocket, $this->shiprocket_info ?? []),
            'shadowfaxShipment' => $sfxShipment?->toPublicSummary(),
        ]);
    }
}
