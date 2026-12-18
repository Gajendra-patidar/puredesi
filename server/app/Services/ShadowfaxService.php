<?php

namespace App\Services;

use App\Events\OrderDelivered;
use App\Models\Order;
use App\Models\Shipment;
use App\Models\ShipmentTrackingHistory;
use Carbon\Carbon;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

class ShadowfaxService
{
    public const STATUS_MAP = [
        'new' => ['label' => 'Order Created', 'order_status' => null, 'rank' => 10],
        'assigned_for_pickup' => ['label' => 'Pickup Assigned', 'order_status' => null, 'rank' => 20],
        'assigned_for_seller_pickup' => ['label' => 'Pickup Assigned', 'order_status' => null, 'rank' => 20],
        'picked' => ['label' => 'Picked Up', 'order_status' => 'shipped', 'rank' => 30],
        'recd_at_fwd_hub' => ['label' => 'In Transit', 'order_status' => 'in_transit', 'rank' => 40],
        'assigned_for_delivery' => ['label' => 'Assigned for Delivery', 'order_status' => 'in_transit', 'rank' => 50],
        'ofd' => ['label' => 'Out for Delivery', 'order_status' => 'in_transit', 'rank' => 60],
        'delivered' => ['label' => 'Delivered', 'order_status' => 'delivered', 'rank' => 100],
        'cid' => ['label' => 'Delivery Attempt Failed', 'order_status' => null, 'rank' => 65],
        'nc' => ['label' => 'Delivery Attempt Failed', 'order_status' => null, 'rank' => 65],
        'na' => ['label' => 'Delivery Attempt Failed', 'order_status' => null, 'rank' => 65],
        'on_hold' => ['label' => 'Delivery Attempt Failed', 'order_status' => null, 'rank' => 65],
        'reopen_ndr' => ['label' => 'Reopened for Delivery', 'order_status' => 'in_transit', 'rank' => 68],
        'rto' => ['label' => 'Return to Origin', 'order_status' => null, 'rank' => 80],
        'rts' => ['label' => 'Return to Origin', 'order_status' => null, 'rank' => 80],
        'rto_d' => ['label' => 'Returned to Origin', 'order_status' => null, 'rank' => 100],
        'rts_d' => ['label' => 'Returned to Origin', 'order_status' => null, 'rank' => 100],
        'cancelled' => ['label' => 'Cancelled', 'order_status' => 'cancelled', 'rank' => 100],
        'cancelled_by_customer' => ['label' => 'Cancelled', 'order_status' => 'cancelled', 'rank' => 100],
    ];

    public function isConfigured(): bool
    {
        return trim((string) config('services.shadowfax.api_token', '')) !== '';
    }

    /**
     * Return Shadowfax configuration status without exposing any secret tokens.
     *
     * @return array<string, mixed>
     */
    public function getStatus(): array
    {
        $env = (string) config('services.shadowfax.env', 'staging');
        $baseUrl = rtrim((string) config('services.shadowfax.base_url', 'https://dale.staging.shadowfax.in/api'), '/');
        $pickup = (array) config('services.shadowfax.pickup', []);

        return [
            'configured' => $this->isConfigured(),
            'env' => $env,
            'baseUrl' => $baseUrl,
            'webhookConfigured' => trim((string) config('services.shadowfax.webhook_token', '')) !== '',
            'pickupPincode' => (string) ($pickup['pincode'] ?? '452001'),
            'pickupCity' => (string) ($pickup['city'] ?? 'Indore'),
        ];
    }

    /**
     * Validate a 6-digit Indian pincode.
     */
    public function isValidIndianPincode(string $pincode): bool
    {
        return (bool) preg_match('/^[1-9][0-9]{5}$/', trim($pincode));
    }

