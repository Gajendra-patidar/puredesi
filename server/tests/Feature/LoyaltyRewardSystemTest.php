<?php

namespace Tests\Feature;

use App\Events\OrderDelivered;
use App\Jobs\ProcessShadowfaxWebhook;
use App\Jobs\SendWhatsAppRewardNotificationJob;
use App\Models\CustomerRewardCode;
use App\Models\LoyaltyRewardSetting;
use App\Models\Order;
use App\Models\RewardNotificationLog;
use App\Models\ShadowfaxWebhookEvent;
use App\Models\Shipment;
use App\Models\User;
use App\Services\JwtService;
use App\Services\RewardRedemptionService;
use Database\Seeders\PureDesiSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class LoyaltyRewardSystemTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(PureDesiSeeder::class);
    }

    private function adminHeaders(): array
    {
        $res = $this->postJson('/api/auth/login', [
            'email' => 'admin@puredesi.in',
            'password' => 'PureDesi@2026',
        ])->assertOk();

        return ['Authorization' => 'Bearer ' . $res->json('token')];
    }

    /**
     * @return array<string, mixed>
     */
    private function sampleItem(string $size = '500 ml', float $price = 1190, int $qty = 1): array
    {
        return [
            'productId' => 'a2-gir-cow-ghee',
            'name' => 'A2 Gir Cow Cultured Bilona Ghee',
            'size' => $size,
            'price' => $price,
            'qty' => $qty,
            'image' => '/images/a2-gir-ghee.jpg',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function sampleAddress(string $email = 'kavita@example.com', string $phone = '9876501234', string $city = 'Ahmedabad'): array
    {
        return [
            'fullName' => 'Kavita Joshi',
            'email' => $email,
            'phone' => $phone,
            'addressLine' => '18 Heritage Enclave',
            'city' => $city,
            'state' => 'Gujarat',
            'pincode' => '380015',
        ];
    }

    private function createDeliveredOrder(string $email = 'kavita@example.com', string $phone = '9876501234'): Order
    {
        $rzp = $this->postJson('/api/payments/razorpay/create-order', [
            'items' => [$this->sampleItem()],
            'shippingAddress' => $this->sampleAddress($email, $phone),
        ])->assertStatus(201);

        $orderId = $rzp->json('order._id');
        $this->postJson('/api/payments/razorpay/verify', [
            'orderId' => $orderId,
            'razorpay_order_id' => $rzp->json('razorpayOrder.id'),
            'razorpay_payment_id' => 'pay_test_' . uniqid(),
            'razorpay_signature' => 'sandbox_verified',
        ])->assertOk();

        $this->patchJson("/api/orders/{$orderId}/status", [
            'orderStatus' => 'delivered',
        ], $this->adminHeaders())->assertOk();

        return Order::query()->findOrFail($orderId);
    }

    public function test_reward_generation_after_delivery_and_duplicate_prevention(): void
    {
        $order = $this->createDeliveredOrder();

        $reward = CustomerRewardCode::query()->where('original_order_id', $order->id)->first();
        $this->assertNotNull($reward);
        $this->assertMatchesRegularExpression('/^PD-[2-9A-HJ-NP-Z]{5,7}$/', $reward->coupon_code);
        $this->assertEquals(100.0, $reward->discount_amount);
        $this->assertEquals(999.0, $reward->min_order_amount);
        $this->assertEquals('active', $reward->status);
        $this->assertNotEmpty($reward->qr_image_path);

        // Re-marking delivered or firing event again must NOT create duplicate reward
        $this->patchJson("/api/orders/{$order->id}/status", [
            'orderStatus' => 'delivered',
        ], $this->adminHeaders())->assertOk();
        event(new OrderDelivered($order));

        $this->assertEquals(1, CustomerRewardCode::query()->where('original_order_id', $order->id)->count());

        // Second delivered order from same customer (even with alternate formatting/account) must NOT generate another first-order reward
        $secondOrder = $this->createDeliveredOrder('KAVITA@example.com', '+91 98765-01234');
        $this->assertNull(CustomerRewardCode::query()->where('original_order_id', $secondOrder->id)->first());
        $this->assertEquals(1, CustomerRewardCode::query()->count());
    }

    public function test_shadowfax_webhook_delivery_triggers_loyalty_reward_generation(): void
    {
        $order = Order::create([
            'order_number' => Order::generateOrderNumber(),
            'items' => [$this->sampleItem()],
            'shipping_address' => $this->sampleAddress('sfx@example.com', '9811122233'),
            'subtotal' => 1190,
            'shipping_fee' => 79,
            'total_amount' => 1269,
            'payment_method' => 'cod',
            'payment_status' => 'pending',
            'order_status' => 'shipped',
        ]);

        $shipment = Shipment::create([
            'order_id' => $order->id,
            'courier' => 'shadowfax',
            'client_order_id' => $order->order_number,
            'awb_number' => 'SFX99887766',
            'shipment_status' => 'ofd',
            'payment_mode' => 'cod',
            'cod_amount' => 1269,
        ]);

        $eventRecord = ShadowfaxWebhookEvent::create([
            'awb_number' => $shipment->awb_number,
            'event_hash' => hash('sha256', $shipment->awb_number . '|delivered|' . $order->order_number),
            'event' => 'delivered',
            'status' => 'Delivered',
            'payload' => [
                'awb_number' => $shipment->awb_number,
                'order_id' => $order->order_number,
                'event' => 'delivered',
                'status' => 'Delivered',
                'event_timestamp' => now()->toISOString(),
            ],
            'processing_status' => 'pending',
        ]);

        (new ProcessShadowfaxWebhook($eventRecord->id))->handle(app(\App\Services\FcmService::class));

        $order->refresh();
        $this->assertEquals('delivered', $order->order_status);
        $this->assertEquals('paid', $order->payment_status);

        $reward = CustomerRewardCode::query()->where('original_order_id', $order->id)->first();
        $this->assertNotNull($reward);
        $this->assertEquals('active', $reward->status);
    }

    public function test_qr_code_and_public_landing_page_do_not_expose_pii_or_auto_redeem(): void
    {
        $order = $this->createDeliveredOrder('private.user@example.com', '9898989898');
        $reward = CustomerRewardCode::query()->where('original_order_id', $order->id)->firstOrFail();

        $svgRes = $this->get("/api/rewards/{$reward->coupon_code}/qr");
        $svgRes->assertOk();
        $this->assertStringContainsString('image/svg+xml', (string) $svgRes->headers->get('Content-Type'));
        $this->assertStringContainsString('<svg', $svgRes->getContent());

        $landing = $this->getJson("/api/rewards/landing/{$reward->coupon_code}")
            ->assertOk()
            ->assertJsonPath('reward.couponCode', $reward->coupon_code)
            ->assertJsonPath('reward.discountAmount', 100)
            ->assertJsonPath('reward.minOrderAmount', 999)
            ->assertJsonPath('reward.status', 'active')
            ->assertJsonPath('reward.isRedeemable', true)
            ->json();

        // Ensure PII & internal numeric IDs are absent from public landing payload
        $this->assertArrayNotHasKey('id', $landing['reward']);
        $this->assertArrayNotHasKey('customerEmail', $landing['reward']);
        $this->assertArrayNotHasKey('customerPhone', $landing['reward']);
        $this->assertArrayNotHasKey('customerName', $landing['reward']);

        // Scanning QR / opening landing page MUST NOT redeem the coupon
        $this->assertEquals('active', $reward->fresh()->status);
    }

    public function test_coupon_validation_min_order_expiry_and_ownership_checks(): void
    {
        $order = $this->createDeliveredOrder('owner@example.com', '9825012345');
        $reward = CustomerRewardCode::query()->where('original_order_id', $order->id)->firstOrFail();

        // Invalid code
        $this->postJson('/api/rewards/validate', [
            'couponCode' => 'PD-INVALID',
            'items' => [$this->sampleItem()],
            'shippingAddress' => $this->sampleAddress('owner@example.com', '9825012345'),
        ])->assertStatus(422)->assertJsonPath('code', 'INVALID_CODE');

        // Below minimum order (625 < 999)
        $this->postJson('/api/rewards/validate', [
            'couponCode' => $reward->coupon_code,
            'items' => [$this->sampleItem('250 ml', 625, 1)],
            'shippingAddress' => $this->sampleAddress('owner@example.com', '9825012345'),
        ])->assertStatus(422)
            ->assertJsonPath('code', 'MIN_ORDER_NOT_MET')
            ->assertJsonPath('shortfall', 374);

        // Wrong customer ownership
        $this->postJson('/api/rewards/validate', [
            'couponCode' => $reward->coupon_code,
            'items' => [$this->sampleItem()],
            'shippingAddress' => $this->sampleAddress('intruder@example.com', '9000000000'),
        ])->assertStatus(422)->assertJsonPath('code', 'OWNERSHIP_MISMATCH');

        // Valid eligible checkout (1190 - 100 + 79 shipping = 1169; shipping unaffected)
        $this->postJson('/api/rewards/validate', [
            'couponCode' => $reward->coupon_code,
            'items' => [$this->sampleItem()],
            'shippingAddress' => $this->sampleAddress('owner@example.com', '9825012345', 'Ahmedabad'),
        ])->assertOk()
            ->assertJsonPath('valid', true)
            ->assertJsonPath('subtotal', 1190)
            ->assertJsonPath('discountAmount', 100)
            ->assertJsonPath('shippingFee', 79)
            ->assertJsonPath('totalAmount', 1169);

        // Expired coupon validation + scheduler command
        $reward->expires_at = now()->subDay();
        $reward->save();

        $this->artisan('rewards:expire')->assertExitCode(0);
        $this->assertEquals('expired', $reward->fresh()->status);

        $this->postJson('/api/rewards/validate', [
            'couponCode' => $reward->coupon_code,
            'items' => [$this->sampleItem()],
            'shippingAddress' => $this->sampleAddress('owner@example.com', '9825012345'),
        ])->assertStatus(422)->assertJsonPath('code', 'COUPON_EXPIRED');
    }

    public function test_single_redemption_concurrent_lock_and_server_side_discount(): void
    {
        $order1 = $this->createDeliveredOrder('repeat@example.com', '9876511111');
        $reward = CustomerRewardCode::query()->where('original_order_id', $order1->id)->firstOrFail();

        // Attempt checkout 1 with coupon (backend computes discount even if frontend didn't send discountAmount)
        $checkout1 = $this->postJson('/api/payments/razorpay/create-order', [
            'items' => [$this->sampleItem()],
            'shippingAddress' => $this->sampleAddress('repeat@example.com', '9876511111', 'Indore'),
            'couponCode' => $reward->coupon_code,
            'discountAmount' => 9999, // Tampered frontend field must be ignored
        ])->assertStatus(201);

        $this->assertEquals(1190, $checkout1->json('order.subtotal'));
        $this->assertEquals(100, $checkout1->json('order.discountAmount'));
        $this->assertEquals(0, $checkout1->json('order.shippingFee'));
        $this->assertEquals(1090, $checkout1->json('order.totalAmount'));
        $this->assertEquals('reserved', $reward->fresh()->status);

        // Concurrent second checkout attempt while first is reserved must be blocked
        $this->postJson('/api/payments/razorpay/create-order', [
            'items' => [$this->sampleItem()],
            'shippingAddress' => $this->sampleAddress('repeat@example.com', '9876511111', 'Indore'),
            'couponCode' => $reward->coupon_code,
        ])->assertStatus(422);

        // Complete payment 1 -> reward becomes permanently redeemed
        $this->postJson('/api/payments/razorpay/verify', [
            'orderId' => $checkout1->json('order._id'),
            'razorpay_order_id' => $checkout1->json('razorpayOrder.id'),
            'razorpay_payment_id' => 'pay_repeat_001',
            'razorpay_signature' => 'sandbox_verified',
        ])->assertOk();

        $reward->refresh();
        $this->assertEquals('redeemed', $reward->status);
        $this->assertEquals($checkout1->json('order.orderNumber'), $reward->redeemed_order_number);

        // Third checkout attempt with already redeemed coupon fails
        $this->postJson('/api/payments/razorpay/create-order', [
            'items' => [$this->sampleItem()],
            'shippingAddress' => $this->sampleAddress('repeat@example.com', '9876511111', 'Indore'),
            'couponCode' => $reward->coupon_code,
        ])->assertStatus(422);
    }

    public function test_payment_failure_and_order_cancellation_release_coupon(): void
    {
        $order1 = $this->createDeliveredOrder('retry@example.com', '9876522222');
        $reward = CustomerRewardCode::query()->where('original_order_id', $order1->id)->firstOrFail();

        // Create checkout order then simulate cancellation / modal dismiss
        $checkout = $this->postJson('/api/payments/razorpay/create-order', [
            'items' => [$this->sampleItem()],
            'shippingAddress' => $this->sampleAddress('retry@example.com', '9876522222'),
            'couponCode' => $reward->coupon_code,
        ])->assertStatus(201);

        $this->assertEquals('reserved', $reward->fresh()->status);

        $this->postJson('/api/payments/razorpay/cancel', [
            'orderId' => $checkout->json('order._id'),
            'razorpay_order_id' => $checkout->json('razorpayOrder.id'),
        ])->assertOk()->assertJsonPath('released', true);

        $this->assertEquals('active', $reward->fresh()->status);

        // Retry checkout and complete payment
        $checkout2 = $this->postJson('/api/payments/razorpay/create-order', [
            'items' => [$this->sampleItem()],
            'shippingAddress' => $this->sampleAddress('retry@example.com', '9876522222'),
            'couponCode' => $reward->coupon_code,
        ])->assertStatus(201);

        $this->postJson('/api/payments/razorpay/verify', [
            'orderId' => $checkout2->json('order._id'),
            'razorpay_order_id' => $checkout2->json('razorpayOrder.id'),
            'razorpay_payment_id' => 'pay_retry_ok',
            'razorpay_signature' => 'sandbox_verified',
        ])->assertOk();

        $this->assertEquals('redeemed', $reward->fresh()->status);

        // Cancelling the redeemed order releases the reward when configured
        $this->patchJson('/api/orders/' . $checkout2->json('order._id') . '/status', [
            'orderStatus' => 'cancelled',
        ], $this->adminHeaders())->assertOk();

        $this->assertEquals('active', $reward->fresh()->status);
    }

    public function test_customer_identity_verification_and_ownership_isolation(): void
    {
        $orderA = $this->createDeliveredOrder('alice@example.com', '9811111111');
        $orderB = $this->createDeliveredOrder('bob@example.com', '9822222222');

        $rewardA = CustomerRewardCode::query()->where('original_order_id', $orderA->id)->firstOrFail();
        $rewardB = CustomerRewardCode::query()->where('original_order_id', $orderB->id)->firstOrFail();

        // Unauthenticated customer cannot access myRewards
        $this->getJson('/api/rewards/my')->assertStatus(401);

        // Wrong contact for order fails
        $this->postJson('/api/rewards/auth/verify-order', [
            'orderNumber' => $orderA->order_number,
            'contact' => 'bob@example.com',
        ])->assertStatus(403);

        // Valid order + contact issues customer JWT scoped ONLY to Alice
        $authRes = $this->postJson('/api/rewards/auth/verify-order', [
            'orderNumber' => $orderA->order_number,
            'contact' => '9811111111',
        ])->assertOk();

        $cToken = $authRes->json('token');
        $myRes = $this->getJson('/api/rewards/my', ['X-Customer-Token' => $cToken])
            ->assertOk()
            ->json();

        $this->assertCount(1, $myRes['activeRewards']);
        $this->assertEquals($rewardA->coupon_code, $myRes['activeRewards'][0]['couponCode']);

        // Alice cannot view Bob's reward detail
        $this->getJson("/api/rewards/my/{$rewardB->coupon_code}", ['X-Customer-Token' => $cToken])
            ->assertStatus(403);
    }

    public function test_admin_authorization_dashboard_stats_and_pdf_generation(): void
    {
        // Unauthenticated and non-admin JWT blocked
        $this->getJson('/api/admin/loyalty/dashboard')->assertStatus(401);
        $customer = User::create([
            'name' => 'Non Admin',
            'email' => 'customer@example.com',
            'password' => 'Secret@123',
            'role' => 'customer',
        ]);
        $customerJwt = app(JwtService::class)->sign($customer);
        $this->getJson('/api/admin/loyalty/dashboard', ['Authorization' => 'Bearer ' . $customerJwt])
            ->assertStatus(403);

        $headers = $this->adminHeaders();

        $order1 = $this->createDeliveredOrder('stats@example.com', '9876533333');
        $reward = CustomerRewardCode::query()->where('original_order_id', $order1->id)->firstOrFail();

        // Redeem on repeat order
        $order2 = $this->postJson('/api/payments/razorpay/create-order', [
            'items' => [$this->sampleItem()],
            'shippingAddress' => $this->sampleAddress('stats@example.com', '9876533333', 'Indore'),
            'couponCode' => $reward->coupon_code,
        ])->assertStatus(201);

        $this->postJson('/api/payments/razorpay/verify', [
            'orderId' => $order2->json('order._id'),
            'razorpay_order_id' => $order2->json('razorpayOrder.id'),
            'razorpay_payment_id' => 'pay_stats_1',
            'razorpay_signature' => 'sandbox_verified',
        ])->assertOk();

        // Verify dashboard KPIs
        $this->getJson('/api/admin/loyalty/dashboard', $headers)
            ->assertOk()
            ->assertJsonPath('totalRewards', 1)
            ->assertJsonPath('redeemedRewards', 1)
            ->assertJsonPath('totalDiscountGiven', 100)
            ->assertJsonPath('repeatOrdersGenerated', 1)
            ->assertJsonPath('revenueFromRedemptions', 1090)
            ->assertJsonPath('redemptionRate', 100);

        // Single card PDF & Bulk cards PDF & Report PDF & CSV
        $pdfRes = $this->get("/api/admin/loyalty/rewards/{$reward->id}/card-pdf?printReady=1", $headers);
        $pdfRes->assertOk();
        $this->assertStringStartsWith('%PDF-', $pdfRes->getContent());

        $bulkRes = $this->postJson('/api/admin/loyalty/rewards/bulk-cards-pdf', [
            'rewardIds' => [$reward->id],
            'printReady' => true,
        ], $headers);
        $bulkRes->assertOk();
        $this->assertStringStartsWith('%PDF-', $bulkRes->getContent());

        $reportPdf = $this->get('/api/admin/loyalty/export/pdf', $headers);
        $reportPdf->assertOk();
        $this->assertStringStartsWith('%PDF-', $reportPdf->getContent());

        $csvRes = $this->get('/api/admin/loyalty/export/csv', $headers);
        $csvRes->assertOk();
        $this->assertStringContainsString($reward->coupon_code, $csvRes->streamedContent());
    }

    public function test_whatsapp_queue_reminders_and_webhook_signature_handling(): void
    {
        $headers = $this->adminHeaders();

        // Configure WhatsApp via admin settings
        $this->putJson('/api/admin/loyalty/settings', [
            'whatsappEnabled' => true,
            'whatsappPhoneNumberId' => '100200300400',
            'whatsappAccessToken' => 'test_meta_access_token',
            'whatsappAppSecret' => 'test_app_secret_123',
            'whatsappVerifyToken' => 'puredesi_verify_xyz',
            'whatsappTemplateName' => 'pure_desi_loyalty_reward',
            'whatsappReminderDaysBefore' => [30, 7],
        ], $headers)->assertOk();

        Http::fake([
            'https://graph.facebook.com/*' => Http::response([
                'messaging_product' => 'whatsapp',
                'messages' => [['id' => 'wamid.test.12345']],
            ], 200),
        ]);

        // Order delivered triggers queued activation notification (sync in phpunit.xml)
        $order = $this->createDeliveredOrder('wa@example.com', '9876544444');
        $reward = CustomerRewardCode::query()->where('original_order_id', $order->id)->firstOrFail();

        $this->assertEquals('sent', $reward->whatsapp_status);
        $log = RewardNotificationLog::query()
            ->where('reward_id', $reward->id)
            ->where('notification_type', 'activation')
            ->firstOrFail();
        $this->assertEquals('wamid.test.12345', $log->provider_message_id);

        // Webhook GET verification challenge
        $this->get('/api/webhooks/whatsapp?hub_mode=subscribe&hub_verify_token=puredesi_verify_xyz&hub_challenge=CHALLENGE_OK')
            ->assertOk()
            ->assertSeeText('CHALLENGE_OK');

        // Webhook POST with invalid signature rejected
        $webhookPayload = json_encode([
            'entry' => [[
                'changes' => [[
                    'value' => [
                        'statuses' => [[
                            'id' => 'wamid.test.12345',
                            'status' => 'delivered',
                        ]],
                    ],
                ]],
            ]],
        ], JSON_THROW_ON_ERROR);

        $this->call('POST', '/api/webhooks/whatsapp', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_HUB_SIGNATURE_256' => 'sha256=bad_signature',
        ], $webhookPayload)->assertStatus(403);

        // Webhook POST with valid HMAC signature updates status to delivered
        $validSig = 'sha256=' . hash_hmac('sha256', $webhookPayload, 'test_app_secret_123');
        $this->call('POST', '/api/webhooks/whatsapp', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_HUB_SIGNATURE_256' => $validSig,
        ], $webhookPayload)->assertOk()->assertJsonPath('updated', 1);

        $this->assertEquals('delivered', $reward->fresh()->whatsapp_status);
        $this->assertEquals('delivered', $log->fresh()->status);

        // Test 7-day reminder scheduler deduplication
        Queue::fake();
        $reward->expires_at = now()->addDays(5);
        $reward->save();

        $this->artisan('rewards:send-reminders')->assertExitCode(0);
        Queue::assertPushed(SendWhatsAppRewardNotificationJob::class, 1);

        // Running again does not duplicate
        $this->artisan('rewards:send-reminders')->assertExitCode(0);
        Queue::assertPushed(SendWhatsAppRewardNotificationJob::class, 1);
    }
}
