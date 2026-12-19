<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WhatsAppConsent extends Model
{
    use SerializesApiAttributes;

    protected $table = 'whatsapp_consents';

    protected $fillable = [
        'user_id',
        'phone_number',
        'consent_given',
        'marketing_consent',
        'transactional_consent',
        'consent_source',
        'consented_at',
        'withdrawn_at',
        'withdrawal_source',
        'withdrawal_reason',
        'last_order_id',
        'ip_address',
        'user_agent',
    ];

    protected function casts(): array
    {
        return [
            'consent_given' => 'boolean',
            'marketing_consent' => 'boolean',
            'transactional_consent' => 'boolean',
            'consented_at' => 'datetime',
            'withdrawn_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function isOptedOut(): bool
    {
        return $this->withdrawn_at !== null && ! $this->marketing_consent && ! $this->consent_given;
    }

    public function canReceiveMarketing(): bool
    {
        return (bool) ($this->consent_given && $this->marketing_consent && $this->withdrawn_at === null);
    }

    public function canReceiveTransactional(): bool
    {
        return (bool) ($this->consent_given && $this->transactional_consent && $this->withdrawn_at === null);
    }
}