    /**
     * Check delivery (and optional pickup) pincode serviceability via Shadowfax API.
     *
     * @return array<string, mixed>
     */
    public function checkServiceability(string $deliveryPincode, ?string $pickupPincode = null): array
    {
        $delivery = trim($deliveryPincode);
        if (! $this->isValidIndianPincode($delivery)) {
            throw new RuntimeException('Please enter a valid 6-digit Indian delivery pincode.');
        }

        $pickup = trim((string) ($pickupPincode ?: config('services.shadowfax.pickup.pincode', '452001')));
        if ($pickup !== '' && ! $this->isValidIndianPincode($pickup)) {
            throw new RuntimeException('Please enter a valid 6-digit Indian pickup pincode.');
        }

        $this->ensureConfigured();

        $cacheKey = "shadowfax:serviceability:{$pickup}:{$delivery}";

        return Cache::remember($cacheKey, now()->addHours(6), function () use ($delivery, $pickup): array {
            $deliveryRes = $this->requestWithRetry(
                fn () => $this->client()->get('/v1/clients/serviceability/', [
                    'service' => 'customer_delivery',
                    'pincodes' => $delivery,
                ]),
                'serviceability.delivery'
            );

            $deliveryList = $deliveryRes->json();
            $deliveryMatch = is_array($deliveryList)
                ? collect($deliveryList)->first(fn ($row) => (string) ($row['code'] ?? '') === $delivery)
                : null;
            $deliveryServices = is_array($deliveryMatch) ? (array) ($deliveryMatch['services'] ?? []) : [];
            $deliveryOk = count($deliveryServices) > 0;

            $pickupOk = true;
            $pickupServices = [];
            if ($pickup !== '') {
                $pickupRes = $this->requestWithRetry(
                    fn () => $this->client()->get('/v1/clients/serviceability/', [
                        'service' => 'seller_pickup',
                        'pincodes' => $pickup,
                    ]),
                    'serviceability.pickup'
                );
                $pickupList = $pickupRes->json();
                $pickupMatch = is_array($pickupList)
                    ? collect($pickupList)->first(fn ($row) => (string) ($row['code'] ?? '') === $pickup)
                    : null;
                $pickupServices = is_array($pickupMatch) ? (array) ($pickupMatch['services'] ?? []) : [];
                $pickupOk = count($pickupServices) > 0;
            }

            $serviceable = $deliveryOk && $pickupOk;

            return [
                'serviceable' => $serviceable,
                'deliveryServiceable' => $deliveryOk,
                'pickupServiceable' => $pickupOk,
                'deliveryPincode' => $delivery,
                'pickupPincode' => $pickup,
                'services' => array_values($deliveryServices),
                'pickupServices' => array_values($pickupServices),
                'message' => $serviceable
                    ? 'Great! Shadowfax delivery is available at your location.'
                    : 'Sorry, delivery through our shipping partner is currently unavailable at this pincode.',
            ];
        });
    }

    /**
     * Calculate shipping charges using Shadowfax Rate Calculator API.
     *
     * @return array<string, mixed>
     */
    public function calculateShippingCharges(
        string $originPincode,
        string $destinationPincode,
        float $weight = 1.0,
        string $service = 'forward'
    ): array {
        $origin = trim($originPincode);
        $destination = trim($destinationPincode);

        if (! $this->isValidIndianPincode($origin) || ! $this->isValidIndianPincode($destination)) {
            throw new RuntimeException('Origin and destination must be valid 6-digit Indian pincodes.');
        }

        $this->ensureConfigured();

        $payload = [
            'origin_pincode' => (int) $origin,
            'destination_pincode' => (int) $destination,
            'weight' => round(max(0.1, $weight), 2),
            'service' => $service,
        ];

        $response = $this->requestWithRetry(
            fn () => $this->client()->post('/v1/clients/rate_calculator/', $payload),
            'rate_calculator'
        );

        $json = $response->json() ?? [];
        $message = (string) ($json['message'] ?? '');
        $rate = isset($json['shipping_rate']) && $json['shipping_rate'] !== null
            ? (float) $json['shipping_rate']
            : null;
        $gst = isset($json['gst']) && $json['gst'] !== null
            ? (float) $json['gst']
            : null;

        $available = strtolower($message) === 'success' && $rate !== null;
        $totalCourierCharge = ($rate !== null) ? round($rate + ($gst ?? 0.0), 2) : null;

        return [
            'available' => $available,
            'originPincode' => $origin,
            'destinationPincode' => $destination,
            'weight' => $payload['weight'],
            'service' => $service,
            'zone' => $json['zone'] ?? null,
            'shippingRate' => $rate,
            'gst' => $gst,
            'totalCourierCharge' => $totalCourierCharge,
            'currency' => 'INR',
            'message' => $available
                ? 'Success'
                : ($message !== '' ? $message : 'Rate not available for this origin and destination'),
        ];
    }

