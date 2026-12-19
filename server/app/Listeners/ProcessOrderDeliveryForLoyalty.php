<?php

namespace App\Listeners;

use App\Events\OrderDelivered;
use App\Services\LoyaltyRewardService;
use Illuminate\Contracts\Events\ShouldHandleEventsAfterCommit;

class ProcessOrderDeliveryForLoyalty implements ShouldHandleEventsAfterCommit
{
    public function __construct(
        private readonly LoyaltyRewardService $loyaltyService,
    ) {}

    public function handle(OrderDelivered $event): void
    {
        $this->loyaltyService->processDeliveredOrder($event->orderId);
    }
}
