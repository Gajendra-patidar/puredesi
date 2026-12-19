<?php

namespace App\Services;

use App\Models\WhatsAppSetting;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;

class WhatsAppCloudApiService
{
    public const TRANSIENT_META_ERROR_CODES = [1, 2, 4, 17, 130429, 131016, 131048, 131056];

    public function __construct(
        private readonly WhatsAppTemplateValidator $validator,
    ) {}

    public function graphBaseUrl(WhatsAppSetting $setting): string
    {
        $version = ltrim($setting->getEffectiveApiVersion(), 'v');

        return "https://graph.facebook.com/v{$version}";
    }

    /**
     * Test connectivity against the official Meta Graph API using configured credentials.
     *
     * @return array{ok: bool, status: string, message: string, details?: array<string, mixed>, errorCode?: string|null}
     */
    public function testConnection(?WhatsAppSetting $setting = null): array
    {
        $setting ??= WhatsAppSetting::getOrCreateDefault();
        $phoneNumberId = $setting->getEffectivePhoneNumberId();
        $accessToken = $setting->getAccessToken();

        if ($phoneNumberId === '' || $accessToken === '') {
            $msg = 'WhatsApp Phone Number ID and Access Token are required.';
            $setting->forceFill([
                'last_connection_check_at' => now(),
                'last_connection_status' => 'unconfigured',
                'last_connection_error' => $msg,
            ])->save();

            return [
                'ok' => false,
                'status' => 'unconfigured',
                'message' => $msg,
                'errorCode' => 'MISSING_CREDENTIALS',
            ];
        }

        $url = $this->graphBaseUrl($setting) . "/{$phoneNumberId}";

        try {
            $response = Http::timeout(max(5, (int) $setting->api_timeout_seconds))
                ->acceptJson()
                ->withToken($accessToken)
                ->get($url, [
                    'fields' => 'id,display_phone_number,verified_name,quality_rating',
                ]);

            $body = $response->json();

            if ($response->successful() && is_array($body) && ! empty($body['id'])) {
                $setting->forceFill([
                    'last_connection_check_at' => now(),
                    'last_connection_status' => 'connected',
                    'last_connection_error' => null,
                ])->save();

                return [
                    'ok' => true,
                    'status' => 'connected',
                    'message' => 'Connected to Meta WhatsApp Cloud API (' . ($body['verified_name'] ?? $body['display_phone_number'] ?? $body['id']) . ').',
                    'details' => [
                        'id' => $body['id'],
                        'displayPhoneNumber' => $body['display_phone_number'] ?? null,
                        'verifiedName' => $body['verified_name'] ?? null,
                        'qualityRating' => $body['quality_rating'] ?? null,
                        'environment' => $setting->environment ?: 'production',
                        'apiVersion' => $setting->getEffectiveApiVersion(),
                    ],
                ];
            }

            $error = $this->extractMetaError($body, $response->status(), 'Meta Graph API rejected the connection request.');
            $setting->forceFill([
                'last_connection_check_at' => now(),
                'last_connection_status' => 'failed',
                'last_connection_error' => $error['message'],
            ])->save();

            return [
                'ok' => false,
                'status' => 'failed',
                'message' => $error['message'],
                'errorCode' => $error['code'],
            ];
        } catch (ConnectionException $e) {
            $msg = 'Network timeout or unreachable Meta Graph API: ' . $e->getMessage();
            $setting->forceFill([
                'last_connection_check_at' => now(),
                'last_connection_status' => 'failed',
                'last_connection_error' => $msg,
            ])->save();

            return [
                'ok' => false,
                'status' => 'failed',
                'message' => $msg,
                'errorCode' => 'NETWORK_ERROR',
            ];
        } catch (\Throwable $e) {
            $msg = 'Unexpected WhatsApp connection error: ' . $e->getMessage();
            $setting->forceFill([
                'last_connection_check_at' => now(),
                'last_connection_status' => 'failed',
                'last_connection_error' => $msg,
            ])->save();

            return [
                'ok' => false,
                'status' => 'failed',
                'message' => $msg,
                'errorCode' => 'UNEXPECTED_ERROR',
            ];
        }
    }

    /**
     * Build a Meta Cloud API template message payload.
     *
     * @param  array<int, string|int|float>  $bodyParams
     * @return array<string, mixed>
     */
    public function buildTemplatePayload(
        string $toDigits,
        string $templateName,
        string $language,
        array $bodyParams = [],
    ): array {
        $components = [];
        if (count($bodyParams) > 0) {
            $parameters = [];
            foreach (array_values($bodyParams) as $val) {
                $parameters[] = [
                    'type' => 'text',
                    'text' => trim((string) $val),
                ];
            }
            $components[] = [
                'type' => 'body',
                'parameters' => $parameters,
            ];
        }

        return [
            'messaging_product' => 'whatsapp',
            'recipient_type' => 'individual',
            'to' => $toDigits,
            'type' => 'template',
            'template' => [
                'name' => trim($templateName),
                'language' => [
                    'code' => trim($language),
                ],
                'components' => $components,
            ],
        ];
    }

    /**
     * Build a Meta Cloud API free-form text payload (only allowed within 24h customer-initiated session or testing).
     *
     * @return array<string, mixed>
     */
    public function buildTextPayload(string $toDigits, string $textBody, bool $previewUrl = false): array
    {
        return [
            'messaging_product' => 'whatsapp',
            'recipient_type' => 'individual',
            'to' => $toDigits,
            'type' => 'text',
            'text' => [
                'preview_url' => $previewUrl,
                'body' => trim($textBody),
            ],
        ];
    }