    /**
     * Create a Shadowfax forward shipment inside a database transaction with row locking.
     * Never automatically retries shipment creation to prevent duplicate bookings.
     *
     * @param  array<string, mixed>  $options
     */
    public function createShipment(Order $order, array $options = []): Shipment
    {
        $this->ensureConfigured();

        return DB::transaction(function () use ($order, $options): Shipment {
            /** @var Order|null $lockedOrder */
            $lockedOrder = Order::query()->whereKey($order->id)->lockForUpdate()->first();
            if (! $lockedOrder) {
                throw new RuntimeException('Order not found.');
            }

            if ($lockedOrder->order_status === 'cancelled') {
                throw new RuntimeException('Cannot create shipment for a cancelled order.');
            }

            $isCod = strtolower((string) $lockedOrder->payment_method) === 'cod';
            if (! $isCod && $lockedOrder->payment_status !== 'paid') {
                throw new RuntimeException('Prepaid order payment must be verified before creating a Shadowfax shipment.');
            }

            $existingActive = Shipment::query()
                ->where('order_id', $lockedOrder->id)
                ->where('courier', 'shadowfax')
                ->whereNotIn('shipment_status', ['cancelled', 'cancelled_by_customer'])
                ->lockForUpdate()
                ->first();

            if ($existingActive) {
                Log::warning('Shadowfax duplicate shipment attempt blocked', [
                    'order_id' => $lockedOrder->id,
                    'order_number' => $lockedOrder->order_number,
                    'existing_awb' => $existingActive->awb_number,
                ]);
                throw new RuntimeException(
                    "Active Shadowfax shipment already exists for order #{$lockedOrder->order_number} (AWB: {$existingActive->awb_number})."
                );
            }

            $address = $lockedOrder->shipping_address ?? [];
            $deliveryPincode = preg_replace('/\D+/', '', (string) ($address['pincode'] ?? '')) ?: '';
            if (! $this->isValidIndianPincode($deliveryPincode)) {
                throw new RuntimeException('Customer shipping address does not have a valid 6-digit Indian pincode.');
            }

            $pickupConfig = (array) config('services.shadowfax.pickup', []);
            $pickupPincode = preg_replace('/\D+/', '', (string) ($options['pickup_pincode'] ?? ($pickupConfig['pincode'] ?? '452001'))) ?: '452001';

            // Check serviceability before booking
            $serviceability = $this->checkServiceability($deliveryPincode, $pickupPincode);
            if (! ($serviceability['serviceable'] ?? false)) {
                Log::warning('Shadowfax serviceability check failed before booking', [
                    'order_number' => $lockedOrder->order_number,
                    'delivery_pincode' => $deliveryPincode,
                    'pickup_pincode' => $pickupPincode,
                ]);
                throw new RuntimeException($serviceability['message'] ?? 'Delivery pincode is not serviceable by Shadowfax.');
            }

            $attemptCount = Shipment::query()
                ->where('order_id', $lockedOrder->id)
                ->where('courier', 'shadowfax')
                ->count();
            $clientOrderId = $attemptCount === 0
                ? $lockedOrder->order_number
                : sprintf('%s-SFX-%d', $lockedOrder->order_number, $attemptCount + 1);

            $weight = $this->calculateOrderWeight($lockedOrder, $options['weight'] ?? null);
            $paymentMode = $isCod ? 'cod' : 'prepaid';
            $codAmount = $isCod
                ? ($lockedOrder->payment_status === 'paid' ? 0.0 : round((float) ($options['cod_amount'] ?? $lockedOrder->total_amount), 2))
                : 0.0;

            if ($isCod && $codAmount <= 0 && $lockedOrder->payment_status !== 'paid') {
                throw new RuntimeException('COD order must have a positive collection amount.');
            }

            // Optional rate quote (do not fail booking if rate calculator is not enabled on account)
            $shippingCharge = isset($options['shipping_charge']) ? (float) $options['shipping_charge'] : null;
            if ($shippingCharge === null) {
                try {
                    $quote = $this->calculateShippingCharges($pickupPincode, $deliveryPincode, $weight);
                    if ($quote['available'] ?? false) {
                        $shippingCharge = $quote['totalCourierCharge'];
                    }
                } catch (\Throwable $e) {
                    Log::info('Shadowfax rate calculator skipped during booking', [
                        'order_number' => $lockedOrder->order_number,
                        'reason' => $e->getMessage(),
                    ]);
                }
            }

            $payload = $this->buildCreateOrderPayload(
                $lockedOrder,
                $clientOrderId,
                $paymentMode,
                $codAmount,
                $weight,
                $deliveryPincode,
                $pickupPincode,
                $pickupConfig,
                $options
            );

            Log::info('Shadowfax createShipment request', [
                'order_number' => $lockedOrder->order_number,
                'client_order_id' => $clientOrderId,
                'payment_mode' => $paymentMode,
                'cod_amount' => $codAmount,
                'delivery_pincode' => $deliveryPincode,
            ]);

            try {
                // Never auto-retry createShipment to avoid duplicate bookings
                $response = $this->client()->post('/v3/clients/orders/', $payload);
            } catch (ConnectionException $e) {
                Log::error('Shadowfax createShipment timeout/connection error', [
                    'order_number' => $lockedOrder->order_number,
                    'client_order_id' => $clientOrderId,
                    'error' => $e->getMessage(),
                ]);
                throw new RuntimeException('Shadowfax API timed out or is unreachable. Please verify in Shadowfax 360 before retrying.');
            }

            $this->assertHttpSuccess($response, 'createShipment');
            $json = $response->json() ?? [];

            if (($json['message'] ?? '') !== 'Success' || empty($json['data']['awb_number'])) {
                $errors = $json['errors'] ?? $json['error'] ?? $json['message'] ?? 'Unknown Shadowfax error';
                Log::error('Shadowfax createShipment rejected', [
                    'order_number' => $lockedOrder->order_number,
                    'client_order_id' => $clientOrderId,
                    'errors' => $errors,
                ]);
                $errText = is_string($errors) ? $errors : json_encode($errors);
                throw new RuntimeException('Shadowfax booking failed: ' . $errText);
            }

            $data = (array) $json['data'];
            $awbNumber = (string) $data['awb_number'];
            $statusCode = strtolower((string) ($data['status'] ?? 'new'));
            $statusLabel = (string) ($data['status_display'] ?? self::mapStatusLabel($statusCode));

            $shipment = Shipment::create([
                'order_id' => $lockedOrder->id,
                'courier' => 'shadowfax',
                'client_order_id' => $clientOrderId,
                'awb_number' => $awbNumber,
                'shipment_status' => $statusCode,
                'payment_mode' => $paymentMode,
                'cod_amount' => $codAmount,
                'shipping_charge' => $shippingCharge,
                'pickup_address' => $payload['pickup_details'],
                'delivery_address' => $payload['customer_details'],
                'request_payload' => $payload,
                'response_payload' => $json,
                'booked_at' => now(),
            ]);

            ShipmentTrackingHistory::create([
                'shipment_id' => $shipment->id,
                'event_code' => $statusCode,
                'status_label' => $statusLabel,
                'location' => (string) ($pickupConfig['city'] ?? 'Indore'),
                'remarks' => 'Shipment booked with Shadowfax',
                'event_timestamp' => now(),
                'raw_payload' => $data,
                'source' => 'api',
            ]);

            if (in_array($lockedOrder->order_status, ['placed', 'packed'], true)) {
                $lockedOrder->order_status = 'shipped';
                $lockedOrder->save();
            }

            Log::info('Shadowfax createShipment succeeded', [
                'order_number' => $lockedOrder->order_number,
                'client_order_id' => $clientOrderId,
                'awb_number' => $awbNumber,
            ]);

            return $shipment->load('trackingHistories');
        });
    }

