<?php

namespace App\Listeners;

use App\Events\LoyaltyRewardIssued;
use App\Jobs\SendWhatsAppRewardNotificationJob;
use App\Models\LoyaltyRewardSetting;
use Illuminate\Support\Facades\Log;

class QueueRewardActivationNotification
{
    public function handle(LoyaltyRewardIssued $event): void
    {
        try {
            $settings = LoyaltyRewardSetting::getOrCreateDefault();
            if (! $settings->whatsapp_enabled || ! $settings->whatsapp_send_on_activation) {
                return;
            }

            if (empty($event->reward->customer_phone)) {
                return;
            }

            $event->reward->whatsapp_status = 'queued';
            $event->reward->save();

            SendWhatsAppRewardNotificationJob::dispatch($event->reward->id, 'activation');
        } catch (\Throwable $e) {
            Log::warning('Failed to queue WhatsApp reward activation job: ' . $e->getMessage());
        }
    }
}
