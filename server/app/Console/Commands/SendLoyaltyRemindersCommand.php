<?php

namespace App\Console\Commands;

use App\Models\LoyaltyCycle;
use App\Models\LoyaltyReward;
use App\Models\LoyaltySetting;
use App\Models\WhatsAppSetting;
use App\Services\WhatsAppLoyaltyService;
use Illuminate\Console\Command;

class SendLoyaltyRemindersCommand extends Command
{
    protected $signature = 'loyalty:send-reminders';

    protected $description = 'Queue scheduled WhatsApp loyalty inactivity and reward expiry reminders';

    public function handle(WhatsAppLoyaltyService $whatsAppLoyalty): int
    {
        $loyaltySettings = LoyaltySetting::getOrCreateDefault();
        $waSettings = WhatsAppSetting::getOrCreateDefault();

        if (! $loyaltySettings->is_enabled || ! $loyaltySettings->whatsapp_enabled || ! $loyaltySettings->reminder_msg_enabled) {
            $this->info('Loyalty reminders are disabled.');

            return self::SUCCESS;
        }

        if (! $waSettings->isEnabled() || (! $waSettings->isManualMode() && ! $waSettings->hasCredentials())) {
            $this->info('WhatsApp integration is disabled or missing credentials.');

            return self::SUCCESS;
        }

        $schedule = is_array($waSettings->reminder_schedule) ? $waSettings->reminder_schedule : [];
        $inactivityDays = max(1, (int) ($loyaltySettings->inactivity_reminder_days ?: ($schedule['inactivity_days'] ?? 21)));
        $primaryDays = max(1, (int) ($loyaltySettings->expiry_reminder_days_primary ?: ($schedule['expiry_primary_days'] ?? 30)));
        $finalDays = max(1, (int) ($loyaltySettings->expiry_reminder_days_final ?: ($schedule['expiry_final_days'] ?? 7)));

        $queuedExpiryFinal = 0;
        $queuedExpiryPrimary = 0;
        $queuedInactivity = 0;

        // 1. Final expiry reminder (default 7 days before expiry)
        $finalCutoff = now()->addDays($finalDays);
        $finalRewards = LoyaltyReward::query()
            ->with('user')
            ->where('status', 'active')
            ->whereNotNull('expires_at')
            ->where('expires_at', '>', now())
            ->where('expires_at', '<=', $finalCutoff)
            ->whereNull('reminded_final_at')
            ->limit(100)
            ->get();

        foreach ($finalRewards as $reward) {
            if ($whatsAppLoyalty->queueExpiryReminder($reward, 'final')) {
                $queuedExpiryFinal++;
            }
        }

        // 2. Primary expiry reminder (default 30 days before expiry)
        $primaryCutoff = now()->addDays($primaryDays);
        $primaryRewards = LoyaltyReward::query()
            ->with('user')
            ->where('status', 'active')
            ->whereNotNull('expires_at')
            ->where('expires_at', '>', $finalCutoff)
            ->where('expires_at', '<=', $primaryCutoff)
            ->whereNull('reminded_primary_at')
            ->limit(100)
            ->get();

        foreach ($primaryRewards as $reward) {
            if ($whatsAppLoyalty->queueExpiryReminder($reward, 'primary')) {
                $queuedExpiryPrimary++;
            }
        }

        // 3. Inactivity reminder for in-progress cycles (default 21 days inactive)
        $inactivityCutoff = now()->subDays($inactivityDays);
        $inactiveCycles = LoyaltyCycle::query()
            ->with('user')
            ->where('status', 'in_progress')
            ->where('completed_orders_count', '>', 0)
            ->whereNotNull('last_order_at')
            ->where('last_order_at', '<=', $inactivityCutoff)
            ->whereNull('last_inactivity_reminded_at')
            ->limit(100)
            ->get();

        foreach ($inactiveCycles as $cycle) {
            if ($whatsAppLoyalty->queueInactivityReminder($cycle)) {
                $queuedInactivity++;
            }
        }

        $this->info("Reminders queued: final={$queuedExpiryFinal}, primary={$queuedExpiryPrimary}, inactivity={$queuedInactivity}");

        return self::SUCCESS;
    }
}