    /**
     * Fetch shipment details by refreshing tracking from Shadowfax.
     *
     * @return array<string, mixed>
     */
    public function getShipmentDetails(Shipment $shipment): array
    {
        if (empty($shipment->awb_number)) {
            throw new RuntimeException('Shipment does not have an AWB number yet.');
        }

        return $this->trackShipment($shipment->awb_number);
    }

    /**
     * Track a forward shipment by AWB number and synchronize local tracking history.
     *
     * @return array<string, mixed>
     */
    public function trackShipment(string $awbNumber): array
    {
        $awb = trim($awbNumber);
        if ($awb === '') {
            throw new RuntimeException('AWB number is required for tracking.');
        }

        $this->ensureConfigured();

        $response = $this->requestWithRetry(
            fn () => $this->client()->get("/v4/clients/orders/{$awb}/track/"),
            'trackShipment'
        );

        $json = $response->json() ?? [];
        if (($json['message'] ?? '') !== 'Success') {
            throw new RuntimeException('Shadowfax tracking unavailable: ' . ($json['message'] ?? 'Unknown error'));
        }

        $orderDetails = (array) ($json['order_details'] ?? []);
        $trackingDetails = (array) ($json['tracking_details'] ?? []);

        $shipment = Shipment::query()->where('awb_number', $awb)->first();
        if ($shipment) {
            $this->syncTrackingDataToShipment($shipment, $json, $orderDetails, $trackingDetails);
        }

        return [
            'awbNumber' => $awb,
            'courier' => 'shadowfax',
            'courierName' => 'Shadowfax',
            'status' => strtolower((string) ($orderDetails['status'] ?? ($shipment?->shipment_status ?? 'new'))),
            'statusDisplay' => (string) ($orderDetails['status_display'] ?? self::mapStatusLabel((string) ($orderDetails['status'] ?? 'new'))),
            'promisedDeliveryDate' => $orderDetails['promised_delivery_date'] ?? null,
            'orderDate' => $orderDetails['order_date'] ?? null,
            'events' => collect($trackingDetails)->map(fn (array $ev): array => [
                'eventCode' => strtolower((string) ($ev['status_id'] ?? '')),
                'statusLabel' => (string) ($ev['status'] ?? ''),
                'location' => (string) ($ev['location'] ?? ''),
                'remarks' => (string) ($ev['remarks'] ?? ''),
                'eventTimestamp' => $ev['created'] ?? null,
            ])->values()->all(),
        ];
    }

