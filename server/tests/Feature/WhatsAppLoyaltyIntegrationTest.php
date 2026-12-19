<?php

namespace Tests\Feature;

use App\Jobs\SendWhatsAppMessageJob;
use App\Models\CustomerOtpToken;
use App\Models\LoyaltyCycle;
use App\Models\LoyaltyOrderStamp;
use App\Models\LoyaltyReward;
use App\Models\LoyaltySetting;
use App\Models\Order;
use App\Models\User;
use App\Models\WhatsAppConsent;
use App\Models\WhatsAppMessageLog;
use App\Models\WhatsAppSetting;
use App\Services\JwtService;
use Database\Seeders\PureDesiSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class WhatsAppLoyaltyIntegrationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(PureDesiSeeder::class);
    }

    private function adminHeaders(): array
    {
        $response = $this->postJson('/api/auth/login', [
            'email' => 'admin@puredesi.in',
            'password' => 'PureDesi@2026',
        ]);

        return ['Authorization' => 'Bearer ' . $response->json('token')];
    }

    private function enableWhatsAppSettings(array $overrides = []): WhatsAppSetting
    {
        $wa = WhatsAppSetting::getOrCreateDefault();
        $wa->enabled = true;
        $wa->sending_mode = 'auto_api';
        $wa->phone_number_id = '109876543210987';
        $wa->business_account_id = '555444333222111';
        $wa->setAccessToken('EAATestTokenSecret123456');
        $wa->setWebhookVerifyToken('puredesi_verify_secret_token');
        $wa->setAppSecret('meta_app_secret_key_xyz');
        foreach ($overrides as $k => $v) {
            $wa->{$k} = $v;
        }
        $wa->save();

        $loyalty = LoyaltySetting::getOrCreateDefault();
        $loyalty->whatsapp_enabled = true;
        $loyalty->save();

        return $wa;
    }

    private function createPaidOrder(
        string $email = 'ananya@example.com',
        string $phone = '9876543210',
        bool $whatsappConsent = true,
        array $overrides = [],
    ): Order {
        $createRes = $this->postJson('/api/payments/razorpay/create-order', array_merge([
            'items' => [
                [
                    'productId' => 'a2-gir-cow-ghee',
                    'name' => 'A2 Gir Cow Cultured Bilona Ghee',
                    'size' => '500 ml',
                    'price' => 1190,
                    'qty' => 1,
                ],
            ],
            'shippingAddress' => [
                'fullName' => 'Ananya Sharma',
                'email' => $email,
                'phone' => $phone,
                'addressLine' => '18 Vijay Nagar',
                'city' => 'Indore',
                'state' => 'Madhya Pradesh',
                'pincode' => '452010',
            ],
            'whatsappConsent' => $whatsappConsent,
        ], $overrides))->assertStatus(201);

        $orderData = $createRes->json('order');
        $rzpOrderId = $createRes->json('razorpayOrder.id');

        $this->postJson('/api/payments/razorpay/verify', [
            'orderId' => $orderData['_id'],
            'razorpay_order_id' => $rzpOrderId,
            'razorpay_payment_id' => 'pay_test_' . uniqid(),
            'razorpay_signature' => 'sandbox_verified',
        ])->assertOk();

        return Order::query()->findOrFail($orderData['_id']);
    }

    public function test_whatsapp_admin_settings_mask_secrets_and_fail_honestly_on_missing_or_invalid_credentials(): void
    {
        $headers = $this->adminHeaders();

        // Missing credentials must fail cleanly, never fake success
        $this->postJson('/api/admin/whatsapp/test-connection', [], $headers)
            ->assertStatus(422)
            ->assertJsonPath('ok', false);

        $this->postJson('/api/admin/whatsapp/test-message', [
            'phoneNumber' => '9876543210',
            'mode' => 'template',
        ], $headers)->assertStatus(422);

        // Save credentials securely and verify masking
        $saveRes = $this->putJson('/api/admin/whatsapp/settings', [
            'enabled' => true,
            'environment' => 'testing',
            'apiVersion' => 'v21.0',
            'phoneNumberId' => '109876543210987',
            'businessAccountId' => '555444333222111',
            'accessToken' => 'EAAGSuperSecretAccessToken9988',
            'webhookVerifyToken' => 'VerifySecret9988',
            'appSecret' => 'AppSecret9988',
        ], $headers)->assertOk();

        $savedSettings = $saveRes->json('settings');
        $this->assertTrue($savedSettings['hasAccessToken']);
        $this->assertStringNotContainsString('SuperSecretAccessToken', json_encode($savedSettings));

        // Invalid credentials from Meta API (first GET) then valid credentials (second GET & POST /messages)
        $connAttempts = 0;
        Http::fake(function ($request) use (&$connAttempts) {
            if (str_contains($request->url(), '/messages')) {
                return Http::response([
                    'messaging_product' => 'whatsapp',
                    'messages' => [['id' => 'wamid.TEST_MSG_001']],
                ], 200);
            }

            $connAttempts++;
            if ($connAttempts === 1) {
                return Http::response([
                    'error' => [
                        'message' => 'Invalid OAuth access token.',
                        'code' => 190,
                    ],
                ], 401);
            }

            return Http::response([
                'id' => '109876543210987',
                'display_phone_number' => '+91 98250 14321',
                'verified_name' => 'Pure Desi Official',
                'quality_rating' => 'GREEN',
            ], 200);
        });

        $this->postJson('/api/admin/whatsapp/test-connection', [], $headers)
            ->assertStatus(422)
            ->assertJsonPath('ok', false)
            ->assertJsonPath('errorCode', '190');

        $this->postJson('/api/admin/whatsapp/test-connection', [], $headers)
            ->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('details.verifiedName', 'Pure Desi Official');

        $this->postJson('/api/admin/whatsapp/test-message', [
            'phoneNumber' => '9876543210',
            'mode' => 'template',
            'templateKey' => 'first_order_delivered',
        ], $headers)
            ->assertOk()
            ->assertJsonPath('ok', true)
            ->assertJsonPath('log.metaMessageId', 'wamid.TEST_MSG_001')
            ->assertJsonPath('log.status', 'Sent');
    }

    public function test_five_step_loyalty_journey_with_whatsapp_templates_idempotency_and_reward_redemption(): void
    {
        $headers = $this->adminHeaders();
        $this->enableWhatsAppSettings();

        $msgCounter = 0;
        Http::fake(function () use (&$msgCounter) {
            $msgCounter++;

            return Http::response([
                'messaging_product' => 'whatsapp',
                'messages' => [['id' => "wamid.LOYALTY_{$msgCounter}"]],
            ], 200);
        });

        // Deliver 4 eligible paid orders
        for ($step = 1; $step <= 4; $step++) {
            $order = $this->createPaidOrder('ananya@example.com', '9876543210', true);
            $this->patchJson("/api/orders/{$order->id}/status", [
                'orderStatus' => 'delivered',
            ], $headers)->assertOk();

            $order->refresh();
            $this->assertSame($step, $order->loyalty_step);
            $this->assertNotNull($order->loyalty_counted_at);
        }

        // Re-delivering an already counted order must NOT double-count or duplicate message
        $firstOrder = Order::query()->orderBy('id')->firstOrFail();
        $this->patchJson("/api/orders/{$firstOrder->id}/status", [
            'orderStatus' => 'delivered',
        ], $headers)->assertOk();

        $this->assertSame(4, LoyaltyOrderStamp::query()->where('status', 'counted')->count());
        $this->assertSame(4, WhatsAppMessageLog::query()->where('is_test', false)->count());

        // Deliver 5th order -> unlocks ₹159 reward coupon
        $fifthOrder = $this->createPaidOrder('ananya@example.com', '9876543210', true);
        $this->patchJson("/api/orders/{$fifthOrder->id}/status", [
            'orderStatus' => 'delivered',
        ], $headers)->assertOk();

        $cycle = LoyaltyCycle::query()->firstOrFail();
        $this->assertSame(5, $cycle->completed_orders_count);
        $this->assertSame('unlocked', $cycle->status);

        $reward = LoyaltyReward::query()->where('loyalty_cycle_id', $cycle->id)->firstOrFail();
        $this->assertSame('active', $reward->status);
        $this->assertEquals(159.0, $reward->reward_amount);

        $messageTypes = WhatsAppMessageLog::query()->orderBy('id')->pluck('message_type')->all();
        $this->assertSame([
            'first_order_delivered',
            'second_order_delivered',
            'third_order_delivered',
            'fourth_order_delivered',
            'reward_unlocked',
        ], $messageTypes);

        // Validate and redeem the ₹159 coupon on next order -> resets to Cycle #2
        $this->postJson('/api/rewards/validate', [
            'couponCode' => $reward->reward_code,
            'subtotal' => 1190,
            'email' => 'ananya@example.com',
            'phone' => '9876543210',
        ])->assertOk()
            ->assertJsonPath('valid', true)
            ->assertJsonPath('discountAmount', 159);

        $sixthOrder = $this->createPaidOrder('ananya@example.com', '9876543210', true, [
            'couponCode' => $reward->reward_code,
        ]);
        $this->assertEquals(159.0, $sixthOrder->discount_amount);
        $this->assertEquals(1031.0, $sixthOrder->total_amount);

        $reward->refresh();
        $cycle->refresh();
        $this->assertSame('redeemed', $reward->status);
        $this->assertSame($sixthOrder->id, $reward->redeemed_order_id);
        $this->assertSame('redeemed', $cycle->status);

        $nextCycle = LoyaltyCycle::query()->where('user_id', $cycle->user_id)->where('cycle_number', 2)->first();
        $this->assertNotNull($nextCycle);
        $this->assertSame('in_progress', $nextCycle->status);
        $this->assertSame(0, $nextCycle->completed_orders_count);
    }

    public function test_loyalty_works_normally_without_whatsapp_configured(): void
    {
        $headers = $this->adminHeaders();

        $order = $this->createPaidOrder('no-wa@example.com', '9811111111', true);
        $this->patchJson("/api/orders/{$order->id}/status", [
            'orderStatus' => 'delivered',
        ], $headers)->assertOk();

        $order->refresh();
        $this->assertSame(1, $order->loyalty_step);
        $this->assertSame(0, WhatsAppMessageLog::query()->count());
    }

    public function test_ineligible_orders_failed_payment_cancelled_returned_and_test_orders_are_not_counted(): void
    {
        $headers = $this->adminHeaders();

        // Failed payment order
        $unpaidOrder = Order::create([
            'order_number' => 'PD-FAIL01',
            'items' => [['productId' => 'a2-gir-cow-ghee', 'name' => 'Ghee', 'size' => '500 ml', 'price' => 1190, 'qty' => 1]],
            'shipping_address' => ['fullName' => 'Test', 'email' => 'fail@example.com', 'phone' => '9822222222', 'city' => 'Indore', 'state' => 'MP', 'pincode' => '452001'],
            'subtotal' => 1190,
            'shipping_fee' => 0,
            'total_amount' => 1190,
            'payment_method' => 'razorpay',
            'payment_status' => 'failed',
            'order_status' => 'placed',
        ]);
        $this->patchJson("/api/orders/{$unpaidOrder->id}/status", ['orderStatus' => 'delivered'], $headers)->assertOk();
        $this->assertNull($unpaidOrder->fresh()->loyalty_counted_at);

        // Cancelled order
        $cancelledOrder = $this->createPaidOrder('cancel@example.com', '9833333333', false);
        $this->patchJson("/api/orders/{$cancelledOrder->id}/status", ['orderStatus' => 'cancelled'], $headers)->assertOk();
        $this->assertNull($cancelledOrder->fresh()->loyalty_counted_at);

        // Admin-created / test orders excluded by default
        $testOrder = $this->createPaidOrder('testflag@example.com', '9844444444', false);
        $testOrder->is_test_order = true;
        $testOrder->saveQuietly();
        $this->patchJson("/api/orders/{$testOrder->id}/status", ['orderStatus' => 'delivered'], $headers)->assertOk();
        $this->assertNull($testOrder->fresh()->loyalty_counted_at);

        // Delivered order later marked returned revokes unredeemed stamp
        $returnedOrder = $this->createPaidOrder('return@example.com', '9855555555', false);
        $this->patchJson("/api/orders/{$returnedOrder->id}/status", ['orderStatus' => 'delivered'], $headers)->assertOk();
        $this->assertSame(1, LoyaltyCycle::query()->where('user_id', $returnedOrder->fresh()->user_id)->value('completed_orders_count'));

        $this->patchJson("/api/orders/{$returnedOrder->id}/status", ['orderStatus' => 'returned'], $headers)->assertOk();
        $this->assertSame(0, LoyaltyCycle::query()->where('user_id', $returnedOrder->fresh()->user_id)->value('completed_orders_count'));
        $this->assertSame('revoked', LoyaltyOrderStamp::query()->where('order_id', $returnedOrder->id)->value('status'));
    }

    public function test_customer_consent_and_inbound_stop_opt_out_immediately_blocks_marketing(): void
    {
        $headers = $this->adminHeaders();
        $this->enableWhatsAppSettings();
        Http::fake(['graph.facebook.com/*' => Http::response(['messages' => [['id' => 'wamid.SHOULD_NOT_SEND']]], 200)]);

        // Entering phone WITHOUT checking consent checkbox does NOT grant marketing consent
        $orderNoConsent = $this->createPaidOrder('noconsent@example.com', '9866666666', false);
        $this->assertFalse($orderNoConsent->whatsapp_consent);
        $this->assertNull(WhatsAppConsent::query()->where('phone_number', '919866666666')->first());

        $this->patchJson("/api/orders/{$orderNoConsent->id}/status", ['orderStatus' => 'delivered'], $headers)->assertOk();
        $skippedLog = WhatsAppMessageLog::query()->where('order_id', $orderNoConsent->id)->first();
        $this->assertNotNull($skippedLog);
        $this->assertSame('Cancelled', $skippedLog->status);
        Http::assertNothingSent();

        // Customer WITH consent receives message, then sends STOP via webhook
        $orderWithConsent = $this->createPaidOrder('optin@example.com', '9877777777', true);
        $this->assertTrue($orderWithConsent->whatsapp_consent);

        $queuedLog = WhatsAppMessageLog::create([
            'customer_id' => $orderWithConsent->user_id,
            'order_id' => $orderWithConsent->id,
            'phone_number' => '919877777777',
            'message_type' => 'second_order_delivered',
            'template_category' => 'marketing',
            'template_name' => 'puredesi_loyalty_second_order',
            'template_language' => 'en',
            'status' => 'Queued',
            'queued_at' => now(),
        ]);

        $stopPayload = json_encode([
            'object' => 'whatsapp_business_account',
            'entry' => [[
                'changes' => [[
                    'value' => [
                        'messages' => [[
                            'from' => '919877777777',
                            'id' => 'wamid.INBOUND_STOP_1',
                            'text' => ['body' => 'STOP'],
                            'type' => 'text',
                        ]],
                    ],
                ]],
            ]],
        ], JSON_THROW_ON_ERROR);

        $sig = 'sha256=' . hash_hmac('sha256', $stopPayload, 'meta_app_secret_key_xyz');

        $this->call('POST', '/api/webhooks/whatsapp', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_HUB_SIGNATURE_256' => $sig,
        ], $stopPayload)->assertOk();

        $consent = WhatsAppConsent::query()->where('phone_number', '919877777777')->firstOrFail();
        $this->assertTrue($consent->isOptedOut());
        $this->assertSame('Cancelled', $queuedLog->fresh()->status);
        $this->assertSame('OPTED_OUT', $queuedLog->fresh()->error_code);
    }

    public function test_whatsapp_webhook_verification_signature_status_callbacks_and_deduplication(): void
    {
        $this->enableWhatsAppSettings();

        // Verification challenge
        $this->get('/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong_token&hub.challenge=CHALLENGE123')
            ->assertStatus(403);

        $this->get('/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=puredesi_verify_secret_token&hub.challenge=CHALLENGE123')
            ->assertOk()
            ->assertSeeText('CHALLENGE123');

        $log = WhatsAppMessageLog::create([
            'phone_number' => '919876543210',
            'message_type' => 'first_order_delivered',
            'template_category' => 'marketing',
            'template_name' => 'puredesi_loyalty_first_order',
            'template_language' => 'en',
            'meta_message_id' => 'wamid.STATUS_TRACK_1',
            'status' => 'Sent',
            'sent_at' => now(),
        ]);

        // Invalid signature rejected
        $deliveredPayload = json_encode([
            'entry' => [[
                'changes' => [[
                    'value' => [
                        'statuses' => [[
                            'id' => 'wamid.STATUS_TRACK_1',
                            'status' => 'delivered',
                            'timestamp' => (string) time(),
                            'recipient_id' => '919876543210',
                        ]],
                    ],
                ]],
            ]],
        ], JSON_THROW_ON_ERROR);

        $this->call('POST', '/api/webhooks/whatsapp', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_HUB_SIGNATURE_256' => 'sha256=invalidsig',
        ], $deliveredPayload)->assertStatus(403);

        // Valid delivered webhook
        $sig = 'sha256=' . hash_hmac('sha256', $deliveredPayload, 'meta_app_secret_key_xyz');
        $this->call('POST', '/api/webhooks/whatsapp', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_HUB_SIGNATURE_256' => $sig,
        ], $deliveredPayload)->assertOk();

        $this->assertSame('Delivered', $log->fresh()->status);
        $this->assertNotNull($log->fresh()->delivered_at);

        // Duplicate delivered webhook is safely ignored
        $this->call('POST', '/api/webhooks/whatsapp', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_HUB_SIGNATURE_256' => $sig,
        ], $deliveredPayload)->assertOk();

        // Read webhook
        $readPayload = json_encode([
            'entry' => [[
                'changes' => [[
                    'value' => [
                        'statuses' => [[
                            'id' => 'wamid.STATUS_TRACK_1',
                            'status' => 'read',
                            'timestamp' => (string) (time() + 10),
                            'recipient_id' => '919876543210',
                        ]],
                    ],
                ]],
            ]],
        ], JSON_THROW_ON_ERROR);

        $readSig = 'sha256=' . hash_hmac('sha256', $readPayload, 'meta_app_secret_key_xyz');
        $this->call('POST', '/api/webhooks/whatsapp', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_HUB_SIGNATURE_256' => $readSig,
        ], $readPayload)->assertOk();

        $this->assertSame('Read', $log->fresh()->status);
        $this->assertNotNull($log->fresh()->read_at);

        // Failure webhook for another message
        $failLog = WhatsAppMessageLog::create([
            'phone_number' => '919876543210',
            'message_type' => 'first_order_delivered',
            'template_category' => 'marketing',
            'template_name' => 'puredesi_loyalty_first_order',
            'template_language' => 'en',
            'meta_message_id' => 'wamid.STATUS_FAIL_1',
            'status' => 'Sent',
        ]);

        $failPayload = json_encode([
            'entry' => [[
                'changes' => [[
                    'value' => [
                        'statuses' => [[
                            'id' => 'wamid.STATUS_FAIL_1',
                            'status' => 'failed',
                            'timestamp' => (string) time(),
                            'errors' => [[
                                'code' => 131026,
                                'title' => 'Message undeliverable',
                            ]],
                        ]],
                    ],
                ]],
            ]],
        ], JSON_THROW_ON_ERROR);

        $failSig = 'sha256=' . hash_hmac('sha256', $failPayload, 'meta_app_secret_key_xyz');
        $this->call('POST', '/api/webhooks/whatsapp', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_HUB_SIGNATURE_256' => $failSig,
        ], $failPayload)->assertOk();

        $this->assertSame('Failed', $failLog->fresh()->status);
        $this->assertSame('131026', $failLog->fresh()->error_code);
    }

    public function test_queue_retry_failure_handling_and_preventing_duplicate_retry_sends(): void
    {
        $headers = $this->adminHeaders();
        $this->enableWhatsAppSettings();

        // First call: permanent Meta error -> marks Failed; Second call (admin retry): succeeds
        Http::fake([
            'graph.facebook.com/*' => Http::sequence()
                ->push([
                    'error' => ['code' => 132001, 'message' => 'Template name does not exist in translation'],
                ], 400)
                ->push([
                    'messaging_product' => 'whatsapp',
                    'messages' => [['id' => 'wamid.RETRY_OK_1']],
                ], 200),
        ]);

        $log = WhatsAppMessageLog::create([
            'phone_number' => '919876543210',
            'message_type' => 'first_order_delivered',
            'template_category' => 'marketing',
            'template_name' => 'puredesi_loyalty_first_order',
            'template_language' => 'en',
            'message_payload' => [
                'messaging_product' => 'whatsapp',
                'recipient_type' => 'individual',
                'to' => '919876543210',
                'type' => 'template',
                'template' => ['name' => 'puredesi_loyalty_first_order', 'language' => ['code' => 'en'], 'components' => []],
            ],
            'status' => 'Queued',
            'is_test' => true,
        ]);

        SendWhatsAppMessageJob::dispatchSync($log->id);
        $this->assertSame('Failed', $log->fresh()->status);
        $this->assertSame('132001', $log->fresh()->error_code);

        $this->postJson("/api/admin/whatsapp/logs/{$log->id}/retry", [], $headers)
            ->assertOk();

        $this->assertSame('Sent', $log->fresh()->status);
        $this->assertSame('wamid.RETRY_OK_1', $log->fresh()->metaMessageId ?? $log->fresh()->meta_message_id);

        // Retrying an already Sent message must be rejected to avoid duplicate sends
        $this->postJson("/api/admin/whatsapp/logs/{$log->id}/retry", [], $headers)
            ->assertStatus(422);
    }

    public function test_admin_authorization_and_customer_privacy_and_qr_verification(): void
    {
        // Unauthenticated admin endpoints
        $this->getJson('/api/admin/whatsapp/settings')->assertStatus(401);
        $this->getJson('/api/admin/loyalty/dashboard')->assertStatus(401);

        $customerA = User::create([
            'name' => 'Customer A',
            'email' => 'a@example.com',
            'phone' => '9811111111',
            'normalized_phone' => '919811111111',
            'password' => 'secret123',
            'role' => 'customer',
        ]);
        $customerB = User::create([
            'name' => 'Customer B',
            'email' => 'b@example.com',
            'phone' => '9822222222',
            'normalized_phone' => '919822222222',
            'password' => 'secret123',
            'role' => 'customer',
        ]);

        $tokenA = app(JwtService::class)->sign($customerA);
        $this->getJson('/api/admin/whatsapp/settings', ['Authorization' => "Bearer {$tokenA}"])->assertStatus(403);
        $this->getJson('/api/rewards/my')->assertStatus(401);

        // Create cycle & reward for Customer B
        $cycleB = LoyaltyCycle::create([
            'user_id' => $customerB->id,
            'cycle_number' => 1,
            'cycle_size' => 5,
            'completed_orders_count' => 5,
            'status' => 'unlocked',
            'qr_token' => LoyaltyCycle::generateQrToken(),
        ]);
        $rewardB = LoyaltyReward::create([
            'user_id' => $customerB->id,
            'loyalty_cycle_id' => $cycleB->id,
            'reward_code' => 'PD159-CUSTB1',
            'reward_amount' => 159,
            'min_order_amount' => 0,
            'status' => 'active',
            'issued_at' => now(),
            'expires_at' => now()->addDays(60),
        ]);

        // Customer A cannot see Customer B's reward or redeem it
        $myARes = $this->getJson('/api/rewards/my', ['Authorization' => "Bearer {$tokenA}"])->assertOk();
        $this->assertSame('a@example.com', $myARes->json('customer.email'));
        $this->assertCount(0, $myARes->json('rewards'));

        $this->postJson('/api/rewards/validate', [
            'couponCode' => $rewardB->reward_code,
            'subtotal' => 1190,
            'email' => 'a@example.com',
            'phone' => '9811111111',
        ])->assertStatus(422);

        // Verify by Order # + Contact grants Customer JWT
        $orderA = $this->createPaidOrder('a@example.com', '9811111111', true);
        $verifyRes = $this->postJson('/api/rewards/auth/verify-order', [
            'orderNumber' => $orderA->order_number,
            'contact' => '9811111111',
        ])->assertOk();
        $this->assertNotEmpty($verifyRes->json('token'));

        // Customer preferences opt-out
        $this->putJson('/api/rewards/preferences', [
            'whatsappMarketingConsent' => false,
        ], ['Authorization' => 'Bearer ' . $verifyRes->json('token')])
            ->assertOk()
            ->assertJsonPath('whatsapp.optedOut', true);
    }

    public function test_scheduler_reminders_and_cost_dashboard(): void
    {
        Queue::fake();
        $this->enableWhatsAppSettings();
        $headers = $this->adminHeaders();

        $consentedUser = User::create([
            'name' => 'Consented User',
            'email' => 'consented@example.com',
            'phone' => '9899999999',
            'normalized_phone' => '919899999999',
            'password' => 'secret123',
            'role' => 'customer',
            'whatsapp_marketing_consent' => true,
            'whatsapp_transactional_consent' => true,
            'whatsapp_consented_at' => now(),
        ]);

        WhatsAppConsent::create([
            'user_id' => $consentedUser->id,
            'phone_number' => '919899999999',
            'consent_given' => true,
            'marketing_consent' => true,
            'transactional_consent' => true,
            'consent_source' => 'checkout',
            'consented_at' => now(),
        ]);

        $optedOutUser = User::create([
            'name' => 'Opted Out User',
            'email' => 'optedout@example.com',
            'phone' => '9888888888',
            'normalized_phone' => '919888888888',
            'password' => 'secret123',
            'role' => 'customer',
            'whatsapp_marketing_consent' => false,
            'whatsapp_opted_out_at' => now(),
        ]);

        $cycleExpiring = LoyaltyCycle::create([
            'user_id' => $consentedUser->id,
            'cycle_number' => 1,
            'cycle_size' => 5,
            'completed_orders_count' => 5,
            'status' => 'unlocked',
            'qr_token' => LoyaltyCycle::generateQrToken(),
        ]);

        // Reward expiring in 5 days -> triggers final 7-day reminder
        $rewardFinal = LoyaltyReward::create([
            'user_id' => $consentedUser->id,
            'loyalty_cycle_id' => $cycleExpiring->id,
            'reward_code' => 'PD159-REMIND7',
            'reward_amount' => 159,
            'min_order_amount' => 0,
            'status' => 'active',
            'issued_at' => now()->subDays(85),
            'expires_at' => now()->addDays(5),
        ]);

        // Opted-out user reward -> must NEVER receive reminder
        $cycleOptOut = LoyaltyCycle::create([
            'user_id' => $optedOutUser->id,
            'cycle_number' => 1,
            'cycle_size' => 5,
            'completed_orders_count' => 5,
            'status' => 'unlocked',
            'qr_token' => LoyaltyCycle::generateQrToken(),
        ]);
        LoyaltyReward::create([
            'user_id' => $optedOutUser->id,
            'loyalty_cycle_id' => $cycleOptOut->id,
            'reward_code' => 'PD159-NOOPT',
            'reward_amount' => 159,
            'min_order_amount' => 0,
            'status' => 'active',
            'issued_at' => now()->subDays(85),
            'expires_at' => now()->addDays(5),
        ]);

        $this->artisan('loyalty:send-reminders')->assertSuccessful();

        $this->assertNotNull($rewardFinal->fresh()->reminded_final_at);
        $this->assertSame(1, WhatsAppMessageLog::query()->where('message_type', 'expiry_reminder_7d')->count());
        Queue::assertPushed(SendWhatsAppMessageJob::class, 1);

        // Running scheduler again does NOT send duplicate reminder
        $this->artisan('loyalty:send-reminders')->assertSuccessful();
        $this->assertSame(1, WhatsAppMessageLog::query()->where('message_type', 'expiry_reminder_7d')->count());

        // Cost tracking dashboard endpoint
        $this->getJson('/api/admin/whatsapp/dashboard', $headers)
            ->assertOk()
            ->assertJsonPath('costTracking.isEstimate', true)
            ->assertJsonPath('costTracking.currency', 'INR');
    }

    public function test_async_queue_dispatch_retry_backoff_cancel_csv_export_and_failed_payment_preserves_coupon(): void
    {
        $headers = $this->adminHeaders();
        $this->enableWhatsAppSettings();

        // 1. Verify order delivery dispatches queued job asynchronously rather than blocking HTTP request
        Queue::fake();
        $order = $this->createPaidOrder('queue@example.com', '9812345678', true);
        $this->patchJson("/api/orders/{$order->id}/status", ['orderStatus' => 'delivered'], $headers)->assertOk();
        Queue::assertPushed(SendWhatsAppMessageJob::class, 1);

        $queuedLog = WhatsAppMessageLog::query()->where('order_id', $order->id)->firstOrFail();
        $this->assertSame('Queued', $queuedLog->status);

        // Cancel pending/queued message
        $this->postJson("/api/admin/whatsapp/logs/{$queuedLog->id}/cancel", [], $headers)
            ->assertOk()
            ->assertJsonPath('log.status', 'Cancelled');

        // CSV Export works
        $csvRes = $this->get('/api/admin/whatsapp/logs/export', $headers)->assertOk();
        $this->assertStringContainsString('text/csv', (string) $csvRes->headers->get('Content-Type'));

        // 2. Transient 500 error triggers retry increment without marking Failed until max retries exhausted
        Http::fake([
            'graph.facebook.com/*' => Http::response(['error' => ['code' => 2, 'message' => 'Temporary Meta error']], 500),
        ]);

        $retryLog = WhatsAppMessageLog::create([
            'phone_number' => '919812345678',
            'message_type' => 'first_order_delivered',
            'template_category' => 'marketing',
            'template_name' => 'puredesi_loyalty_first_order',
            'template_language' => 'en',
            'message_payload' => [
                'messaging_product' => 'whatsapp',
                'recipient_type' => 'individual',
                'to' => '919812345678',
                'type' => 'template',
                'template' => ['name' => 'puredesi_loyalty_first_order', 'language' => ['code' => 'en'], 'components' => []],
            ],
            'status' => 'Queued',
            'is_test' => true,
        ]);

        $job = new SendWhatsAppMessageJob($retryLog->id);
        $job->handle(app(\App\Services\WhatsAppCloudApiService::class), app(\App\Services\WhatsAppConsentService::class));
        $this->assertSame('Queued', $retryLog->fresh()->status);
        $this->assertSame(1, $retryLog->fresh()->retry_count);

        // 3. Failed Razorpay payment does NOT redeem a customer's active reward coupon
        $user = User::query()->where('email', 'queue@example.com')->firstOrFail();
        $cycle = LoyaltyCycle::query()->where('user_id', $user->id)->firstOrFail();
        $reward = LoyaltyReward::create([
            'user_id' => $user->id,
            'loyalty_cycle_id' => $cycle->id,
            'reward_code' => 'PD159-KEEP1',
            'reward_amount' => 159,
            'min_order_amount' => 0,
            'status' => 'active',
            'issued_at' => now(),
            'expires_at' => now()->addDays(30),
        ]);

        $createFail = $this->postJson('/api/payments/razorpay/create-order', [
            'items' => [['productId' => 'a2-gir-cow-ghee', 'name' => 'Ghee', 'size' => '500 ml', 'price' => 1190, 'qty' => 1]],
            'shippingAddress' => [
                'fullName' => 'Queue User',
                'email' => 'queue@example.com',
                'phone' => '9812345678',
                'addressLine' => '10 MG Road',
                'city' => 'Indore',
                'state' => 'MP',
                'pincode' => '452001',
            ],
            'couponCode' => 'PD159-KEEP1',
        ])->assertStatus(201);

        $this->postJson('/api/payments/razorpay/verify', [
            'orderId' => $createFail->json('order._id'),
            'razorpay_order_id' => $createFail->json('razorpayOrder.id'),
            'razorpay_payment_id' => '',
            'razorpay_signature' => 'bad_sig',
        ])->assertStatus(400);

        $this->assertSame('active', $reward->fresh()->status);

        // 4. Customer OTP + QR + Admin Loyalty endpoints
        Mail::fake();
        $this->postJson('/api/rewards/auth/request-otp', ['identifier' => 'queue@example.com'])->assertOk();
        $this->assertSame(1, CustomerOtpToken::query()->where('user_id', $user->id)->count());

        $token = app(JwtService::class)->sign($user);
        $qrRes = $this->get('/api/rewards/my/qr', ['Authorization' => "Bearer {$token}"])->assertOk();
        $this->assertStringContainsString('<svg', $qrRes->getContent());

        $this->getJson('/api/admin/loyalty/cycles', $headers)->assertOk();
        $this->getJson('/api/admin/loyalty/rewards', $headers)->assertOk();
        $this->get("/api/admin/loyalty/cycles/{$cycle->id}/qr", $headers)->assertOk();
        $this->get("/api/admin/loyalty/cycles/{$cycle->id}/thank-you-card-pdf", $headers)->assertOk();
    }

    public function test_manual_whatsapp_mode_prepares_wa_me_drafts_without_auto_sending_or_api_plan(): void
    {
        $headers = $this->adminHeaders();

        // Default sendingMode is 'manual'
        $this->getJson('/api/admin/whatsapp/settings', $headers)
            ->assertOk()
            ->assertJsonPath('settings.sendingMode', 'manual');

        // Enable WhatsApp in manual mode WITHOUT any Meta API credentials
        $this->putJson('/api/admin/whatsapp/settings', [
            'enabled' => true,
            'sendingMode' => 'manual',
        ], $headers)->assertOk()->assertJsonPath('settings.sendingMode', 'manual');

        $this->putJson('/api/admin/loyalty/settings', [
            'whatsappEnabled' => true,
        ], $headers)->assertOk();

        Queue::fake();
        Http::fake();

        $order = $this->createPaidOrder('manual@example.com', '9811223344', true);
        $this->patchJson("/api/orders/{$order->id}/status", ['orderStatus' => 'delivered'], $headers)->assertOk();

        // No Meta API HTTP request or queued auto-send job should fire
        Queue::assertNothingPushed();
        Http::assertNothingSent();

        $log = WhatsAppMessageLog::query()->where('order_id', $order->id)->firstOrFail();
        $this->assertSame('Pending', $log->status);
        $this->assertEquals(0.0, $log->estimated_cost);
        $this->assertStringContainsString('Hi Ananya Sharma!', (string) $log->rendered_preview);

        $logsRes = $this->getJson('/api/admin/whatsapp/logs?status=Pending', $headers)
            ->assertOk()
            ->assertJsonPath('meta.total', 1);

        $waMeUrl = $logsRes->json('data.0.waMeUrl');
        $this->assertStringStartsWith('https://wa.me/919811223344?text=', (string) $waMeUrl);

        // Admin manually sends in WhatsApp and marks as Sent
        $this->postJson("/api/admin/whatsapp/logs/{$log->id}/mark-sent", [], $headers)
            ->assertOk()
            ->assertJsonPath('log.status', 'Sent')
            ->assertJsonPath('log.estimatedCost', 0);

        // Admin can also compose a manual draft for a non-consented order with a clear consent warning
        $noConsentOrder = $this->createPaidOrder('nocheck@example.com', '9800112233', false);
        $this->postJson('/api/admin/whatsapp/manual-draft', [
            'orderId' => $noConsentOrder->id,
        ], $headers)
            ->assertStatus(201)
            ->assertJsonPath('consentAllowed', false);
    }
}
