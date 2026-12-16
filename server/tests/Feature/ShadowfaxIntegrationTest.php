<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\ShadowfaxWebhookEvent;
use App\Models\Shipment;
use App\Models\User;
use App\Services\JwtService;
use Database\Seeders\PureDesiSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ShadowfaxIntegrationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(PureDesiSeeder::class);

        config([
            'services.shadowfax.env' => 'staging',
            'services.shadowfax.base_url' => 'https://dale.staging.shadowfax.in/api',
            'services.shadowfax.api_token' => 'test_sfx_api_token_123',
            'services.shadowfax.webhook_token' => 'test_sfx_webhook_secret',
            'services.shadowfax.pickup.pincode' => '452001',
        ]);

        Cache::flush();
    }

    private function adminHeaders(): array
    {
        $response = $this->postJson('/api/auth/login', [
            'email' => 'admin@puredesi.in',
            'password' => 'PureDesi@2026',
        ]);

        return ['Authorization' => 'Bearer ' . $response->json('token')];
    }

    private function makeOrder(array $overrides = []): Order
    {
        return Order::create(array_merge([
            'order_number' => Order::generateOrderNumber(),
            'items' => [
                [
                    'productId' => 'a2-gir-cow-ghee',
                    'name' => 'A2 Gir Cow Cultured Bilona Ghee',
                    'size' => '500 ml',
                    'price' => 1190,
                    'qty' => 1,
                ],
            ],
            'shipping_address' => [
                'fullName' => 'Rahul Sharma',
                'email' => 'rahul@example.com',
                'phone' => '9876543210',
                'addressLine' => '42 MG Road, Koramangala',
                'city' => 'Bangalore',
                'state' => 'Karnataka',
                'pincode' => '560034',
            ],
            'subtotal' => 1190,
            'shipping_fee' => 0,
            'total_amount' => 1190,
            'payment_method' => 'razorpay',
            'payment_status' => 'paid',
            'order_status' => 'packed',
        ], $overrides));
    }

    public function test_shadowfax_authentication_failure_is_handled_gracefully(): void
    {
        Http::fake([
            'dale.staging.shadowfax.in/api/v1/clients/serviceability/*' => Http::response(['detail' => 'Invalid token'], 401),
        ]);

        $this->postJson('/api/admin/shadowfax/serviceability', [
            'deliveryPincode' => '560034',
        ], $this->adminHeaders())
            ->assertStatus(422)
            ->assertJsonFragment(['message' => 'Shadowfax authentication failed. Please verify SHADOWFAX_API_TOKEN.']);
    }

    public function test_pincode_serviceability_valid_unavailable_and_cached(): void
    {
        Http::fake([
            'dale.staging.shadowfax.in/api/v1/clients/serviceability/*service=customer_delivery*pincodes=560034*' => Http::response([
                ['code' => 560034, 'services' => ['Regular', 'Surface']],
            ], 200),
            'dale.staging.shadowfax.in/api/v1/clients/serviceability/*service=seller_pickup*pincodes=452001*' => Http::response([
                ['code' => 452001, 'services' => ['Regular']],
            ], 200),
            'dale.staging.shadowfax.in/api/v1/clients/serviceability/*service=customer_delivery*pincodes=999999*' => Http::response([], 200),
        ]);

        // Invalid pincode rejected
        $this->getJson('/api/shipping/shadowfax/serviceability?pincode=123')
            ->assertStatus(422);

        // Serviceable pincode
        $this->getJson('/api/shipping/shadowfax/serviceability?pincode=560034')
            ->assertOk()
            ->assertJson([
                'serviceable' => true,
                'pincode' => '560034',
                'message' => 'Great! Shadowfax delivery is available at your location.',
            ]);

        // Second call uses cache (no extra HTTP calls)
        $this->getJson('/api/shipping/shadowfax/serviceability?pincode=560034')
            ->assertOk()
            ->assertJsonPath('serviceable', true);

        Http::assertSentCount(2);

        // Unavailable pincode
        $this->getJson('/api/shipping/shadowfax/serviceability?pincode=999999')
            ->assertOk()
            ->assertJson([
                'serviceable' => false,
                'pincode' => '999999',
                'message' => 'Sorry, delivery through our shipping partner is currently unavailable at this pincode.',
            ]);
    }

    public function test_shipping_rate_calculation_and_missing_rate_card(): void
    {
        Http::fake([
            'dale.staging.shadowfax.in/api/v1/clients/rate_calculator/' => Http::sequence()
                ->push([
                    'message' => 'Success',
                    'zone' => 'E',
                    'shipping_rate' => '69.00',
                    'gst' => '12.42',
                ], 200)
                ->push([
                    'message' => 'Rate not available for this origin and destination',
                    'zone' => null,
                    'shipping_rate' => null,
                    'gst' => null,
                ], 200),
        ]);

        $headers = $this->adminHeaders();

        $this->postJson('/api/admin/shadowfax/rate-calculator', [
            'originPincode' => '452001',
            'destinationPincode' => '560034',
            'weight' => 1.5,
        ], $headers)
            ->assertOk()
            ->assertJson([
                'available' => true,
                'zone' => 'E',
                'shippingRate' => 69.0,
                'gst' => 12.42,
                'totalCourierCharge' => 81.42,
            ]);

        $this->postJson('/api/admin/shadowfax/rate-calculator', [
            'originPincode' => '452001',
            'destinationPincode' => '799001',
            'weight' => 1.0,
        ], $headers)
            ->assertOk()
            ->assertJson([
                'available' => false,
                'shippingRate' => null,
                'totalCourierCharge' => null,
            ]);
    }

    public function test_prepaid_shipment_creation_blocks_unpaid_and_prevents_duplicates(): void
    {
        $unpaidOrder = $this->makeOrder(['payment_status' => 'pending']);
        $paidOrder = $this->makeOrder(['payment_status' => 'paid']);

        $headers = $this->adminHeaders();

        // Unpaid prepaid order cannot be shipped
        $this->postJson("/api/admin/orders/{$unpaidOrder->id}/shadowfax/shipment", [], $headers)
            ->assertStatus(422);

        Http::fake([
            'dale.staging.shadowfax.in/api/v1/clients/serviceability/*service=customer_delivery*' => Http::response([
                ['code' => 560034, 'services' => ['Regular']],
            ], 200),
            'dale.staging.shadowfax.in/api/v1/clients/serviceability/*service=seller_pickup*' => Http::response([
                ['code' => 452001, 'services' => ['Regular']],
            ], 200),
            'dale.staging.shadowfax.in/api/v1/clients/rate_calculator/' => Http::response([
                'message' => 'Success',
                'zone' => 'C',
                'shipping_rate' => '55.00',
                'gst' => '9.90',
            ], 200),
            'dale.staging.shadowfax.in/api/v3/clients/orders/' => Http::response([
                'message' => 'Success',
                'data' => [
                    'id' => 123456,
                    'client_order_id' => $paidOrder->order_number,
                    'awb_number' => 'SF1234567890',
                    'payment_mode' => 'prepaid',
                    'cod_amount' => 0,
                    'status' => 'new',
                    'status_display' => 'New',
                    'promised_delivery_date' => '2026-12-20T18:30:00Z',
                ],
                'errors' => null,
            ], 200),
        ]);

        $res = $this->postJson("/api/admin/orders/{$paidOrder->id}/shadowfax/shipment", [], $headers)
            ->assertStatus(201)
            ->assertJsonPath('shipment.awbNumber', 'SF1234567890')
            ->assertJsonPath('shipment.paymentMode', 'prepaid')
            ->assertJsonPath('shipment.codAmount', 0)
            ->assertJsonPath('shipment.shippingCharge', 64.9)
            ->assertJsonPath('order.orderStatus', 'shipped');

        $this->assertDatabaseHas('shipments', [
            'order_id' => $paidOrder->id,
            'courier' => 'shadowfax',
            'awb_number' => 'SF1234567890',
            'payment_mode' => 'prepaid',
            'cod_amount' => 0,
        ]);

        // Duplicate booking attempt blocked
        $this->postJson("/api/admin/orders/{$paidOrder->id}/shadowfax/shipment", [], $headers)
            ->assertStatus(422);

        Http::assertSent(fn ($req) => str_contains($req->url(), '/v3/clients/orders/')
            && $req['order_details']['payment_mode'] === 'prepaid'
            && $req['order_details']['cod_amount'] == 0);
    }

    public function test_cod_shipment_creation_passes_correct_cod_amount(): void
    {
        $codOrder = $this->makeOrder([
            'payment_method' => 'cod',
            'payment_status' => 'pending',
            'subtotal' => 625,
            'shipping_fee' => 79,
            'total_amount' => 704,
        ]);

        Http::fake([
            'dale.staging.shadowfax.in/api/v1/clients/serviceability/*' => Http::response([
                ['code' => 560034, 'services' => ['Regular']],
                ['code' => 452001, 'services' => ['Regular']],
            ], 200),
            'dale.staging.shadowfax.in/api/v1/clients/rate_calculator/' => Http::response([
                'message' => 'Rate not available',
                'zone' => null,
                'shipping_rate' => null,
                'gst' => null,
            ], 200),
            'dale.staging.shadowfax.in/api/v3/clients/orders/' => Http::response([
                'message' => 'Success',
                'data' => [
                    'id' => 987654,
                    'client_order_id' => $codOrder->order_number,
                    'awb_number' => 'SF9988776655',
                    'payment_mode' => 'cod',
                    'cod_amount' => 704,
                    'status' => 'new',
                    'status_display' => 'New',
                ],
                'errors' => null,
            ], 200),
        ]);

        $this->postJson("/api/admin/orders/{$codOrder->id}/shadowfax/shipment", [], $this->adminHeaders())
            ->assertStatus(201)
            ->assertJsonPath('shipment.paymentMode', 'cod')
            ->assertJsonPath('shipment.codAmount', 704);

        Http::assertSent(fn ($req) => str_contains($req->url(), '/v3/clients/orders/')
            && $req['order_details']['payment_mode'] === 'cod'
            && $req['order_details']['cod_amount'] == 704);
    }

    public function test_invalid_shipment_rejection_and_api_timeout_do_not_mark_order_shipped(): void
    {
        $order = $this->makeOrder(['order_status' => 'packed']);
        $headers = $this->adminHeaders();

        // Shadowfax HTTP 200 Failure rejection
        Http::fake([
            'dale.staging.shadowfax.in/api/v1/clients/serviceability/*' => Http::response([
                ['code' => 560034, 'services' => ['Regular']],
                ['code' => 452001, 'services' => ['Regular']],
            ], 200),
            'dale.staging.shadowfax.in/api/v1/clients/rate_calculator/' => Http::response([
                'message' => 'Rate not available',
                'shipping_rate' => null,
            ], 200),
            'dale.staging.shadowfax.in/api/v3/clients/orders/' => Http::response([
                'message' => 'Failure',
                'errors' => ['customer_details' => ['Invalid phone number']],
            ], 200),
        ]);

        $this->postJson("/api/admin/orders/{$order->id}/shadowfax/shipment", [], $headers)
            ->assertStatus(422);

        $this->assertEquals('packed', $order->fresh()->order_status);
        $this->assertDatabaseCount('shipments', 0);

        // API timeout
        Http::fake([
            'dale.staging.shadowfax.in/api/v1/clients/serviceability/*' => Http::response([
                ['code' => 560034, 'services' => ['Regular']],
                ['code' => 452001, 'services' => ['Regular']],
            ], 200),
            'dale.staging.shadowfax.in/api/v1/clients/rate_calculator/' => Http::response([
                'message' => 'Rate not available',
                'shipping_rate' => null,
            ], 200),
            'dale.staging.shadowfax.in/api/v3/clients/orders/' => fn () => throw new ConnectionException('cURL error 28: Operation timed out'),
        ]);

        $this->postJson("/api/admin/orders/{$order->id}/shadowfax/shipment", [], $headers)
            ->assertStatus(422);

        $this->assertEquals('packed', $order->fresh()->order_status);
        $this->assertDatabaseCount('shipments', 0);
    }

    public function test_tracking_api_and_shipment_cancellation(): void
    {
        $order = $this->makeOrder(['order_status' => 'shipped']);
        $shipment = Shipment::create([
            'order_id' => $order->id,
            'courier' => 'shadowfax',
            'client_order_id' => $order->order_number,
            'awb_number' => 'SF1122334455',
            'shipment_status' => 'assigned_for_pickup',
            'payment_mode' => 'prepaid',
            'cod_amount' => 0,
            'booked_at' => now(),
        ]);

        Http::fake([
            'dale.staging.shadowfax.in/api/v4/clients/orders/SF1122334455/track/' => Http::response([
                'message' => 'Success',
                'order_details' => [
                    'awb_number' => 'SF1122334455',
                    'status' => 'recd_at_fwd_hub',
                    'status_display' => 'Received At Forward Hub',
                    'promised_delivery_date' => '2026-12-20T18:30:00Z',
                ],
                'tracking_details' => [
                    [
                        'created' => '2026-12-16T10:30:00Z',
                        'location' => 'INDORE HUB',
                        'status_id' => 'picked',
                        'status' => 'Picked Up',
                        'remarks' => 'Item picked up',
                        'awb_number' => 'SF1122334455',
                    ],
                    [
                        'created' => '2026-12-16T16:00:00Z',
                        'location' => 'BANGALORE HUB',
                        'status_id' => 'recd_at_fwd_hub',
                        'status' => 'Received At Forward Hub',
                        'remarks' => 'Reached destination hub',
                        'awb_number' => 'SF1122334455',
                    ],
                ],
            ], 200),
            'dale.staging.shadowfax.in/api/v3/clients/orders/cancel/' => Http::response([
                'responseMsg' => 'Request has been marked as cancelled',
                'responseCode' => 200,
            ], 200),
        ]);

        // Public tracking by Shadowfax AWB
        $trackRes = $this->getJson('/api/orders/track/SF1122334455')
            ->assertOk()
            ->assertJsonPath('shadowfaxTracking.awbNumber', 'SF1122334455')
            ->assertJsonPath('shadowfaxTracking.status', 'recd_at_fwd_hub')
            ->json();

        $this->assertArrayNotHasKey('request_payload', $trackRes['order']['shadowfaxShipment']);
        $this->assertCount(2, $trackRes['shadowfaxTracking']['events']);

        // Admin cancel shipment
        $headers = $this->adminHeaders();
        $this->postJson("/api/admin/orders/{$order->id}/shadowfax/cancel", [
            'reason' => 'Customer requested cancellation',
        ], $headers)
            ->assertOk()
            ->assertJsonPath('shipment.shipmentStatus', 'cancelled')
            ->assertJsonPath('shipment.cancellationReason', 'Customer requested cancellation');

        // Duplicate cancellation prevented
        $this->postJson("/api/admin/orders/{$order->id}/shadowfax/cancel", [
            'reason' => 'Duplicate cancel',
        ], $headers)->assertStatus(422);

        // History preserved
        $this->assertGreaterThanOrEqual(3, $shipment->trackingHistories()->count());
    }

    public function test_webhook_authentication_deduplication_and_status_synchronization(): void
    {
        $codOrder = $this->makeOrder([
            'payment_method' => 'cod',
            'payment_status' => 'pending',
            'order_status' => 'shipped',
        ]);

        $shipment = Shipment::create([
            'order_id' => $codOrder->id,
            'courier' => 'shadowfax',
            'client_order_id' => $codOrder->order_number,
            'awb_number' => 'SF7778889990',
            'shipment_status' => 'new',
            'payment_mode' => 'cod',
            'cod_amount' => 1190,
            'booked_at' => now(),
        ]);

        $payload = [
            'awb_number' => 'SF7778889990',
            'order_id' => $codOrder->order_number,
            'event_timestamp' => '2026-12-16T18:45:00+05:30',
            'current_location' => 'BANGALORE HUB',
            'comments' => 'Out for delivery',
            'event' => 'ofd',
            'status' => 'Out For Delivery',
        ];

        // Unauthorized webhook rejected
        $this->postJson('/api/webhooks/shadowfax', $payload)->assertStatus(401);
        $this->postJson('/api/webhooks/shadowfax', $payload, ['Authorization' => 'Token wrong_secret'])
            ->assertStatus(401);

        // Authorized webhook accepted & processed
        $this->postJson('/api/webhooks/shadowfax', $payload, ['Authorization' => 'Token test_sfx_webhook_secret'])
            ->assertOk()
            ->assertJsonPath('received', true);

        $this->assertEquals('ofd', $shipment->fresh()->shipment_status);
        $this->assertEquals('in_transit', $codOrder->fresh()->order_status);

        // Duplicate webhook event is ignored idempotently
        $this->postJson('/api/webhooks/shadowfax', $payload, ['Authorization' => 'Token test_sfx_webhook_secret'])
            ->assertOk()
            ->assertJson([
                'received' => true,
                'duplicate' => true,
            ]);
        $this->assertEquals(1, ShadowfaxWebhookEvent::query()->count());

        // Delivered webhook marks order delivered and COD payment_status paid
        $deliveredPayload = [
            'awb_number' => 'SF7778889990',
            'order_id' => $codOrder->order_number,
            'event_timestamp' => '2026-12-16T20:15:00+05:30',
            'current_location' => 'Customer Doorstep',
            'comments' => 'Delivered to customer',
            'event' => 'delivered',
            'status' => 'Delivered',
            'recipient_info' => ['recipient' => 'CUSTOMER', 'recipient_name' => 'Rahul Sharma'],
        ];

        $this->postJson('/api/webhooks/shadowfax', $deliveredPayload, ['Authorization' => 'Token test_sfx_webhook_secret'])
            ->assertOk();

        $this->assertEquals('delivered', $shipment->fresh()->shipment_status);
        $this->assertNotNull($shipment->fresh()->delivered_at);
        $this->assertEquals('delivered', $codOrder->fresh()->order_status);
        $this->assertEquals('paid', $codOrder->fresh()->payment_status);

        // Out-of-order late event must not downgrade delivered shipment/order
        $latePayload = [
            'awb_number' => 'SF7778889990',
            'order_id' => $codOrder->order_number,
            'event_timestamp' => '2026-12-16T17:00:00+05:30',
            'current_location' => 'INDORE HUB',
            'comments' => 'Late callback',
            'event' => 'recd_at_fwd_hub',
            'status' => 'Received At Forward Hub',
        ];
        $this->postJson('/api/webhooks/shadowfax', $latePayload, ['Authorization' => 'Token test_sfx_webhook_secret'])
            ->assertOk();

        $this->assertEquals('delivered', $shipment->fresh()->shipment_status);
        $this->assertEquals('delivered', $codOrder->fresh()->order_status);
    }

    public function test_unauthorized_admin_access_and_customer_order_privacy(): void
    {
        $this->getJson('/api/admin/shadowfax/dashboard')->assertStatus(401);

        $customer = User::create([
            'name' => 'Customer',
            'email' => 'cust@example.com',
            'password' => 'secret123',
            'role' => 'customer',
        ]);
        $customerToken = app(JwtService::class)->sign($customer);

        $this->getJson('/api/admin/shadowfax/dashboard', ['Authorization' => "Bearer {$customerToken}"])
            ->assertStatus(403);

        // Non-existent order/AWB returns 404
        $this->getJson('/api/orders/track/SF0000000000')->assertStatus(404);
    }
}
