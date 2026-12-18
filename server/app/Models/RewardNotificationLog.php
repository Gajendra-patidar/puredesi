<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RewardNotificationLog extends Model
{
    use SerializesApiAttributes;

    protected $table = 'reward_notification_logs';

    protected $fillable = [
        'reward_id',
        'channel',
        'notification_type',
        'recipient',
        'provider',
        'template_name',
        'provider_message_id',
        'status',
        'attempts',
        'error_message',
        'request_payload',
        'response_payload',
        'scheduled_for',
        'sent_at',
        'delivered_at',
        'read_at',
        'failed_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'attempts' => 'integer',
            'request_payload' => 'array',
            'response_payload' => 'array',
            'scheduled_for' => 'datetime',
            'sent_at' => 'datetime',
            'delivered_at' => 'datetime',
            'read_at' => 'datetime',
            'failed_at' => 'datetime',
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
        return array_merge($this->apiBaseAttributes(), [
            'id' => (int) $this->id,
            'rewardId' => (int) $this->reward_id,
            'channel' => $this->channel,
            'notificationType' => $this->notification_type,
            'recipient' => $this->recipient,
            'provider' => $this->provider,
            'templateName' => $this->template_name,
            'providerMessageId' => $this->provider_message_id,
            'status' => $this->status,
            'attempts' => (int) $this->attempts,
            'errorMessage' => $this->error_message,
            'scheduledFor' => $this->scheduled_for?->toISOString(),
            'sentAt' => $this->sent_at?->toISOString(),
            'deliveredAt' => $this->delivered_at?->toISOString(),
            'readAt' => $this->read_at?->toISOString(),
            'failedAt' => $this->failed_at?->toISOString(),
        ]);
    }
}
