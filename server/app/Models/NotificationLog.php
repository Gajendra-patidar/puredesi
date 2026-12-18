<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;

class NotificationLog extends Model
{
    use SerializesApiAttributes;

    protected $fillable = [
        'event',
        'audience',
        'order_number',
        'title',
        'body',
        'link',
        'data',
        'target_count',
        'sent_count',
        'failed_count',
        'status',
        'error_message',
    ];

    protected function casts(): array
    {
        return [
            'data' => 'array',
            'target_count' => 'integer',
            'sent_count' => 'integer',
            'failed_count' => 'integer',
        ];
    }

    public function toArray(): array
    {
        return array_merge($this->apiBaseAttributes(), [
            'event' => $this->event,
            'audience' => $this->audience,
            'orderNumber' => $this->order_number,
            'title' => $this->title,
            'body' => $this->body,
            'link' => $this->link,
            'data' => $this->data ?? [],
            'targetCount' => (int) $this->target_count,
            'sentCount' => (int) $this->sent_count,
            'failedCount' => (int) $this->failed_count,
            'status' => $this->status,
            'errorMessage' => $this->error_message,
        ]);
    }
}