    /**
     * Cancel an eligible Shadowfax shipment.
     */
    public function cancelShipment(Shipment $shipment, string $reason = 'Cancelled by admin'): Shipment
    {
        $this->ensureConfigured();

        if (! $shipment->isCancellable()) {
            throw new RuntimeException("Shipment with status '{$shipment->shipment_status}' cannot be cancelled.");
        }

        $requestId = $shipment->awb_number ?: $shipment->client_order_id;
        $remarks = trim($reason) !== '' ? trim($reason) : 'Cancelled by admin';

        $response = $this->client()->post('/v3/clients/orders/cancel/', [
            'request_id' => $requestId,
            'cancel_remarks' => $remarks,
        ]);

        $this->assertHttpSuccess($response, 'cancelShipment');
        $json = $response->json() ?? [];

        $code = (int) ($json['responseCode'] ?? $response->status());
        if ($code !== 200) {
            $msg = (string) ($json['responseMsg'] ?? $json['message'] ?? 'Cancellation rejected by Shadowfax');
            Log::error('Shadowfax cancelShipment rejected', [
                'shipment_id' => $shipment->id,
                'awb_number' => $shipment->awb_number,
                'response' => $json,
            ]);
            throw new RuntimeException('Shadowfax cancellation failed: ' . $msg);
        }

        return DB::transaction(function () use ($shipment, $remarks, $json): Shipment {
            $shipment->refresh();
            $shipment->shipment_status = 'cancelled';
            $shipment->cancellation_reason = $remarks;
            $shipment->cancelled_at = now();
            $shipment->save();

            ShipmentTrackingHistory::create([
                'shipment_id' => $shipment->id,
                'event_code' => 'cancelled',
                'status_label' => 'Cancelled',
                'location' => '',
                'remarks' => $remarks,
                'event_timestamp' => now(),
                'raw_payload' => $json,
                'source' => 'api',
            ]);

            return $shipment->load('trackingHistories');
        });
    }

    /**
     * Generate or return cached shipping label URL (valid 2 days per Shadowfax docs).
     *
     * @return array<string, mixed>
     */
    public function getShippingLabel(Shipment $shipment, string $fileType = 'pdf'): array
    {
        $this->ensureConfigured();

        if (empty($shipment->awb_number)) {
            throw new RuntimeException('AWB number is required to generate a shipping label.');
        }

        $type = in_array(strtolower($fileType), ['pdf', 'prn'], true) ? strtolower($fileType) : 'pdf';

        if (
            $type === 'pdf'
            && ! empty($shipment->label_url)
            && $shipment->label_expires_at instanceof Carbon
            && $shipment->label_expires_at->isFuture()
        ) {
            return [
                'labelUrl' => $shipment->label_url,
                'fileType' => 'pdf',
                'expiresAt' => $shipment->label_expires_at->toISOString(),
                'cached' => true,
            ];
        }

        $response = $this->requestWithRetry(
            fn () => $this->client()->post('/client/generate_label/', [
                'awb_number' => $shipment->awb_number,
                'file_type' => $type,
            ]),
            'getShippingLabel'
        );

        $json = $response->json() ?? [];
        $labelUrl = $json['data']['label_url'] ?? null;

        if (($json['message'] ?? '') !== 'Success' || empty($labelUrl) || ! filter_var($labelUrl, FILTER_VALIDATE_URL)) {
            throw new RuntimeException('Unable to generate Shadowfax label: ' . ($json['message'] ?? 'Label unavailable'));
        }

        $expiresAt = now()->addDays(2);
        if ($type === 'pdf') {
            $shipment->label_url = $labelUrl;
            $shipment->label_expires_at = $expiresAt;
            $shipment->save();
        }

        return [
            'labelUrl' => $labelUrl,
            'fileType' => $type,
            'expiresAt' => $expiresAt->toISOString(),
            'cached' => false,
        ];
    }

