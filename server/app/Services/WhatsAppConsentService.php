<?php

namespace App\Services;

use App\Models\User;
use App\Models\WhatsAppConsent;
use App\Models\WhatsAppMessageLog;
use App\Models\WhatsAppSetting;
use Illuminate\Support\Facades\DB;

class WhatsAppConsentService
{
    public function __construct(
        private readonly PhoneNumberService $phoneService,
    ) {}

    public function recordCheckoutConsent(
        ?User $user,
        string $rawPhone,
        bool $consentGiven,
        string $source = 'checkout',
        ?int $orderId = null,
        ?string $ipAddress = null,
        ?string $userAgent = null,
    ): ?WhatsAppConsent {
        $setting = WhatsAppSetting::getOrCreateDefault();
        $normalized = $this->phoneService->normalize($rawPhone, $setting->default_country_code ?: '91');
        if ($normalized === '') {
            return null;
        }

        if (! $consentGiven) {
            // Do not fabricate consent just because a phone number was entered.
            // Preserve any existing opt-in or opt-out record unchanged.
            return WhatsAppConsent::query()->where('phone_number', $normalized)->first();
        }

        return DB::transaction(function () use (
            $user,
            $normalized,
            $source,
            $orderId,
            $ipAddress,
            $userAgent
        ): WhatsAppConsent {
            $now = now();

            $consent = WhatsAppConsent::query()->updateOrCreate(
                ['phone_number' => $normalized],
                [
                    'user_id' => $user?->id,
                    'consent_given' => true,
                    'marketing_consent' => true,
                    'transactional_consent' => true,
                    'consent_source' => $source,
                    'consented_at' => $now,
                    'withdrawn_at' => null,
                    'withdrawal_source' => null,
                    'withdrawal_reason' => null,
                    'last_order_id' => $orderId,
                    'ip_address' => $ipAddress,
                    'user_agent' => $userAgent ? mb_strimwidth($userAgent, 0, 250, '') : null,
                ]
            );

            if ($user) {
                $user->forceFill([
                    'phone' => $user->phone ?: $normalized,
                    'normalized_phone' => $normalized,
                    'whatsapp_marketing_consent' => true,
                    'whatsapp_transactional_consent' => true,
                    'whatsapp_consented_at' => $now,
                    'whatsapp_opted_out_at' => null,
                    'whatsapp_consent_source' => $source,
                ])->save();
            }

            return $consent;
        });
    }

    public function updateCustomerPreferences(
        User $user,
        bool $marketingConsent,
        ?bool $transactionalConsent = null,
        ?string $rawPhone = null,
        string $source = 'my_rewards',
    ): ?WhatsAppConsent {
        $setting = WhatsAppSetting::getOrCreateDefault();
        $phoneInput = $rawPhone ?: ($user->normalized_phone ?: $user->phone ?: '');
        $normalized = $this->phoneService->normalize($phoneInput, $setting->default_country_code ?: '91');
        $now = now();

        if (! $marketingConsent) {
            if ($normalized !== '') {
                return $this->handleStopOptOut($normalized, $source, 'Customer disabled WhatsApp marketing in My Rewards');
            }

            $user->forceFill([
                'whatsapp_marketing_consent' => false,
                'whatsapp_opted_out_at' => $now,
            ])->save();

            return null;
        }

        $txConsent = $transactionalConsent ?? true;
        $user->forceFill([
            'phone' => $user->phone ?: ($normalized !== '' ? $normalized : null),
            'normalized_phone' => $normalized !== '' ? $normalized : $user->normalized_phone,
            'whatsapp_marketing_consent' => true,
            'whatsapp_transactional_consent' => $txConsent,
            'whatsapp_consented_at' => $now,
            'whatsapp_opted_out_at' => null,
            'whatsapp_consent_source' => $source,
        ])->save();

        if ($normalized === '') {
            return null;
        }

        return WhatsAppConsent::query()->updateOrCreate(
            ['phone_number' => $normalized],
            [
                'user_id' => $user->id,
                'consent_given' => true,
                'marketing_consent' => true,
                'transactional_consent' => $txConsent,
                'consent_source' => $source,
                'consented_at' => $now,
                'withdrawn_at' => null,
                'withdrawal_source' => null,
                'withdrawal_reason' => null,
            ]
        );
    }

