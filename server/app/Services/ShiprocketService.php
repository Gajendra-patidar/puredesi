<?php

namespace App\Services;

use App\Models\Order;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class ShiprocketService
{
    private const BASE_URL = 'https://apiv2.shiprocket.in/v1/external';

    public function isConfigured(): bool
    {
        return (string) config('puredesi.shiprocket.email', '') !== ''
            && (string) config('puredesi.shiprocket.password', '') !== '';
    }

    /**
     * Return Shiprocket connection status, configured email, and pickup locations.
     *
     * @return array<string, mixed>
     */
    public function getStatus(): array
    {
        $email = (string) config('puredesi.shiprocket.email', '');
        $pickupLocation = (string) config('puredesi.shiprocket.pickup_location', 'Primary');

        if (! $this->isConfigured()) {
            return [
                'configured' => false,
                'mode' => 'sandbox',
                'email' => '',
                'pickupLocation' => $pickupLocation,
                'pickupLocations' => [],
                'connected' => false,
                'message' => 'Shiprocket credentials not configured in .env (running in sandbox mode).',
            ];
        }

        try {
            $token = $this->getToken(forceRefresh: true);
            $pickupRes = Http::withToken($token)->get(self::BASE_URL . '/settings/company/pickup');
            $locations = [];
            if ($pickupRes->successful()) {
                $raw = $pickupRes->json('data.shipping_address') ?? [];
                foreach ($raw as $addr) {
                    $locations[] = [
                        'id' => $addr['id'] ?? null,
                        'pickupLocation' => $addr['pickup_location'] ?? '',
                        'city' => $addr['city'] ?? '',
                        'state' => $addr['state'] ?? '',
                        'pinCode' => $addr['pin_code'] ?? '',
                        'phone' => $addr['phone'] ?? '',
                    ];
                }
            }

            return [
                'configured' => true,
                'mode' => 'live',
                'email' => $email,
                'pickupLocation' => $pickupLocation,
                'pickupLocations' => $locations,
                'connected' => true,
                'message' => 'Connected to Shiprocket Live API.',
            ];
        } catch (\Throwable $e) {
            return [
                'configured' => true,
                'mode' => 'live',
                'email' => $email,
                'pickupLocation' => $pickupLocation,
                'pickupLocations' => [],
                'connected' => false,
                'message' => $e->getMessage(),
            ];
        }
    }

    /**
     * Attempt to create a Shiprocket shipment and update the order without failing checkout.
     */
    public function syncOrderSafely(Order $order, string $pendingPrefix = 'Pending Shiprocket sync'): void
    {
        try {
            $srInfo = $this->createShipment($order);
            $order->shiprocket_info = $srInfo;
            $order->order_status = 'shipped';
        } catch (\Throwable $e) {
            $order->shiprocket_info = [
                'synced' => false,
                'statusText' => "{$pendingPrefix}: {$e->getMessage()}",
            ];
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function createShipment(Order $order): array
    {
        if (! $this->isConfigured()) {
            $mockShipmentId = 'SR-SHP-' . random_int(100000, 999999);
            $mockAwb = 'PD' . random_int(100000000, 999999999);

            return [
                'synced' => true,
                'shiprocketOrderId' => 'SR-ORD-' . $order->order_number,
                'shipmentId' => $mockShipmentId,
                'awbCode' => $mockAwb,
                'courierName' => 'Delhivery Surface (Sandbox)',
                'trackingUrl' => "https://shiprocket.co/tracking/{$mockAwb}",
                'statusText' => 'Pickup Scheduled (Sandbox)',
                'mode' => 'sandbox',
            ];
        }

        $token = $this->getToken();
        $address = $order->shipping_address ?? [];
        $nameParts = explode(' ', trim((string) ($address['fullName'] ?? 'Pure Desi Customer')));
        $firstName = array_shift($nameParts) ?: 'Pure';
        $lastName = count($nameParts) > 0 ? implode(' ', $nameParts) : 'Customer';

        $phoneDigits = preg_replace('/\D+/', '', (string) ($address['phone'] ?? '')) ?: '9825014321';
        if (strlen($phoneDigits) > 10) {
            $phoneDigits = substr($phoneDigits, -10);
        }
        $pincodeDigits = preg_replace('/\D+/', '', (string) ($address['pincode'] ?? '')) ?: '452001';
        $pickupLocation = $this->resolvePickupLocation($token);

        $items = $order->items ?? [];
        $totalWeight = 0.0;
        $orderItems = [];
        foreach ($items as $item) {
            $qty = max(1, (int) ($item['qty'] ?? 1));
            $totalWeight += $qty * 0.6;
            $orderItems[] = [
                'name' => sprintf('%s (%s)', $item['name'] ?? 'Pure Desi Ghee', $item['size'] ?? '250 ml'),
                'sku' => preg_replace('/\s+/', '-', sprintf('%s-%s', $item['productId'] ?? 'ghee', $item['size'] ?? '250ml')),
                'units' => $qty,
                'selling_price' => (float) ($item['price'] ?? 0),
            ];
        }

        $payload = [
            'order_id' => $order->order_number,
            'order_date' => now()->format('Y-m-d H:i'),
            'pickup_location' => $pickupLocation,
            'billing_customer_name' => $firstName,
            'billing_last_name' => $lastName,
            'billing_address' => trim((string) ($address['addressLine'] ?? '')) ?: '104 MG Road',
            'billing_city' => trim((string) ($address['city'] ?? '')) ?: 'Indore',
            'billing_pincode' => $pincodeDigits,
            'billing_state' => trim((string) ($address['state'] ?? '')) ?: 'Madhya Pradesh',
            'billing_country' => 'India',
            'billing_email' => trim((string) ($address['email'] ?? '')) ?: 'info@pure-desi.com',
            'billing_phone' => $phoneDigits,
            'shipping_is_billing' => true,
            'order_items' => $orderItems,
            'payment_method' => $order->payment_method === 'cod' ? 'COD' : 'Prepaid',
            'shipping_charges' => (float) ($order->shipping_fee ?? 0),
            'sub_total' => (float) ($order->subtotal > 0 ? $order->subtotal : $order->total_amount),
            'length' => 18,
            'breadth' => 14,
            'height' => 14,
            'weight' => max(0.5, $totalWeight),
        ];

        $createResponse = Http::withToken($token)
            ->post(self::BASE_URL . '/orders/create/adhoc', $payload);

        if ($createResponse->status() === 401) {
            $token = $this->getToken(forceRefresh: true);
            $createResponse = Http::withToken($token)
                ->post(self::BASE_URL . '/orders/create/adhoc', $payload);
        }

        if ($createResponse->failed()) {
            $errJson = $createResponse->json();
            $errMsg = is_array($errJson) && ! empty($errJson['message'])
                ? (string) $errJson['message']
                : $createResponse->body();
            if (is_array($errJson) && ! empty($errJson['errors'])) {
                $errMsg .= ' — ' . json_encode($errJson['errors']);
            }
            throw new RuntimeException('Shiprocket error: ' . $errMsg);
        }

        $created = $createResponse->json() ?? [];
        if (empty($created['order_id']) && empty($created['shipment_id'])) {
            throw new RuntimeException('Shiprocket error: ' . ($created['message'] ?? $createResponse->body()));
        }
        $awbCode = (string) ($created['awb_code'] ?? '');
        $courierName = (string) ($created['courier_name'] ?? 'Shiprocket Assigned Courier');

        if (! empty($created['shipment_id']) && $awbCode === '') {
            try {
                $awbResponse = Http::withToken($token)->post(self::BASE_URL . '/courier/assign/awb', [
                    'shipment_id' => $created['shipment_id'],
                ]);
                if ($awbResponse->successful()) {
                    $awbData = $awbResponse->json('response.data') ?? [];
                    $awbCode = (string) ($awbData['awb_code'] ?? '');
                    $courierName = (string) ($awbData['courier_name'] ?? $courierName);
                }
            } catch (\Throwable) {
                // AWB can be assigned later from Admin panel
            }
        }

        return [
            'synced' => true,
            'shiprocketOrderId' => (string) ($created['order_id'] ?? ''),
            'shipmentId' => (string) ($created['shipment_id'] ?? ''),
            'awbCode' => $awbCode,
            'courierName' => $courierName,
            'trackingUrl' => $awbCode !== '' ? "https://shiprocket.co/tracking/{$awbCode}" : '',
            'statusText' => $awbCode !== '' ? 'AWB Generated • Ready for Pickup' : 'Order Created in Shiprocket',
            'mode' => 'live',
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function postWithTokenRetry(string $endpoint, array $payload): \Illuminate\Http\Client\Response
    {
        $token = $this->getToken();
        $res = Http::withToken($token)->post(self::BASE_URL . $endpoint, $payload);

        if ($res->status() === 401) {
            $token = $this->getToken(forceRefresh: true);
            $res = Http::withToken($token)->post(self::BASE_URL . $endpoint, $payload);
        }

        return $res;
    }

    private function extractErrorMessage(\Illuminate\Http\Client\Response $res, string $prefix): string
    {
        $json = $res->json();
        $msg = is_array($json) && ! empty($json['message'])
            ? (string) $json['message']
            : $res->body();

        if (is_array($json) && ! empty($json['errors'])) {
            $msg .= ' — ' . json_encode($json['errors']);
        }

        return "{$prefix}: {$msg}";
    }

    /**
     * @return array<string, mixed>
     */
    public function assignAwb(Order $order): array
    {
        $sr = $order->shiprocket_info ?? [];
        $shipmentId = (string) ($sr['shipmentId'] ?? '');
        if ($shipmentId === '') {
            throw new RuntimeException('Create Shiprocket shipment first before assigning AWB.');
        }

        if (! $this->isConfigured()) {
            $mockAwb = 'PD' . random_int(100000000, 999999999);
            $sr['awbCode'] = $mockAwb;
            $sr['courierName'] = 'Delhivery Surface (Sandbox)';
            $sr['trackingUrl'] = "https://shiprocket.co/tracking/{$mockAwb}";
            $sr['statusText'] = 'AWB Generated (Sandbox)';

            return $sr;
        }

        $res = $this->postWithTokenRetry('/courier/assign/awb', [
            'shipment_id' => $shipmentId,
        ]);

        if ($res->failed()) {
            throw new RuntimeException($this->extractErrorMessage($res, 'AWB assignment failed'));
        }

        $awbData = $res->json('response.data') ?? [];
        $awbCode = (string) ($awbData['awb_code'] ?? '');
        if ($awbCode === '') {
            throw new RuntimeException('Shiprocket did not return an AWB code: ' . ($res->json('message') ?? $res->body()));
        }

        $sr['awbCode'] = $awbCode;
        $sr['courierName'] = (string) ($awbData['courier_name'] ?? ($sr['courierName'] ?? 'Shiprocket Courier'));
        $sr['trackingUrl'] = "https://shiprocket.co/tracking/{$awbCode}";
        $sr['statusText'] = 'AWB Generated • Ready for Pickup';

        return $sr;
    }

    /**
     * @return array<string, mixed>
     */
    public function requestPickup(Order $order): array
    {
        $sr = $order->shiprocket_info ?? [];
        $shipmentId = (string) ($sr['shipmentId'] ?? '');
        if ($shipmentId === '') {
            throw new RuntimeException('Shipment ID missing. Sync order with Shiprocket first.');
        }

        if (! $this->isConfigured()) {
            $sr['pickupScheduled'] = true;
            $sr['statusText'] = 'Pickup Scheduled (Sandbox)';

            return $sr;
        }

        if (empty($sr['awbCode'])) {
            $sr = $this->assignAwb($order);
            $order->shiprocket_info = $sr;
        }

        $res = $this->postWithTokenRetry('/courier/generate/pickup', [
            'shipment_id' => [$shipmentId],
        ]);

        if ($res->failed()) {
            $bodyLower = strtolower($res->body());
            if (str_contains($bodyLower, 'already') && str_contains($bodyLower, 'pickup')) {
                $sr['pickupScheduled'] = true;
                $sr['statusText'] = 'Pickup Already Scheduled with Courier';

                return $sr;
            }
            throw new RuntimeException($this->extractErrorMessage($res, 'Pickup request failed'));
        }

        $sr['pickupScheduled'] = true;
        $sr['statusText'] = 'Pickup Scheduled with Courier';

        return $sr;
    }

    public function generateLabel(Order $order): string
    {
        $sr = $order->shiprocket_info ?? [];
        $shipmentId = (string) ($sr['shipmentId'] ?? '');
        if ($shipmentId === '') {
            throw new RuntimeException('Shipment ID missing. Sync order with Shiprocket first.');
        }

        if (! $this->isConfigured()) {
            return "https://shiprocket.co/tracking/" . ($sr['awbCode'] ?? $order->order_number);
        }

        if (empty($sr['awbCode'])) {
            $sr = $this->assignAwb($order);
            $order->shiprocket_info = $sr;
        }

        $res = $this->postWithTokenRetry('/courier/generate/label', [
            'shipment_id' => [$shipmentId],
        ]);

        if ($res->failed()) {
            throw new RuntimeException($this->extractErrorMessage($res, 'Label generation failed'));
        }

        $url = (string) ($res->json('label_url') ?? '');
        if ($url === '') {
            throw new RuntimeException('Shiprocket label URL not returned: ' . ($res->json('message') ?? $res->body()));
        }

        return $url;
    }

    public function generateInvoice(Order $order): string
    {
        $sr = $order->shiprocket_info ?? [];
        $srOrderId = (string) ($sr['shiprocketOrderId'] ?? '');
        if ($srOrderId === '') {
            throw new RuntimeException('Shiprocket Order ID missing. Sync order with Shiprocket first.');
        }

        if (! $this->isConfigured()) {
            return "https://shiprocket.co/tracking/" . ($sr['awbCode'] ?? $order->order_number);
        }

        $res = $this->postWithTokenRetry('/orders/print/invoice', [
            'ids' => [$srOrderId],
        ]);

        if ($res->failed()) {
            throw new RuntimeException($this->extractErrorMessage($res, 'Invoice generation failed'));
        }

        $url = (string) ($res->json('invoice_url') ?? '');
        if ($url === '') {
            throw new RuntimeException('Shiprocket invoice URL not returned: ' . ($res->json('message') ?? $res->body()));
        }

        return $url;
    }

    /**
     * @return array<string, mixed>
     */
    public function cancelShipment(Order $order): array
    {
        $sr = $order->shiprocket_info ?? [];
        $srOrderId = (string) ($sr['shiprocketOrderId'] ?? '');

        if ($this->isConfigured() && $srOrderId !== '') {
            $res = $this->postWithTokenRetry('/orders/cancel', [
                'ids' => [$srOrderId],
            ]);

            if ($res->failed()) {
                throw new RuntimeException($this->extractErrorMessage($res, 'Shiprocket cancellation failed'));
            }
        }

        $sr['synced'] = false;
        $sr['statusText'] = 'Cancelled in Shiprocket';

        return $sr;
    }

    /**
     * @return array<string, mixed>
     */
    public function checkServiceability(string $pickupPincode, string $deliveryPincode, float $weight = 0.5): array
    {
        if (! $this->isConfigured()) {
            return [
                'serviceable' => true,
                'mode' => 'sandbox',
                'couriers' => [
                    ['name' => 'Delhivery Surface (Sandbox)', 'rate' => 79, 'etd' => '3-5 Days'],
                ],
            ];
        }

        $token = $this->getToken();
        $res = Http::withToken($token)->get(self::BASE_URL . '/courier/serviceability/', [
            'pickup_postcode' => $pickupPincode,
            'delivery_postcode' => $deliveryPincode,
            'weight' => max(0.5, $weight),
            'cod' => 0,
        ]);

        if ($res->failed()) {
            throw new RuntimeException('Serviceability check failed: ' . $res->body());
        }

        $couriers = [];
        foreach (($res->json('data.available_courier_companies') ?? []) as $c) {
            $couriers[] = [
                'id' => $c['courier_company_id'] ?? null,
                'name' => $c['courier_name'] ?? 'Courier',
                'rate' => $c['rate'] ?? 0,
                'etd' => $c['etd'] ?? '',
            ];
        }

        return [
            'serviceable' => count($couriers) > 0,
            'mode' => 'live',
            'couriers' => array_slice($couriers, 0, 6),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function trackAwb(?string $awbCode): array
    {
        if (! $this->isConfigured() || empty($awbCode) || str_starts_with($awbCode, 'PD')) {
            return [
                'awbCode' => $awbCode,
                'currentStatus' => 'In Transit — Bilona Glass-Safe Parcel',
                'mode' => 'sandbox',
            ];
        }

        $token = $this->getToken();
        $response = Http::withToken($token)
            ->get(self::BASE_URL . "/courier/track/awb/{$awbCode}");

        if ($response->failed()) {
            throw new RuntimeException('Shiprocket tracking failed: ' . $response->body());
        }

        return array_merge($response->json() ?? [], ['mode' => 'live']);
    }

    private function resolvePickupLocation(string $token): string
    {
        $configured = trim((string) config('puredesi.shiprocket.pickup_location', 'Primary'));

        try {
            $locations = StoreCache::store()->remember('puredesi_shiprocket_pickups', now()->addMinutes(30), function () use ($token): array {
                $res = Http::withToken($token)->get(self::BASE_URL . '/settings/company/pickup');
                if ($res->failed()) {
                    return [];
                }

                return array_values(array_filter(array_map(
                    fn ($a) => (string) ($a['pickup_location'] ?? ''),
                    $res->json('data.shipping_address') ?? []
                )));
            });

            if (count($locations) > 0) {
                foreach ($locations as $loc) {
                    if (strcasecmp($loc, $configured) === 0) {
                        return $loc;
                    }
                }

                return $locations[0];
            }
        } catch (\Throwable) {
            // Fall back to configured pickup location
        }

        return $configured !== '' ? $configured : 'Primary';
    }

    private function getToken(bool $forceRefresh = false): string
    {
        if ($forceRefresh) {
            StoreCache::store()->forget('puredesi_shiprocket_token');
        }

        return StoreCache::store()->remember('puredesi_shiprocket_token', now()->addHours(24), function (): string {
            $response = Http::post(self::BASE_URL . '/auth/login', [
                'email' => (string) config('puredesi.shiprocket.email'),
                'password' => (string) config('puredesi.shiprocket.password'),
            ]);

            if ($response->failed() || empty($response->json('token'))) {
                throw new RuntimeException('Shiprocket authentication failed: ' . $response->body());
            }

            return (string) $response->json('token');
        });
    }
}
