<?php

namespace App\Models;

use App\Events\OrderDelivered;
use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Facades\Schema;

class Order extends Model
{
    use SerializesApiAttributes;

    protected $fillable = [
        'order_number',
        'user_id',
        'items',
        'shipping_address',
        'subtotal',
        'shipping_fee',
        'discount_amount',
        'total_amount',
        'coupon_code',
        'loyalty_reward_id',
        'loyalty_cycle_id',
        'loyalty_step',
        'loyalty_counted_at',
        'is_test_order',
        'is_admin_created',
        'payment_method',
        'payment_status',
        'payment_info',
        'order_status',
        'shiprocket_info',
        'shiprocket_awb_code',
        'whatsapp_consent',
        'whatsapp_consent_at',
        'whatsapp_consent_source',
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
            'discount_amount' => 'float',
            'total_amount' => 'float',
            'payment_info' => 'array',
            'shiprocket_info' => 'array',
            'whatsapp_consent' => 'boolean',
            'whatsapp_consent_at' => 'datetime',
            'loyalty_counted_at' => 'datetime',
            'is_test_order' => 'boolean',
            'is_admin_created' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function loyaltyCycle(): BelongsTo
    {
        return $this->belongsTo(LoyaltyCycle::class);
    }

    public function loyaltyReward(): BelongsTo
    {
        return $this->belongsTo(LoyaltyReward::class);
    }

    public function loyaltyStamp(): HasOne
    {
        return $this->hasOne(LoyaltyOrderStamp::class);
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

        static::saved(function (Order $order): void {
            if ($order->order_status === 'delivered' && ($order->wasRecentlyCreated || $order->wasChanged('order_status'))) {
                OrderDelivered::dispatch($order->id);
            }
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
            'userId' => $this->user_id ? (string) $this->user_id : null,
            'items' => $this->items ?? [],
            'shippingAddress' => $this->shipping_address ?? [],
            'subtotal' => (float) $this->subtotal,
            'shippingFee' => (float) $this->shipping_fee,
            'discountAmount' => (float) ($this->discount_amount ?? 0),
            'totalAmount' => (float) $this->total_amount,
            'couponCode' => $this->coupon_code,
            'loyaltyStep' => $this->loyalty_step ? (int) $this->loyalty_step : null,
            'loyaltyCycleId' => $this->loyalty_cycle_id ? (string) $this->loyalty_cycle_id : null,
            'loyaltyCountedAt' => $this->loyalty_counted_at?->toISOString(),
            'whatsappConsent' => (bool) ($this->whatsapp_consent ?? false),
            'whatsappConsentAt' => $this->whatsapp_consent_at?->toISOString(),
            'paymentMethod' => $this->payment_method,
            'paymentStatus' => $this->payment_status,
            'paymentInfo' => array_merge(['mode' => 'live'], $this->payment_info ?? []),
            'orderStatus' => $this->order_status,
            'shiprocketInfo' => array_merge($defaultShiprocket, $this->shiprocket_info ?? []),
            'shadowfaxShipment' => $sfxShipment?->toPublicSummary(),
        ]);
    }
}
