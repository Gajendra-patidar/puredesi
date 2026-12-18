<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\JwtService;
use Database\Seeders\PureDesiSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

class PureDesiApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(PureDesiSeeder::class);
    }

    private function adminToken(): string
    {
        $response = $this->postJson('/api/auth/login', [
            'email' => 'admin@puredesi.in',
            'password' => 'PureDesi@2026',
        ]);

        $response->assertOk()->assertJsonStructure([
            'token',
            'user' => ['id', 'name', 'email', 'role'],
        ]);

        return (string) $response->json('token');
    }

    public function test_health_and_seeded_public_endpoints(): void
    {
        $this->getJson('/api/health')
            ->assertOk()
            ->assertJson([
                'ok' => true,
                'service' => 'Pure Desi Laravel API',
                'dbConnected' => true,
            ]);

        $products = $this->getJson('/api/products')
            ->assertOk()
            ->json();

        $this->assertCount(3, $products);
        $this->assertArrayHasKey('_id', $products[0]);
        $this->assertArrayHasKey('id', $products[0]);
        $this->assertEquals('a2-gir-cow-ghee', $products[0]['id']);

        $this->getJson('/api/products/a2-gir-cow-bilona-ghee')
            ->assertOk()
            ->assertJsonPath('id', 'a2-gir-cow-ghee');

        $this->getJson('/api/products/non-existent-slug')->assertStatus(404);

        $recipes = $this->getJson('/api/recipes')->assertOk()->json();
        $this->assertCount(3, $recipes);
        $this->assertArrayHasKey('_id', $recipes[0]);

        $this->getJson('/api/settings')
            ->assertOk()
            ->assertJsonPath('brandName', 'Pure देसी')
            ->assertJsonPath('freeShippingThreshold', 999);
    }

    public function test_admin_auth_guards_and_password_change(): void
    {
        $this->getJson('/api/auth/me')->assertStatus(401);
        $this->getJson('/api/orders', ['Authorization' => 'Bearer invalid.jwt.token'])->assertStatus(401);

        $customer = User::create([
            'name' => 'Customer',
            'email' => 'customer@example.com',
            'password' => 'secret123',
            'role' => 'customer',
        ]);
        $customerToken = app(JwtService::class)->sign($customer);

        $this->getJson('/api/orders', ['Authorization' => "Bearer {$customerToken}"])
            ->assertStatus(403);

        $token = $this->adminToken();
        $headers = ['Authorization' => "Bearer {$token}"];

        $this->getJson('/api/auth/me', $headers)
            ->assertOk()
            ->assertJsonPath('user.email', 'admin@puredesi.in')
            ->assertJsonPath('user.role', 'admin');

        $this->postJson('/api/auth/change-password', [
            'currentPassword' => 'WrongPassword',
            'newPassword' => 'NewPass@2026',
        ], $headers)->assertStatus(401);

        $this->postJson('/api/auth/change-password', [
            'currentPassword' => 'PureDesi@2026',
            'newPassword' => 'NewPass@2026',
        ], $headers)->assertOk();

        $this->postJson('/api/auth/login', [
            'email' => 'admin@puredesi.in',
            'password' => 'NewPass@2026',
        ])->assertOk();
    }

    public function test_cod_and_razorpay_checkout_shiprocket_tracking_and_admin_order_management(): void
    {
        $this->getJson('/api/payments/config')
            ->assertOk()
            ->assertJson([
                'configured' => false,
                'mode' => 'sandbox',
            ]);

        // COD order under free shipping threshold (999) -> shippingFee 79
        $codResponse = $this->postJson('/api/orders/cod', [
            'items' => [
                [
                    'productId' => 'a2-gir-cow-ghee',
                    'name' => 'A2 Gir Cow Cultured Bilona Ghee',
                    'size' => '250 ml',
                    'price' => 625,
                    'qty' => 1,
                    'image' => '/images/a2-gir-ghee.jpg',
                ],
            ],
            'shippingAddress' => [
                'fullName' => 'Aarav Patel',
                'email' => 'aarav@example.com',
                'phone' => '9876543210',
                'addressLine' => '12 Dairy Lane',
                'city' => 'Ahmedabad',
                'state' => 'Gujarat',
                'pincode' => '380001',
            ],
        ])->assertStatus(201);

        $codOrder = $codResponse->json('order');
        $this->assertEquals(625, $codOrder['subtotal']);
        $this->assertEquals(79, $codOrder['shippingFee']);
        $this->assertEquals(704, $codOrder['totalAmount']);
        $this->assertTrue($codOrder['shiprocketInfo']['synced']);
        $this->assertEquals('shipped', $codOrder['orderStatus']);

        // Track by orderNumber and by AWB code
        $this->getJson('/api/orders/track/' . $codOrder['orderNumber'])
            ->assertOk()
            ->assertJsonPath('order._id', $codOrder['_id'])
            ->assertJsonPath('liveTracking.mode', 'sandbox');

        $this->getJson('/api/orders/track/' . $codOrder['shiprocketInfo']['awbCode'])
            ->assertOk()
            ->assertJsonPath('order.orderNumber', $codOrder['orderNumber']);

        // Razorpay sandbox order above threshold (1190 >= 999) -> shippingFee 0
        $rzpCreate = $this->postJson('/api/payments/razorpay/create-order', [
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
                'fullName' => 'Meera Shah',
                'email' => 'meera@example.com',
                'phone' => '9825011111',
                'addressLine' => '45 Heritage Road',
                'city' => 'Surat',
                'state' => 'Gujarat',
                'pincode' => '395001',
            ],
        ])->assertStatus(201);

        $rzpOrder = $rzpCreate->json('order');
        $this->assertEquals(0, $rzpOrder['shippingFee']);
        $this->assertEquals(1190, $rzpOrder['totalAmount']);

        $this->postJson('/api/payments/razorpay/verify', [
            'orderId' => $rzpOrder['_id'],
            'razorpay_order_id' => $rzpCreate->json('razorpayOrder.id'),
            'razorpay_payment_id' => 'pay_sandbox_123456',
            'razorpay_signature' => 'sandbox_verified',
        ])
            ->assertOk()
            ->assertJsonPath('verified', true)
            ->assertJsonPath('order.paymentStatus', 'paid')
            ->assertJsonPath('order.orderStatus', 'shipped');

        $headers = ['Authorization' => 'Bearer ' . $this->adminToken()];

        $this->getJson('/api/orders/admin/stats', $headers)
            ->assertOk()
            ->assertJson([
                'totalOrders' => 2,
                'totalRevenue' => 1894,
                'paidOrders' => 1,
                'codOrders' => 1,
                'productCount' => 3,
                'activeProductCount' => 3,
                'recipeCount' => 3,
                'pendingShipments' => 0,
            ]);

        $this->patchJson("/api/orders/{$codOrder['_id']}/status", [
            'orderStatus' => 'delivered',
            'paymentStatus' => 'paid',
        ], $headers)
            ->assertOk()
            ->assertJsonPath('orderStatus', 'delivered')
            ->assertJsonPath('paymentStatus', 'paid');

        $this->postJson("/api/orders/{$codOrder['_id']}/shiprocket", [], $headers)
            ->assertOk()
            ->assertJsonPath('shiprocketInfo.synced', true);

        $this->deleteJson("/api/orders/{$codOrder['_id']}", [], $headers)->assertOk();
    }

    public function test_admin_crud_for_products_recipes_settings_inquiries_subscribers_and_upload(): void
    {
        $headers = ['Authorization' => 'Bearer ' . $this->adminToken()];

        // Product CRUD
        $createdProduct = $this->postJson('/api/products', [
            'name' => 'A2 Bilona Cow Ghee Trial Pack',
            'category' => 'A2 Cow Ghee',
            'shortDesc' => 'Trial jar of pure bilona ghee.',
            'description' => 'Trial jar of pure Vedic bilona ghee.',
            'image' => '/images/a2-gir-ghee.jpg',
            'variants' => [['size' => '100 ml', 'price' => 299, 'mrp' => 349, 'stock' => 20]],
        ], $headers)->assertStatus(201)->json();

        $this->putJson("/api/products/{$createdProduct['_id']}", [
            'isActive' => false,
        ], $headers)
            ->assertOk()
            ->assertJsonPath('isActive', false);

        $this->assertCount(3, $this->getJson('/api/products')->assertOk()->json());
        $this->assertCount(4, $this->getJson('/api/products?all=true')->assertOk()->json());

        $this->deleteJson("/api/products/{$createdProduct['_id']}", [], $headers)->assertOk();

        // Recipe CRUD
        $createdRecipe = $this->postJson('/api/recipes', [
            'title' => 'Dal Tadka with A2 Ghee',
            'benefit' => 'Enhances fat-soluble spice absorption.',
            'steps' => ['Heat ghee', 'Add cumin'],
        ], $headers)->assertStatus(201)->json();

        $this->putJson("/api/recipes/{$createdRecipe['_id']}", ['isActive' => false], $headers)
            ->assertOk()
            ->assertJsonPath('isActive', false);

        $this->deleteJson("/api/recipes/{$createdRecipe['_id']}", [], $headers)->assertOk();

        // SiteSettings update
        $this->putJson('/api/settings', [
            'freeShippingThreshold' => 1499,
            'shippingFee' => 99,
        ], $headers)
            ->assertOk()
            ->assertJsonPath('freeShippingThreshold', 1499)
            ->assertJsonPath('shippingFee', 99);

        // Inquiry & Subscriber CRUD
        $inquiry = $this->postJson('/api/inquiries', [
            'name' => 'Kiran',
            'email' => 'kiran@example.com',
            'message' => 'Wholesale query',
        ])->assertStatus(201)->json();

        $this->getJson('/api/inquiries', $headers)->assertOk()->assertJsonCount(1);
        $this->patchJson("/api/inquiries/{$inquiry['_id']}", ['status' => 'resolved'], $headers)
            ->assertOk()
            ->assertJsonPath('status', 'resolved');
        $this->deleteJson("/api/inquiries/{$inquiry['_id']}", [], $headers)->assertOk();

        $sub1 = $this->postJson('/api/subscribers', ['email' => 'Test@Example.com'])
            ->assertStatus(201)
            ->assertJsonPath('alreadySubscribed', false)
            ->json('subscriber');

        $this->postJson('/api/subscribers', ['email' => 'test@example.com'])
            ->assertOk()
            ->assertJsonPath('alreadySubscribed', true);

        $this->getJson('/api/subscribers', $headers)->assertOk()->assertJsonCount(1);
        $this->deleteJson("/api/subscribers/{$sub1['_id']}", [], $headers)->assertOk();

        // Product image upload
        $file = UploadedFile::fake()->image('ghee-jar.png', 100, 100);
        $uploadRes = $this->post('/api/upload/product-image', ['image' => $file], $headers)
            ->assertStatus(201)
            ->assertJsonStructure(['url', 'filename']);

        $uploadedPath = public_path('uploads/products/' . $uploadRes->json('filename'));
        $this->assertFileExists($uploadedPath);
        File::delete($uploadedPath);
    }

    public function test_firebase_notification_registration_and_all_order_triggers(): void
    {
        $this->getJson('/api/notifications/config')
            ->assertOk()
            ->assertJsonPath('projectId', 'puredesi-19946');

        // Anonymous callers cannot register admin role
        $this->postJson('/api/notifications/register', [
            'token' => 'fake_admin_attempt_token',
            'role' => 'admin',
        ])->assertStatus(403);

        $headers = ['Authorization' => 'Bearer ' . $this->adminToken()];

        // Admin registers device token
        $this->postJson('/api/notifications/register', [
            'token' => 'admin_device_token_abc',
            'role' => 'admin',
            'deviceLabel' => 'Admin Chrome',
        ], $headers)->assertStatus(201)->assertJsonPath('device.role', 'admin');

        // COD order with customer fcmToken triggers both admin and customer notification logs
        $codRes = $this->postJson('/api/orders/cod', [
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
                'fullName' => 'Rohan Desai',
                'email' => 'rohan@example.com',
                'phone' => '9876543210',
                'addressLine' => '7 Ashram Road',
                'city' => 'Ahmedabad',
                'state' => 'Gujarat',
                'pincode' => '380009',
            ],
            'fcmToken' => 'customer_cod_token_xyz',
        ])->assertStatus(201);

        $order = $codRes->json('order');

        // Status update, Shiprocket dispatch, and inquiry trigger notifications
        $this->patchJson("/api/orders/{$order['_id']}/status", [
            'orderStatus' => 'in_transit',
        ], $headers)->assertOk();

        $this->postJson("/api/orders/{$order['_id']}/shiprocket", [], $headers)->assertOk();

        $this->postJson('/api/inquiries', [
            'name' => 'Priya',
            'email' => 'priya@example.com',
            'topic' => 'Bulk Order',
            'message' => 'Need 20 jars',
        ])->assertStatus(201);

        $this->postJson('/api/notifications/test', [], $headers)->assertOk();

        $status = $this->getJson('/api/notifications/status', $headers)
            ->assertOk()
            ->assertJsonPath('adminDevices', 1)
            ->assertJsonPath('customerDevices', 1)
            ->json();

        $events = array_column($status['recentLogs'], 'event');
        $this->assertContains('order.placed', $events);
        $this->assertContains('order.status_updated', $events);
        $this->assertContains('order.shiprocket', $events);
        $this->assertContains('inquiry.created', $events);
        $this->assertContains('test.ping', $events);
    }
}
