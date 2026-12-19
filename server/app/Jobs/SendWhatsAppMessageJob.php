<?php

namespace App\Jobs;

use App\Models\WhatsAppMessageLog;
use App\Models\WhatsAppSetting;
use App\Services\WhatsAppCloudApiService;
use App\Services\WhatsAppConsentService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class SendWhatsAppMessageJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 4;

    public function __construct(public readonly int $messageLogId)
    {
        $setting = WhatsAppSetting::getOrCreateDefault();
        $this->tries = max(1, (int) ($setting->max_retries ?: 3) + 1);
    }

    /**
     * Exponential backoff delays in seconds.
     *
     * @return array<int, int>
     */
    public function backoff(): array
    {
        $setting = WhatsAppSetting::getOrCreateDefault();
        $delays = $setting->retry_backoff_seconds;

        if (is_array($delays) && count($delays) > 0) {
            return array_values(array_map('intval', $delays));
        }

        return [60, 300, 900];
    }

    public function handle(
        WhatsAppCloudApiService $cloudApi,
        WhatsAppConsentService $consentService,
    ): void {
        $setting = WhatsAppSetting::getOrCreateDefault();

        /** @var WhatsAppMessageLog|null $log */
        $log = DB::transaction(function (): ?WhatsAppMessageLog {
            $record = WhatsAppMessageLog::query()
                ->whereKey($this->messageLogId)
                ->lockForUpdate()
                ->first();

            if (! $record) {
                return null;
            }

            if (in_array($record->status, [
                WhatsAppMessageLog::STATUS_SENT,
                WhatsAppMessageLog::STATUS_DELIVERED,
                WhatsAppMessageLog::STATUS_READ,
                WhatsAppMessageLog::STATUS_CANCELLED,
            ], true)) {
                return null;
            }

            return $record;
        });

        if (! $log) {
            return;
        }

        if (! $log->is_test) {
            $user = $log->customer;
            $consentCheck = $consentService->canSend(
                $log->phone_number,
                $user,
                $log->template_category ?: 'marketing',
                (bool) $setting->consent_required,
            );

            if (! $consentCheck['allowed']) {
                $log->forceFill([
                    'status' => WhatsAppMessageLog::STATUS_CANCELLED,
                    'cancelled_at' => now(),
                    'error_code' => 'CONSENT_REQUIRED',
                    'error_message' => $consentCheck['reason'],
                ])->save();

                return;
            }
        }

        if (! $setting->isEnabled() && ! $log->is_test) {
            $log->forceFill([
                'status' => WhatsAppMessageLog::STATUS_CANCELLED,
                'cancelled_at' => now(),
                'error_code' => 'WHATSAPP_DISABLED',
                'error_message' => 'WhatsApp integration is disabled.',
            ])->save();

            return;
        }

        $payload = $log->message_payload ?? [];
        $result = $cloudApi->sendPayload($payload, $setting);

        if ($result['ok']) {
            $log->forceFill([
                'status' => WhatsAppMessageLog::STATUS_SENT,
                'meta_message_id' => $result['metaMessageId'],
                'sent_at' => now(),
                'error_code' => null,
                'error_message' => null,
            ])->save();

            return;
        }

        $nextRetryCount = (int) $log->retry_count + 1;
        $maxRetries = max(0, (int) ($setting->max_retries ?: 3));
        $canRetry = $result['retryable'] && $nextRetryCount <= $maxRetries && $this->attempts() < $this->tries;

        if ($canRetry) {
            $backoffs = $this->backoff();
            $delay = $result['rateLimited']
                ? max(15, $backoffs[min($nextRetryCount - 1, count($backoffs) - 1)] ?? 60)
                : ($backoffs[min($nextRetryCount - 1, count($backoffs) - 1)] ?? 60);

            $log->forceFill([
                'status' => WhatsAppMessageLog::STATUS_QUEUED,
                'retry_count' => $nextRetryCount,
                'error_code' => $result['errorCode'],
                'error_message' => $result['errorMessage'],
            ])->save();

            $this->release($delay);

            return;
        }

        $log->forceFill([
            'status' => WhatsAppMessageLog::STATUS_FAILED,
            'failed_at' => now(),
            'retry_count' => $nextRetryCount,
            'error_code' => $result['errorCode'],
            'error_message' => $result['errorMessage'],
        ])->save();
    }

    public function failed(\Throwable $exception): void
    {
        Log::error('WhatsApp message job failed permanently', [
            'message_log_id' => $this->messageLogId,
            'error' => $exception->getMessage(),
        ]);

        $log = WhatsAppMessageLog::query()->find($this->messageLogId);
        if ($log && ! in_array($log->status, [
            WhatsAppMessageLog::STATUS_SENT,
            WhatsAppMessageLog::STATUS_DELIVERED,
            WhatsAppMessageLog::STATUS_READ,
            WhatsAppMessageLog::STATUS_CANCELLED,
        ], true)) {
            $log->forceFill([
                'status' => WhatsAppMessageLog::STATUS_FAILED,
                'failed_at' => now(),
                'error_code' => $log->error_code ?: 'JOB_FAILED',
                'error_message' => $exception->getMessage(),
            ])->save();
        }
    }
}
