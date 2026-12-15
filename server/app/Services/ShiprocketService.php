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

        $items = $order->items ?? [];
        $totalWeight = 0.0;
        $orderItems = [];
        foreach ($items as $item) {
            $qty = (int) ($item['qty'] ?? 1);
            $totalWeight += $qty * 0.6;
            $orderItems[] = [
                'name' => sprintf('%s (%s)', $item['name'] ?? '', $item['size'] ?? ''),
                'sku' => preg_replace('/\s+/', '-', sprintf('%s-%s', $item['productId'] ?? '', $item['size'] ?? '')),
                'units' => $qty,
                'selling_price' => $item['price'] ?? 0,
            ];
        }

        $payload = [
            'order_id' => $order->order_number,
            'order_date' => now()->format('Y-m-d H:i'),
            'pickup_location' => (string) config('puredesi.shiprocket.pickup_location', 'Primary'),
            'billing_customer_name' => $firstName,
            'billing_last_name' => $lastName,
            'billing_address' => $address['addressLine'] ?? '',
            'billing_city' => $address['city'] ?? '',
            'billing_pincode' => $address['pincode'] ?? '',
            'billing_state' => $address['state'] ?? '',
            'billing_country' => 'India',
            'billing_email' => $address['email'] ?? '',
            'billing_phone' => $address['phone'] ?? '',
            'shipping_is_billing' => true,
            'order_items' => $orderItems,
            'payment_method' => $order->payment_method === 'cod' ? 'COD' : 'Prepaid',
            'sub_total' => (float) $order->total_amount,
            'length' => 18,
            'breadth' => 14,
            'height' => 14,
            'weight' => max(0.5, $totalWeight),
        ];

        $createResponse = Http::withToken($token)
            ->post(self::BASE_URL . '/orders/create/adhoc', $payload);

        if ($createResponse->failed()) {
            throw new RuntimeException('Shiprocket order creation failed: ' . $createResponse->body());
        }

        $created = $createResponse->json() ?? [];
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
                // AWB can be assigned later from Shiprocket / Admin panel if courier rate is pending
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

    private function getToken(): string
    {
        return Cache::remember('puredesi_shiprocket_token', now()->addHours(24), function (): string {
            $response = Http::post(self::BASE_URL . '/auth/login', [
                'email' => (string) config('puredesi.shiprocket.email'),
                'password' => (string) config('puredesi.shiprocket.password'),
            ]);

            if ($response->failed() || empty($response->json('token'))) {
                throw new RuntimeException('Shiprocket authentication failed');
            }

            return (string) $response->json('token');
        });
    }
}
