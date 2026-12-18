<?php

namespace App\Console\Commands;

use App\Models\CustomerRewardCode;
use App\Models\RewardRedemptionLog;
use App\Services\RewardRedemptionService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class ExpireLoyaltyRewardsCommand extends Command
{
    protected $signature = 'rewards:expire';

    protected $description = 'Expire overdue loyalty reward coupons and release stale checkout reservations';

    public function handle(RewardRedemptionService $redemptionService): int
    {
        if (! Schema::hasTable('customer_reward_codes')) {
            $this->info('customer_reward_codes table not migrated yet.');

            return self::SUCCESS;
        }

        $released = $redemptionService->releaseExpiredReservations();
        $expiredCount = 0;

        $overdueRewards = CustomerRewardCode::query()
            ->where('status', CustomerRewardCode::STATUS_ACTIVE)
            ->where('expires_at', '<=', now())
            ->get();

        foreach ($overdueRewards as $reward) {
            DB::transaction(function () use ($reward, &$expiredCount): void {
                /** @var CustomerRewardCode|null $locked */
                $locked = CustomerRewardCode::query()->whereKey($reward->id)->lockForUpdate()->first();
                if (! $locked || $locked->status !== CustomerRewardCode::STATUS_ACTIVE || ! $locked->expires_at?->isPast()) {
                    return;
                }

                $locked->status = CustomerRewardCode::STATUS_EXPIRED;
                $locked->save();

                RewardRedemptionLog::create([
                    'reward_id' => $locked->id,
                    'action' => 'expired',
                    'actor_type' => 'scheduler',
                    'actor_identifier' => 'rewards:expire',
                    'details' => [
                        'couponCode' => $locked->coupon_code,
                        'expiredAt' => $locked->expires_at?->toISOString(),
                    ],
                ]);

                $expiredCount++;
            });
        }

        Log::info('Loyalty scheduler rewards:expire executed', [
            'released_reservations' => $released,
            'expired_rewards' => $expiredCount,
        ]);

        $this->info("Released {$released} stale reservations and expired {$expiredCount} loyalty rewards.");

        return self::SUCCESS;
    }
}
