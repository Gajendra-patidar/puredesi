<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

#[Fillable([
    'name',
    'email',
    'phone',
    'normalized_phone',
    'password',
    'role',
    'whatsapp_marketing_consent',
    'whatsapp_transactional_consent',
    'whatsapp_consented_at',
    'whatsapp_opted_out_at',
    'whatsapp_consent_source',
])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'whatsapp_marketing_consent' => 'boolean',
            'whatsapp_transactional_consent' => 'boolean',
            'whatsapp_consented_at' => 'datetime',
            'whatsapp_opted_out_at' => 'datetime',
        ];
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class)->orderByDesc('id');
    }

    public function loyaltyCycles(): HasMany
    {
        return $this->hasMany(LoyaltyCycle::class)->orderByDesc('cycle_number');
    }

    public function loyaltyRewards(): HasMany
    {
        return $this->hasMany(LoyaltyReward::class)->orderByDesc('id');
    }

    /**
     * Format user payload for API auth responses.
     *
     * @return array<string, mixed>
     */
    public function toApiArray(): array
    {
        return [
            'id' => (string) $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'role' => $this->role ?? 'customer',
            'whatsappMarketingConsent' => (bool) $this->whatsapp_marketing_consent,
            'whatsappTransactionalConsent' => (bool) $this->whatsapp_transactional_consent,
            'whatsappConsentedAt' => $this->whatsapp_consented_at?->toISOString(),
            'whatsappOptedOutAt' => $this->whatsapp_opted_out_at?->toISOString(),
        ];
    }
}