    /**
     * Fetch Proof of Delivery (POD) details for a delivered/returned shipment.
     *
     * @return array<string, mixed>
     */
    public function getProofOfDelivery(Shipment $shipment): array
    {
        $this->ensureConfigured();

        if (empty($shipment->awb_number)) {
            throw new RuntimeException('AWB number is required to fetch Proof of Delivery.');
        }

        $response = $this->requestWithRetry(
            fn () => $this->client()->post('/v1/clients/pod_details/', [
                'awb_numbers' => [$shipment->awb_number],
            ]),
            'getProofOfDelivery'
        );

        $json = $response->json() ?? [];
        if (($json['message'] ?? '') !== 'Success') {
            throw new RuntimeException('Proof of Delivery unavailable: ' . ($json['message'] ?? 'Unknown error'));
        }

        $pod = $json['pod_details'][$shipment->awb_number] ?? null;
        if (! is_array($pod)) {
            return [
                'available' => false,
                'awbNumber' => $shipment->awb_number,
                'message' => 'Proof of Delivery is not yet available for this shipment.',
            ];
        }

        $signature = isset($pod['recipient_signature']) && filter_var($pod['recipient_signature'], FILTER_VALIDATE_URL)
            ? $pod['recipient_signature']
            : null;

        $sanitized = [
            'available' => true,
            'awbNumber' => $shipment->awb_number,
            'recipient' => $pod['recipient'] ?? null,
            'recipientName' => ($pod['recipient_name'] ?? '') !== 'None' ? ($pod['recipient_name'] ?? '') : '',
            'recipientContact' => ($pod['recipient_contact'] ?? '') !== 'None' ? ($pod['recipient_contact'] ?? '') : '',
            'recipientSignatureUrl' => $signature,
        ];

        $shipment->pod_payload = $sanitized;
        $shipment->save();

        return $sanitized;
    }

    public static function mapStatusLabel(string $statusId): string
    {
        $key = strtolower(trim($statusId));

        return self::STATUS_MAP[$key]['label'] ?? ucwords(str_replace('_', ' ', $key ?: 'pending'));
    }

    public static function mapOrderStatus(string $statusId): ?string
    {
        $key = strtolower(trim($statusId));

        return self::STATUS_MAP[$key]['order_status'] ?? null;
    }

    public static function statusRank(string $statusId): int
    {
        $key = strtolower(trim($statusId));

        return self::STATUS_MAP[$key]['rank'] ?? 0;
    }

    private function ensureConfigured(): void
    {
        if (! $this->isConfigured()) {
            throw new RuntimeException('Shadowfax API token is not configured in .env (SHADOWFAX_API_TOKEN).');
        }
    }

    private function client(): PendingRequest
    {
        $baseUrl = rtrim((string) config('services.shadowfax.base_url', 'https://dale.staging.shadowfax.in/api'), '/');
        $token = trim((string) config('services.shadowfax.api_token', ''));
        $timeout = max(3, (int) config('services.shadowfax.timeout', 15));

        return Http::baseUrl($baseUrl)
            ->timeout($timeout)
            ->acceptJson()
            ->asJson()
            ->withHeaders([
                'Authorization' => 'Token ' . $token,
            ]);
    }

