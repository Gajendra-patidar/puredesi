<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LoyaltyRewardSetting;
use App\Services\WhatsAppRewardNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;

class WhatsAppWebhookController extends Controller
{
    public function __construct(
        private readonly WhatsAppRewardNotificationService $whatsApp,
    ) {}

    /**
     * Meta WhatsApp Cloud API webhook verification handshake (GET).
     */
    public function verify(Request $request): Response
    {
        $mode = (string) $request->query('hub_mode', $request->query('hub.mode', ''));
        $token = (string) $request->query('hub_verify_token', $request->query('hub.verify_token', ''));
        $challenge = (string) $request->query('hub_challenge', $request->query('hub.challenge', ''));

        $settings = LoyaltyRewardSetting::getOrCreateDefault();
        $expectedToken = trim((string) ($settings->whatsapp_verify_token ?: config('puredesi.whatsapp.verify_token', '')));

        if ($mode === 'subscribe' && $expectedToken !== '' && hash_equals($expectedToken, $token)) {
            return response($challenge, 200, ['Content-Type' => 'text/plain']);
        }

        return response('Forbidden', 403);
    }

    /**
     * Receive WhatsApp message delivery/read/failed status callbacks (POST).
     */
    public function handle(Request $request): JsonResponse
    {
        $rawBody = (string) $request->getContent();
        $signature = $request->header('X-Hub-Signature-256');

        if (! $this->whatsApp->verifyWebhookSignature($rawBody, is_string($signature) ? $signature : null)) {
            Log::warning('WhatsApp webhook rejected due to invalid X-Hub-Signature-256.');

            return response()->json(['message' => 'Invalid webhook signature'], 403);
        }

        $payload = json_decode($rawBody, true);
        if (! is_array($payload)) {
            $payload = $request->all();
        }

        $updated = $this->whatsApp->handleWebhookPayload(is_array($payload) ? $payload : []);

        return response()->json([
            'ok' => true,
            'updated' => $updated,
        ]);
    }
}
