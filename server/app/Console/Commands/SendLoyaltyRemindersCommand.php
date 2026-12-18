<?php

namespace App\Console\Commands;

use App\Jobs\SendWhatsAppRewardNotificationJob;
use App\Models\CustomerRewardCode;
use App\Models\LoyaltyRewardSetting;
use App\Models\RewardNotificationLog;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class SendLoyaltyRemindersCommand extends Command
{
    protected $signature = 'rewards:send-reminders';

    protected $description = 'Queue WhatsApp expiry reminders for active, unredeemed loyalty rewards';

    public function handle(): int
    {
        if (! Schema::hasTable('customer_reward_codes') || ! Schema::hasTable('loyalty_reward_settings')) {
            return self::SUCCESS;
        }

        $settings = LoyaltyRewardSetting::getOrCreateDefault();
        if (! $settings->is_enabled || ! $settings->whatsapp_enabled) {
            $this->info('WhatsApp loyalty reminders are disabled.');

            return self::SUCCESS;
        }

        $daysList = $settings->whatsapp_reminder_days_before ?? [30, 7];
        $daysList = array_values(array_unique(array_filter(array_map('intval', $daysList), fn (int $d) => $d > 0)));
        rsort($daysList);

        $maxAttempts = max(1, (int) ($settings->whatsapp_max_attempts ?: 3));
        $queued = 0;

        foreach ($daysList as $daysBefore) {
            $type = "reminder_{$daysBefore}d";
            $windowEnd = now()->addDays($daysBefore)->endOfDay();
            $windowStart = now();

            $candidates = CustomerRewardCode::query()
                ->where('status', CustomerRewardCode::STATUS_ACTIVE)
                ->whereNotNull('customer_phone')
                ->where('customer_phone', '!=', '')
                ->where('whatsapp_attempts', '<', $maxAttempts)
                ->whereBetween('expires_at', [$windowStart, $windowEnd])
                ->get();

            foreach ($candidates as $reward) {
                $daysLeft = (int) now()->startOfDay()->diffInDays($reward->expires_at->startOfDay(), false);
                if ($daysLeft > $daysBefore) {
                    continue;
                }

                // Prevent sending 30d reminder if reward already within the next smaller reminder tier (e.g. 7d)
                $smallerTiers = array_filter($daysList, fn (int $d) => $d < $daysBefore);
                $inSmallerTier = false;
                foreach ($smallerTiers as $small) {
                    if ($daysLeft <= $small) {
                        $inSmallerTier = true;
                        break;
                    }
                }
                if ($inSmallerTier) {
                    continue;
                }

                $alreadyProcessed = RewardNotificationLog::query()
                    ->where('reward_id', $reward->id)
                    ->where('notification_type', $type)
                    ->whereIn('status', ['queued', 'sent', 'delivered', 'read'])
                    ->exists();

                if ($alreadyProcessed) {
                    continue;
                }

                $reward->whatsapp_status = 'queued';
                $reward->save();

                RewardNotificationLog::create([
                    'reward_id' => $reward->id,
                    'channel' => 'whatsapp',
                    'notification_type' => $type,
                    'recipient' => '91' . CustomerRewardCode::normalizePhone($reward->customer_phone),
                    'provider' => (string) ($settings->whatsapp_provider ?: 'meta_cloud'),
                    'template_name' => (string) ($settings->whatsapp_template_name ?: 'pure_desi_loyalty_reward'),
                    'status' => 'queued',
                    'attempts' => 0,
                    'scheduled_for' => now(),
                ]);

                SendWhatsAppRewardNotificationJob::dispatch($reward->id, $type);
                $queued++;
            }
        }

        Log::info('Loyalty scheduler rewards:send-reminders executed', [
            'queued_reminders' => $queued,
        ]);

        $this->info("Queued {$queued} WhatsApp loyalty reminder(s).");

        return self::SUCCESS;
    }
}