    /**
     * Retry transient 5xx/connection failures for idempotent read/lookup calls only.
     *
     * @param  callable(): Response  $callback
     */
    private function requestWithRetry(callable $callback, string $operation): Response
    {
        $attempts = 0;
        $maxAttempts = 2;

        while (true) {
            $attempts++;
            try {
                $response = $callback();
                if ($response->serverError() && $attempts < $maxAttempts) {
                    usleep(150000);
                    continue;
                }

                $this->assertHttpSuccess($response, $operation);

                return $response;
            } catch (ConnectionException $e) {
                if ($attempts < $maxAttempts) {
                    usleep(150000);
                    continue;
                }
                Log::error("Shadowfax {$operation} connection failure", ['error' => $e->getMessage()]);
                throw new RuntimeException('Shadowfax service is currently unavailable. Please try again shortly.');
            }
        }
    }

    private function assertHttpSuccess(Response $response, string $operation): void
    {
        if ($response->successful()) {
            return;
        }

        $status = $response->status();
        $body = $response->json();
        $msg = is_array($body)
            ? (string) ($body['message'] ?? $body['detail'] ?? $body['error'] ?? '')
            : '';

        Log::error("Shadowfax {$operation} HTTP error", [
            'status' => $status,
            'message' => $msg,
        ]);

        if (in_array($status, [401, 403], true)) {
            throw new RuntimeException('Shadowfax authentication failed. Please verify SHADOWFAX_API_TOKEN.');
        }

        if ($status >= 500) {
            throw new RuntimeException('Shadowfax service is temporarily unavailable (HTTP ' . $status . ').');
        }

        throw new RuntimeException('Shadowfax API error (HTTP ' . $status . '): ' . ($msg !== '' ? $msg : 'Request rejected'));
    }

    /**
     * @param  array<string, mixed>  $pickupConfig
     * @param  array<string, mixed>  $options
     * @return array<string, mixed>
     */
    private function buildCreateOrderPayload(
        Order $order,
        string $clientOrderId,
        string $paymentMode,
        float $codAmount,
        float $weight,
        string $deliveryPincode,
        string $pickupPincode,
        array $pickupConfig,
        array $options
    ): array {
        $addr = $order->shipping_address ?? [];
        $customerPhone = $this->normalizeIndianPhone((string) ($addr['phone'] ?? ''));
        $pickupPhone = $this->normalizeIndianPhone((string) ($pickupConfig['contact'] ?? '9825014321'));

        $productValue = round(max(1.0, (float) ($order->total_amount > 0 ? $order->total_amount : $order->subtotal)), 2);

        $orderDetails = [
            'client_order_id' => $clientOrderId,
            'product_value' => $productValue,
            'payment_mode' => $paymentMode,
            'cod_amount' => $codAmount,
            'actual_weight' => $weight,
            'order_service' => (string) ($options['order_service'] ?? 'Regular'),
        ];

        if (! empty($options['eway_bill'])) {
            $orderDetails['eway_bill'] = (string) $options['eway_bill'];
        }
        if (! empty($options['gstin_number'])) {
            $orderDetails['gstin_number'] = (string) $options['gstin_number'];
        }

        $pickupType = (string) ($pickupConfig['type'] ?? 'seller');
        $pickupDetails = [
            'pickup_type' => $pickupType,
            'name' => (string) ($pickupConfig['name'] ?? 'Pure Desi'),
            'contact' => $pickupPhone,
            'address_line_1' => (string) ($pickupConfig['address_line_1'] ?? '104 MG Road'),
            'city' => strtoupper((string) ($pickupConfig['city'] ?? 'Indore')),
            'pincode' => (int) $pickupPincode,
        ];

        $returnDetails = [
            'return_type' => $pickupType === 'warehouse' ? 'origin' : 'seller',
            'name' => $pickupDetails['name'],
            'contact' => $pickupPhone,
            'address_line_1' => $pickupDetails['address_line_1'],
            'city' => $pickupDetails['city'],
            'pincode' => (int) $pickupPincode,
        ];

        $productDetails = [];
        foreach (($order->items ?? []) as $idx => $item) {
            $qty = max(1, (int) ($item['qty'] ?? 1));
            $unitPrice = (float) ($item['price'] ?? 0);
            $skuBase = preg_replace('/\s+/', '-', sprintf('%s-%s', $item['productId'] ?? 'GHEE', $item['size'] ?? 'JAR'));

            $productDetails[] = [
                'sku_name' => sprintf('%s (%s) x %d', $item['name'] ?? 'Pure Desi A2 Ghee', $item['size'] ?? '250 ml', $qty),
                'sku_id' => strtoupper((string) $skuBase) . '-' . ($idx + 1),
                'price' => round($unitPrice * $qty, 2),
                'category' => 'Food & Grocery',
            ];
        }

        if (count($productDetails) === 0) {
            $productDetails[] = [
                'sku_name' => 'Pure Desi A2 Bilona Ghee',
                'sku_id' => 'PUREDESI-GHEE-1',
                'price' => $productValue,
                'category' => 'Food & Grocery',
            ];
        }

        return [
            'order_details' => $orderDetails,
            'customer_details' => [
                'name' => trim((string) ($addr['fullName'] ?? 'Pure Desi Customer')),
                'contact' => $customerPhone,
                'address_line_1' => trim((string) ($addr['addressLine'] ?? ($addr['address'] ?? 'Address'))),
                'city' => strtoupper(trim((string) ($addr['city'] ?? 'Indore'))),
                'state' => trim((string) ($addr['state'] ?? '')),
                'pincode' => (int) $deliveryPincode,
            ],
            'pickup_details' => $pickupDetails,
            'return_details' => $returnDetails,
            'product_details' => $productDetails,
        ];
    }

