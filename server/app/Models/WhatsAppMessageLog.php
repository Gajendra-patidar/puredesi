<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WhatsAppMessageLog extends Model
{
    use SerializesApiAttributes;

    protected $table = 'whatsapp_message_logs';

    public const STATUS_PENDING = 'Pending';
    public const STATUS_QUEUED = 'Queued';
    public const STATUS_SENT = 'Sent';
    public const STATUS_DELIVERED = 'Delivered';
    public const STATUS_READ = 'Read';
    public const STATUS_FAILED = 'Failed';
    public const STATUS_CANCELLED = 'Cancelled';

    protected $fillable = [
        'customer_id',
        'order_id',
        'loyalty_cycle_id',
        'reward_id',
        'phone_number',
        'message_type',
        'template_category',
        'template_name',
        'template_language',
        'message_payload',
        'rendered_preview',
        'idempotency_key',
        'meta_message_id',
        'status',
        'error_code',
        'error_message',
        'estimated_cost',
        'cost_currency',
        'is_test',
        'queued_at',
        'sent_at',
        'delivered_at',
        'read_at',
        'failed_at',
        'cancelled_at',
        'retry_count',
        'webhook_payload',
    ];

    protected function casts(): array
    {
        return [
            'message_payload' => 'array',
            'webhook_payload' => 'array',
            'estimated_cost' => 'float',
            'is_test' => 'boolean',
            'retry_count' => 'integer',
            'queued_at' => 'datetime',
            'sent_at' => 'datetime',
            'delivered_at' => 'datetime',
            'read_at' => 'datetime',
            'failed_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'customer_id');
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function loyaltyCycle(): BelongsTo
    {
        return $this->belongsTo(LoyaltyCycle::class);
    }

    public function reward(): BelongsTo
    {
        return $this->belongsTo(LoyaltyReward::class);
    }

    public static function statusRank(string $status): int
    {
        return match ($status) {
            self::STATUS_PENDING => 1,
            self::STATUS_QUEUED => 2,
            self::STATUS_SENT => 3,
            self::STATUS_DELIVERED => 4,
            self::STATUS_READ => 5,
            self::STATUS_FAILED => 3,
            self::STATUS_CANCELLED => 5,
            default => 0,
        };
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return array_merge($this->apiBaseAttributes(), [
            'customerId' => $this->customer_id ? (string) $this->customer_id : null,
            'customerName' => $this->relationLoaded('customer') ? ($this->customer?->name ?? null) : null,
            'customerEmail' => $this->relationLoaded('customer') ? ($this->customer?->email ?? null) : null,
            'orderId' => $this->order_id ? (string) $this->order_id : null,
            'orderNumber' => $this->relationLoaded('order') ? ($this->order?->order_number ?? null) : null,
            'loyaltyCycleId' => $this->loyalty_cycle_id ? (string) $this->loyalty_cycle_id : null,
            'rewardId' => $this->reward_id ? (string) $this->reward_id : null,
            'phoneNumber' => $this->phone_number,
            'messageType' => $this->message_type,
            'templateCategory' => $this->template_category,
            'templateName' => $this->template_name,
            'templateLanguage' => $this->template_language,
            'messagePayload' => $this->message_payload,
            'renderedPreview' => $this->rendered_preview,
            'waMeUrl' => ($this->phone_number && $this->rendered_preview)
                ? ('https://wa.me/' . preg_replace('/\D+/', '', (string) $this->phone_number) . '?text=' . rawurlencode((string) $this->rendered_preview))
                : null,
            'metaMessageId' => $this->meta_message_id,
            'status' => $this->status,
            'errorCode' => $this->error_code,
            'errorMessage' => $this->error_message,
            'estimatedCost' => (float) $this->estimated_cost,
            'costCurrency' => $this->cost_currency ?: 'INR',
            'isTest' => (bool) $this->is_test,
            'queuedAt' => $this->queued_at?->toISOString(),
            'sentAt' => $this->sent_at?->toISOString(),
            'deliveredAt' => $this->delivered_at?->toISOString(),
            'readAt' => $this->read_at?->toISOString(),
            'failedAt' => $this->failed_at?->toISOString(),
            'cancelledAt' => $this->cancelled_at?->toISOString(),
            'retryCount' => (int) $this->retry_count,
        ]);
    }
}
