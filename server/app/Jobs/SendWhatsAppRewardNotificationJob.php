<?php

namespace App\Jobs;

use App\Models\CustomerRewardCode;
use App\Services\WhatsAppRewardNotificationService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class SendWhatsAppRewardNotificationJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    /** @var array<int, int> */
    public array $backoff = [60, 300, 900];

    public function __construct(
        public readonly int $rewardId,
        public readonly string $notificationType = 'activation',
        public readonly bool $allowDuplicate = false,
    ) {}

    public function handle(WhatsAppRewardNotificationService $whatsApp): void
    {
        /** @var CustomerRewardCode|null $reward */
        $reward = CustomerRewardCode::query()->find($this->rewardId);
        if (! $reward) {
            return;
        }

        $whatsApp->sendRewardNotification($reward, $this->notificationType, $this->allowDuplicate);
    }

    public function failed(\Throwable $exception): void
    {
        Log::error('SendWhatsAppRewardNotificationJob permanently failed', [
            'reward_id' => $this->rewardId,
            'type' => $this->notificationType,
            'error' => $exception->getMessage(),
        ]);

        CustomerRewardCode::query()
            ->whereKey($this->rewardId)
            ->update(['whatsapp_status' => 'failed']);
    }
}
