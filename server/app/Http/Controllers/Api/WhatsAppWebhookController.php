<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\WhatsAppMessageLog;
use App\Models\WhatsAppSetting;
use App\Models\WhatsAppWebhookEvent;
use App\Services\WhatsAppConsentService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class WhatsAppWebhookController extends Controller
{
    private const OPT_OUT_KEYWORDS = [
        'STOP',
        'STOPALL',
        'UNSUBSCRIBE',
        'CANCEL',
        'END',
        'QUIT',
        'OPT OUT',
        'OPTOUT',
    ];

    public function __construct(
        private readonly WhatsAppConsentService $consentService,
    ) {}

    public function verify(Request $request): Response
    {
        $mode = (string) ($request->query('hub_mode') ?? $request->query('hub.mode') ?? '');
        $verifyToken = (string) ($request->query('hub_verify_token') ?? $request->query('hub.verify_token') ?? '');
        $challenge = (string) ($request->query('hub_challenge') ?? $request->query('hub.challenge') ?? '');

        $settings = WhatsAppSetting::getOrCreateDefault();
        $expectedToken = $settings->getWebhookVerifyToken();

        if ($mode === 'subscribe' && $expectedToken !== '' && hash_equals($expectedToken, $verifyToken)) {
            return response($challenge, 200, ['Content-Type' => 'text/plain; charset=utf-8']);
        }

        return response('Forbidden', 403, ['Content-Type' => 'text/plain; charset=utf-8']);
    }

    public function handle(Request $request): JsonResponse
    {
        $rawBody = $request->getContent();
        $settings = WhatsAppSetting::getOrCreateDefault();
        $appSecret = $settings->getAppSecret();

        if ($appSecret !== '') {
            $signatureHeader = (string) $request->header('X-Hub-Signature-256', '');
            $expectedSignature = 'sha256=' . hash_hmac('sha256', $rawBody, $appSecret);
            if ($signatureHeader === '' || ! hash_equals($expectedSignature, $signatureHeader)) {
                Log::warning('WhatsApp webhook rejected due to invalid X-Hub-Signature-256');

                return response()->json(['message' => 'Invalid webhook signature'], 403);
            }
        }

        $payload = json_decode($rawBody, true);
        if (! is_array($payload)) {
            return response()->json(['message' => 'Invalid JSON payload'], 400);
        }

        $entries = $payload['entry'] ?? [];
        if (! is_array($entries)) {
            return response()->json(['ok' => true]);
        }

        foreach ($entries as $entry) {
            $changes = $entry['changes'] ?? [];
            if (! is_array($changes)) {
                continue;
            }

            foreach ($changes as $change) {
                $value = $change['value'] ?? [];
                if (! is_array($value)) {
                    continue;
                }

                foreach (($value['statuses'] ?? []) as $statusEvent) {
                    if (is_array($statusEvent)) {
                        $this->processStatusUpdate($statusEvent);
                    }
                }

                foreach (($value['messages'] ?? []) as $inboundMessage) {
                    if (is_array($inboundMessage)) {
                        $this->processInboundMessage($inboundMessage);
                    }
                }
            }
        }

        return response()->json(['ok' => true]);
    }

    /**
     * @param  array<string, mixed>  $statusEvent
     */
    private function processStatusUpdate(array $statusEvent): void
    {
        $metaMessageId = trim((string) ($statusEvent['id'] ?? ''));
        $rawStatus = strtolower(trim((string) ($statusEvent['status'] ?? '')));
        $timestamp = ! empty($statusEvent['timestamp'])
            ? Carbon::createFromTimestamp((int) $statusEvent['timestamp'])
            : now();

        if ($metaMessageId === '' || $rawStatus === '') {
            return;
        }

        $eventHash = hash('sha256', "status|{$metaMessageId}|{$rawStatus}|" . ($statusEvent['timestamp'] ?? ''));

        if (WhatsAppWebhookEvent::query()->where('event_hash', $eventHash)->exists()) {
            return;
        }

        DB::transaction(function () use ($eventHash, $metaMessageId, $rawStatus, $timestamp, $statusEvent): void {
            if (WhatsAppWebhookEvent::query()->where('event_hash', $eventHash)->exists()) {
                return;
            }

            WhatsAppWebhookEvent::create([
                'event_hash' => $eventHash,
                'event_type' => 'status_update',
                'meta_message_id' => $metaMessageId,
                'phone_number' => isset($statusEvent['recipient_id']) ? (string) $statusEvent['recipient_id'] : null,
                'status' => $rawStatus,
                'payload' => $statusEvent,
                'processing_status' => 'processed',
                'processed_at' => now(),
            ]);

            /** @var WhatsAppMessageLog|null $log */
            $log = WhatsAppMessageLog::query()
                ->where('meta_message_id', $metaMessageId)
                ->lockForUpdate()
                ->first();

            if (! $log) {
                return;
            }

            $mappedStatus = match ($rawStatus) {
                'sent' => WhatsAppMessageLog::STATUS_SENT,
                'delivered' => WhatsAppMessageLog::STATUS_DELIVERED,
                'read' => WhatsAppMessageLog::STATUS_READ,
                'failed' => WhatsAppMessageLog::STATUS_FAILED,
                default => null,
            };

            if (! $mappedStatus) {
                return;
            }

            // Never downgrade Read -> Delivered or Delivered -> Sent
            $incomingRank = WhatsAppMessageLog::statusRank($mappedStatus);
            $currentRank = WhatsAppMessageLog::statusRank((string) $log->status);

            if ($mappedStatus === WhatsAppMessageLog::STATUS_FAILED) {
                if (! in_array($log->status, [WhatsAppMessageLog::STATUS_DELIVERED, WhatsAppMessageLog::STATUS_READ], true)) {
                    $errors = $statusEvent['errors'][0] ?? [];
                    $log->status = WhatsAppMessageLog::STATUS_FAILED;
                    $log->failed_at = $log->failed_at ?: $timestamp;
                    $log->error_code = isset($errors['code']) ? (string) $errors['code'] : ($log->error_code ?: 'META_WEBHOOK_FAILED');
                    $log->error_message = (string) ($errors['title'] ?? $errors['message'] ?? $errors['error_data']['details'] ?? 'Delivery failed per Meta webhook.');
                }
            } elseif ($incomingRank >= $currentRank) {
                $log->status = $mappedStatus;
                if ($mappedStatus === WhatsAppMessageLog::STATUS_SENT && ! $log->sent_at) {
                    $log->sent_at = $timestamp;
                }
                if ($mappedStatus === WhatsAppMessageLog::STATUS_DELIVERED) {
                    $log->sent_at = $log->sent_at ?: $timestamp;
                    $log->delivered_at = $log->delivered_at ?: $timestamp;
                }
                if ($mappedStatus === WhatsAppMessageLog::STATUS_READ) {
                    $log->sent_at = $log->sent_at ?: $timestamp;
                    $log->delivered_at = $log->delivered_at ?: $timestamp;
                    $log->read_at = $log->read_at ?: $timestamp;
                }
            }

            $log->webhook_payload = $statusEvent;
            $log->save();
        });
    }

    /**
     * @param  array<string, mixed>  $message
     */
    private function processInboundMessage(array $message): void
    {
        $from = trim((string) ($message['from'] ?? ''));
        $msgId = trim((string) ($message['id'] ?? ''));
        $text = strtoupper(trim((string) ($message['text']['body'] ?? $message['button']['text'] ?? '')));

        if ($from === '') {
            return;
        }

        $eventHash = hash('sha256', "inbound|{$msgId}|{$from}|{$text}");
        if (WhatsAppWebhookEvent::query()->where('event_hash', $eventHash)->exists()) {
            return;
        }

        WhatsAppWebhookEvent::create([
            'event_hash' => $eventHash,
            'event_type' => 'inbound_message',
            'meta_message_id' => $msgId !== '' ? $msgId : null,
            'phone_number' => $from,
            'status' => 'received',
            'payload' => $message,
            'processing_status' => 'processed',
            'processed_at' => now(),
        ]);

        if ($text !== '') {
            $firstWord = strtok($text, " \t\n\r.,!");
            if (in_array($text, self::OPT_OUT_KEYWORDS, true) || in_array($firstWord, self::OPT_OUT_KEYWORDS, true)) {
                $this->consentService->handleStopOptOut(
                    $from,
                    'whatsapp_stop',
                    "Inbound WhatsApp opt-out keyword: {$text}",
                );
            }
        }
    }
}