    public function handleStopOptOut(
        string $rawPhone,
        string $source = 'whatsapp_stop',
        string $reason = 'STOP keyword received',
    ): WhatsAppConsent {
        $setting = WhatsAppSetting::getOrCreateDefault();
        $normalized = $this->phoneService->normalize($rawPhone, $setting->default_country_code ?: '91');
        $now = now();

        return DB::transaction(function () use ($normalized, $source, $reason, $now): WhatsAppConsent {
            $existing = WhatsAppConsent::query()->where('phone_number', $normalized)->first();
            $userId = $existing?->user_id;

            if (! $userId && $normalized !== '') {
                $userId = User::query()
                    ->where('normalized_phone', $normalized)
                    ->orWhere('phone', $normalized)
                    ->value('id');
            }

            $consent = WhatsAppConsent::query()->updateOrCreate(
                ['phone_number' => $normalized],
                [
                    'user_id' => $userId,
                    'consent_given' => false,
                    'marketing_consent' => false,
                    'transactional_consent' => false,
                    'withdrawn_at' => $now,
                    'withdrawal_source' => $source,
                    'withdrawal_reason' => mb_strimwidth($reason, 0, 250, ''),
                ]
            );

            $userQuery = User::query()->where('normalized_phone', $normalized);
            if ($userId) {
                $userQuery->orWhere('id', $userId);
            }
            $userQuery->update([
                'whatsapp_marketing_consent' => false,
                'whatsapp_transactional_consent' => false,
                'whatsapp_opted_out_at' => $now,
            ]);

            // Immediately cancel any pending or queued marketing messages for this phone number.
            WhatsAppMessageLog::query()
                ->where('phone_number', $normalized)
                ->whereIn('status', [WhatsAppMessageLog::STATUS_PENDING, WhatsAppMessageLog::STATUS_QUEUED])
                ->where('template_category', 'marketing')
                ->update([
                    'status' => WhatsAppMessageLog::STATUS_CANCELLED,
                    'cancelled_at' => $now,
                    'error_code' => 'OPTED_OUT',
                    'error_message' => 'Cancelled immediately due to customer opt-out.',
                ]);

            return $consent;
        });
    }

    /**
     * Evaluate whether a message of the given Meta category can be sent to this customer/phone.
     *
     * @return array{allowed: bool, reason: string}
     */
    public function canSend(
        string $rawPhone,
        ?User $user,
        string $category = 'marketing',
        bool $consentRequired = true,
    ): array {
        $setting = WhatsAppSetting::getOrCreateDefault();
        $normalized = $this->phoneService->normalize($rawPhone, $setting->default_country_code ?: '91');

        if ($normalized === '' || ! $this->phoneService->isValid($normalized, $setting->default_country_code ?: '91')) {
            return ['allowed' => false, 'reason' => 'Invalid or missing recipient phone number.'];
        }

        $consent = WhatsAppConsent::query()->where('phone_number', $normalized)->first();

        if ($consent && $consent->withdrawn_at !== null) {
            return ['allowed' => false, 'reason' => 'Customer opted out of WhatsApp messages.'];
        }

        if ($user && $user->whatsapp_opted_out_at !== null && ! $user->whatsapp_marketing_consent) {
            return ['allowed' => false, 'reason' => 'Customer opted out of WhatsApp notifications.'];
        }

        $cat = strtolower($category);
        if ($cat === 'marketing') {
            if (! $consentRequired) {
                return ['allowed' => true, 'reason' => 'Consent requirement disabled by admin.'];
            }

            $hasConsent = ($consent && $consent->canReceiveMarketing())
                || ($user && (bool) $user->whatsapp_marketing_consent && $user->whatsapp_opted_out_at === null);

            return $hasConsent
                ? ['allowed' => true, 'reason' => 'Explicit marketing WhatsApp consent active.']
                : ['allowed' => false, 'reason' => 'Customer has not opted in to WhatsApp marketing notifications.'];
        }

        // Utility / Authentication messages
        if (! $consentRequired) {
            return ['allowed' => true, 'reason' => 'Transactional/utility message allowed.'];
        }

        $hasTxConsent = ($consent && $consent->canReceiveTransactional())
            || ($user && (bool) $user->whatsapp_transactional_consent && $user->whatsapp_opted_out_at === null);

        return $hasTxConsent
            ? ['allowed' => true, 'reason' => 'Transactional WhatsApp consent active.']
            : ['allowed' => false, 'reason' => 'Customer has not consented to WhatsApp notifications.'];
    }
}
