<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessShadowfaxWebhook;
use App\Models\ShadowfaxWebhookEvent;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class ShadowfaxWebhookController extends Controller
{
    public function handle(Request $request): JsonResponse
    {
        if (! $this->verifyAuthorization($request)) {
            Log::warning('Shadowfax webhook unauthorized request', [
                'ip' => $request->ip(),
            ]);

            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $validated = $request->validate([
            'awb_number' => ['nullable', 'string', 'max:100'],
            'order_id' => ['nullable', 'string', 'max:100'],
            'event' => ['required', 'string', 'max:64'],
            'status' => ['nullable', 'string', 'max:128'],
            'event_timestamp' => ['nullable', 'string', 'max:64'],
            'current_location' => ['nullable', 'string', 'max:255'],
            'comments' => ['nullable', 'string', 'max:1000'],
        ]);

        if (empty($validated['awb_number']) && empty($validated['order_id'])) {
            return response()->json(['message' => 'Either awb_number or order_id is required'], 422);
        }

        $payload = $request->all();
        $awb = (string) ($validated['awb_number'] ?? '');
        $orderId = (string) ($validated['order_id'] ?? '');
        $event = strtolower((string) $validated['event']);
        $timestampStr = (string) ($validated['event_timestamp'] ?? '');

        $eventHash = hash('sha256', implode('|', [
            $awb,
            $orderId,
            $event,
            $timestampStr,
            (string) ($validated['status'] ?? ''),
        ]));

        $existing = ShadowfaxWebhookEvent::query()->where('event_hash', $eventHash)->first();
        if ($existing) {
            return response()->json([
                'received' => true,
                'duplicate' => true,
            ]);
        }

        $parsedTs = null;
        if ($timestampStr !== '') {
            try {
                $parsedTs = Carbon::parse($timestampStr);
            } catch (\Throwable) {
                $parsedTs = null;
            }
        }

        $record = ShadowfaxWebhookEvent::create([
            'event_hash' => $eventHash,
            'awb_number' => $awb !== '' ? $awb : null,
            'client_order_id' => $orderId !== '' ? $orderId : null,
            'event' => $event,
            'status' => $validated['status'] ?? null,
            'event_timestamp' => $parsedTs,
            'payload' => $payload,
            'processing_status' => 'pending',
        ]);

        ProcessShadowfaxWebhook::dispatch($record->id);

        return response()->json([
            'received' => true,
            'eventId' => $record->id,
        ]);
    }

    private function verifyAuthorization(Request $request): bool
    {
        $configuredToken = trim((string) config('services.shadowfax.webhook_token', ''));
        if ($configuredToken === '') {
            return false;
        }

        $header = trim((string) $request->header('Authorization', ''));
        if ($header === '') {
            return false;
        }

        $candidate = $header;
        if (preg_match('/^(?:Token|Bearer)\s+(.+)$/i', $header, $matches)) {
            $candidate = trim($matches[1]);
        }

        return hash_equals($configuredToken, $candidate);
    }
}