    private function calculateOrderWeight(Order $order, mixed $overrideWeight = null): float
    {
        if (is_numeric($overrideWeight) && (float) $overrideWeight > 0) {
            return round((float) $overrideWeight, 2);
        }

        $totalWeight = 0.0;
        foreach (($order->items ?? []) as $item) {
            $qty = max(1, (int) ($item['qty'] ?? 1));
            $totalWeight += $qty * 0.6;
        }

        return round(max(0.5, $totalWeight), 2);
    }

    private function normalizeIndianPhone(string $phone): string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?: '9825014321';
        if (strlen($digits) > 10) {
            $digits = substr($digits, -10);
        }

        return str_pad($digits, 10, '9', STR_PAD_LEFT);
    }

    /**
     * @param  array<string, mixed>  $rawPayload
     * @param  array<string, mixed>  $orderDetails
     * @param  array<int, array<string, mixed>>  $trackingDetails
     */
    private function syncTrackingDataToShipment(
        Shipment $shipment,
        array $rawPayload,
        array $orderDetails,
        array $trackingDetails
    ): void {
        DB::transaction(function () use ($shipment, $rawPayload, $orderDetails, $trackingDetails): void {
            $latestStatus = strtolower((string) ($orderDetails['status'] ?? $shipment->shipment_status));
            $shipment->tracking_payload = $rawPayload;

            if ($latestStatus !== '' && self::statusRank($latestStatus) >= self::statusRank($shipment->shipment_status)) {
                $shipment->shipment_status = $latestStatus;
                if ($latestStatus === 'delivered' && $shipment->delivered_at === null) {
                    $shipment->delivered_at = now();
                }
                if (in_array($latestStatus, ['cancelled', 'cancelled_by_customer'], true) && $shipment->cancelled_at === null) {
                    $shipment->cancelled_at = now();
                }
            }

            $shipment->save();

            if ($latestStatus === 'delivered' && $shipment->order && $shipment->order->order_status !== 'delivered' && $shipment->order->order_status !== 'cancelled') {
                $ord = $shipment->order;
                $ord->order_status = 'delivered';
                $ord->delivered_at = $ord->delivered_at ?? now();
                if (strtolower((string) $ord->payment_method) === 'cod') {
                    $ord->payment_status = 'paid';
                }
                $ord->save();
                event(new OrderDelivered($ord));
            }

            foreach ($trackingDetails as $ev) {
                $code = strtolower((string) ($ev['status_id'] ?? 'update'));
                $ts = ! empty($ev['created']) ? Carbon::parse($ev['created']) : null;

                $exists = ShipmentTrackingHistory::query()
                    ->where('shipment_id', $shipment->id)
                    ->where('event_code', $code)
                    ->when($ts !== null, fn ($q) => $q->where('event_timestamp', $ts))
                    ->exists();

                if (! $exists) {
                    ShipmentTrackingHistory::create([
                        'shipment_id' => $shipment->id,
                        'event_code' => $code,
                        'status_label' => (string) ($ev['status'] ?? self::mapStatusLabel($code)),
                        'location' => (string) ($ev['location'] ?? ''),
                        'remarks' => (string) ($ev['remarks'] ?? ''),
                        'event_timestamp' => $ts ?? now(),
                        'raw_payload' => $ev,
                        'source' => 'api',
                    ]);
                }
            }
        });
    }
}
