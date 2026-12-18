<?php

namespace App\Listeners;

use App\Events\OrderDelivered;
use App\Services\RewardGenerationService;
use Illuminate\Support\Facades\Log;

class GenerateLoyaltyRewardOnDelivery
{
    public function __construct(
        private readonly RewardGenerationService $generator,
    ) {}

    public function handle(OrderDelivered $event): void
    {
        try {
            $this->generator->generateForOrder($event->order);
        } catch (\Throwable $e) {
            Log::error('Failed to generate loyalty reward on order delivery', [
                'order_id' => $event->order->id,
                'order_number' => $event->order->order_number,
                'error' => $e->getMessage(),
            ]);
        }
    }
}
