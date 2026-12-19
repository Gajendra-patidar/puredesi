<?php

namespace App\Console\Commands;

use App\Models\LoyaltyReward;
use Illuminate\Console\Command;

class ExpireLoyaltyRewardsCommand extends Command
{
    protected $signature = 'loyalty:expire-rewards';

    protected $description = 'Mark expired active loyalty rewards as expired';

    public function handle(): int
    {
        $count = LoyaltyReward::query()
            ->where('status', 'active')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<', now())
            ->update(['status' => 'expired']);

        $this->info("Expired {$count} loyalty reward(s).");

        return self::SUCCESS;
    }
}