    /**
     * Send a pre-built Meta Cloud API payload via the official Graph API.
     *
     * @param  array<string, mixed>  $payload
     * @return array{ok: bool, metaMessageId: string|null, retryable: bool, rateLimited: bool, errorCode: string|null, errorMessage: string|null, response: array<string, mixed>|null}
     */
    public function sendPayload(array $payload, ?WhatsAppSetting $setting = null): array
    {
        $setting ??= WhatsAppSetting::getOrCreateDefault();
        $phoneNumberId = $setting->getEffectivePhoneNumberId();
        $accessToken = $setting->getAccessToken();

        if ($phoneNumberId === '' || $accessToken === '') {
            return [
                'ok' => false,
                'metaMessageId' => null,
                'retryable' => false,
                'rateLimited' => false,
                'errorCode' => 'MISSING_CREDENTIALS',
                'errorMessage' => 'WhatsApp Phone Number ID or Access Token is missing.',
                'response' => null,
            ];
        }

        if (($payload['type'] ?? null) === 'template') {
            $tpl = $payload['template'] ?? [];
            $params = collect($tpl['components'][0]['parameters'] ?? [])->pluck('text')->all();
            $validation = $this->validator->validate(
                (string) ($tpl['name'] ?? ''),
                (string) ($tpl['language']['code'] ?? ''),
                'marketing',
                $params,
            );
            if (! $validation['valid']) {
                return [
                    'ok' => false,
                    'metaMessageId' => null,
                    'retryable' => false,
                    'rateLimited' => false,
                    'errorCode' => 'TEMPLATE_VALIDATION_ERROR',
                    'errorMessage' => implode(' ', $validation['errors']),
                    'response' => null,
                ];
            }
        }

        $rateLimit = max(1, (int) ($setting->rate_limit_per_minute ?: 60));
        $limiterKey = 'whatsapp-send:' . $phoneNumberId;

        if (! RateLimiter::attempt($limiterKey, $rateLimit, static fn () => true, 60)) {
            return [
                'ok' => false,
                'metaMessageId' => null,
                'retryable' => true,
                'rateLimited' => true,
                'errorCode' => 'LOCAL_RATE_LIMIT',
                'errorMessage' => 'Local WhatsApp API rate limit reached; queued for retry.',
                'response' => null,
            ];
        }

        $endpoint = $this->graphBaseUrl($setting) . "/{$phoneNumberId}/messages";

        try {
            $response = Http::timeout(max(5, (int) $setting->api_timeout_seconds))
                ->acceptJson()
                ->asJson()
                ->withToken($accessToken)
                ->post($endpoint, $payload);

            $body = $response->json();

            if ($response->successful() && is_array($body) && ! empty($body['messages'][0]['id'])) {
                return [
                    'ok' => true,
                    'metaMessageId' => (string) $body['messages'][0]['id'],
                    'retryable' => false,
                    'rateLimited' => false,
                    'errorCode' => null,
                    'errorMessage' => null,
                    'response' => $body,
                ];
            }

            $error = $this->extractMetaError($body, $response->status(), 'Meta Cloud API rejected the message.');
            $numericCode = is_numeric($error['code']) ? (int) $error['code'] : 0;
            $retryable = $response->status() === 429
                || $response->status() >= 500
                || in_array($numericCode, self::TRANSIENT_META_ERROR_CODES, true);

            Log::warning('WhatsApp Cloud API message send failed', [
                'http_status' => $response->status(),
                'error_code' => $error['code'],
                'error_message' => $error['message'],
                'phone_number_id' => $phoneNumberId,
            ]);

            return [
                'ok' => false,
                'metaMessageId' => null,
                'retryable' => $retryable,
                'rateLimited' => $response->status() === 429 || $numericCode === 130429,
                'errorCode' => $error['code'],
                'errorMessage' => $error['message'],
                'response' => is_array($body) ? $body : null,
            ];
        } catch (ConnectionException $e) {
            Log::warning('WhatsApp Cloud API connection error', [
                'phone_number_id' => $phoneNumberId,
                'error' => $e->getMessage(),
            ]);

            return [
                'ok' => false,
                'metaMessageId' => null,
                'retryable' => true,
                'rateLimited' => false,
                'errorCode' => 'NETWORK_TIMEOUT',
                'errorMessage' => 'Meta API connection error: ' . $e->getMessage(),
                'response' => null,
            ];
        } catch (\Throwable $e) {
            Log::error('Unexpected WhatsApp Cloud API error', [
                'phone_number_id' => $phoneNumberId,
                'error' => $e->getMessage(),
            ]);

            return [
                'ok' => false,
                'metaMessageId' => null,
                'retryable' => false,
                'rateLimited' => false,
                'errorCode' => 'UNEXPECTED_ERROR',
                'errorMessage' => $e->getMessage(),
                'response' => null,
            ];
        }
    }

    /**
     * @param  mixed  $body
     * @return array{code: string, message: string}
     */
    private function extractMetaError(mixed $body, int $httpStatus, string $fallback): array
    {
        if (is_array($body) && isset($body['error']) && is_array($body['error'])) {
            $err = $body['error'];
            $code = (string) ($err['code'] ?? $httpStatus);
            $msg = (string) ($err['error_user_msg'] ?? $err['message'] ?? $fallback);
            if (! empty($err['error_subcode'])) {
                $msg .= " (subcode {$err['error_subcode']})";
            }

            return ['code' => $code, 'message' => $msg];
        }

        return ['code' => (string) $httpStatus, 'message' => "{$fallback} (HTTP {$httpStatus})"];
    }
}
