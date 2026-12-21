<?php

namespace Tests\Feature;

use App\Models\LoyaltyCycle;
use App\Models\LoyaltyOrderStamp;
use App\Models\Order;
use App\Models\Product;
use App\Services\LoyaltyRewardService;
use Database\Seeders\PureDesiSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

class WebsiteUpdatesTest extends TestCase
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

    public function test_multiple_media_upload_and_site_settings_bilona_gallery(): void
    {
        $headers = $this->adminHeaders();

        $files = [
            UploadedFile::fake()->image('bilona-step-1.png', 200, 200),
            UploadedFile::fake()->image('bilona-step-2.jpg', 200, 200),
        ];

        $uploadRes = $this->post('/api/upload/media', [
            'folder' => 'bilona',
            'images' => $files,
        ], $headers)->assertStatus(201);

        $uploaded = $uploadRes->json('files');
        $this->assertCount(2, $uploaded);
        $this->assertStringStartsWith('/uploads/bilona/', $uploaded[0]['url']);

        // Persist bilonaGallery & dynamic site images
        $this->putJson('/api/settings', [
            'media' => [
                'logo' => '/logo.png',
                'heroBackground' => $uploaded[0]['url'],
                'bilonaAutoScrollMs' => 2800,
                'bilonaGallery' => [
                    ['url' => $uploaded[0]['url'], 'caption' => 'Step 1: Curd Setting'],
                    ['url' => $uploaded[1]['url'], 'caption' => 'Step 2: Dawn Madhani Churning'],
                ],
            ],
        ], $headers)
            ->assertOk()
            ->assertJsonPath('media.bilonaAutoScrollMs', 2800)
            ->assertJsonCount(2, 'media.bilonaGallery');

        $this->getJson('/api/settings')
            ->assertOk()
            ->assertJsonPath('media.bilonaGallery.0.caption', 'Step 1: Curd Setting')
            ->assertJsonPath('media.bilonaGallery.1.caption', 'Step 2: Dawn Madhani Churning');

        foreach ($uploaded as $item) {
            $path = public_path('uploads/bilona/' . $item['filename']);
            $this->assertFileExists($path);
            File::delete($path);
        }
    }

    public function test_product_multiple_images_gallery_crud(): void
    {
        $headers = $this->adminHeaders();

        $created = $this->postJson('/api/products', [
            'name' => 'Multi Image A2 Cow Ghee',
            'category' => 'A2 Cow Ghee',
            'shortDesc' => 'Pure desi ghee with gallery images.',
            'description' => 'Full description.',
            'image' => '/images/a2-gir-ghee.jpg',
            'images' => [
                '/images/a2-gir-ghee.jpg',
                '/images/turmeric-ghee.jpg',
                '/images/real-bilona-churn.jpg',
            ],
            'variants' => [['size' => '500 ml', 'price' => 1190, 'mrp' => 1350, 'stock' => 20]],
        ], $headers)->assertStatus(201)->json();

        $this->assertCount(3, $created['images']);

        $this->getJson('/api/products/' . $created['slug'])
            ->assertOk()
            ->assertJsonCount(3, 'images')
            ->assertJsonPath('images.0', '/images/a2-gir-ghee.jpg')
            ->assertJsonPath('images.1', '/images/turmeric-ghee.jpg')
            ->assertJsonPath('images.2', '/images/real-bilona-churn.jpg');

        $this->putJson('/api/products/' . $created['_id'], [
            'image' => '/images/turmeric-ghee.jpg',
            'images' => ['/images/turmeric-ghee.jpg', '/images/a2-gir-ghee.jpg'],
        ], $headers)
            ->assertOk()
            ->assertJsonPath('image', '/images/turmeric-ghee.jpg')
            ->assertJsonCount(2, 'images');

        $this->assertSame(
            ['/images/turmeric-ghee.jpg', '/images/a2-gir-ghee.jpg'],
            Product::query()->find($created['_id'])->toArray()['images']
        );
    }

    public function test_track_order_updates_live_with_no_store_headers(): void
    {
        $headers = $this->adminHeaders();

        $order = Order::create([
            'order_number' => 'PD-TRACK1',
            'items' => [['productId' => 'a2-gir-cow-ghee', 'name' => 'A2 Ghee', 'size' => '500 ml', 'price' => 1190, 'qty' => 1]],
            'shipping_address' => ['fullName' => 'Ravi', 'email' => 'ravi@example.com', 'phone' => '9810012345', 'city' => 'Indore', 'state' => 'MP', 'pincode' => '452001'],
            'subtotal' => 1190,
            'shipping_fee' => 0,
            'total_amount' => 1190,
            'payment_method' => 'razorpay',
            'payment_status' => 'paid',
            'order_status' => 'placed',
        ]);

        foreach (['packed', 'shipped', 'in_transit', 'delivered'] as $status) {
            $this->patchJson("/api/orders/{$order->id}/status", ['orderStatus' => $status], $headers)
                ->assertOk()
                ->assertJsonPath('orderStatus', $status);

            $trackRes = $this->getJson("/api/orders/track/{$order->order_number}")
                ->assertOk()
                ->assertJsonPath('order.orderStatus', $status);

            $this->assertStringContainsString('no-store', (string) $trackRes->headers->get('Cache-Control'));
        }
    }

    public function test_first_circle_marked_completed_on_very_first_order_and_idempotent(): void
    {
        $headers = $this->adminHeaders();

        $order = Order::create([
            'order_number' => 'PD-FIRST1',
            'items' => [['productId' => 'a2-gir-cow-ghee', 'name' => 'A2 Ghee', 'size' => '500 ml', 'price' => 1190, 'qty' => 1]],
            'shipping_address' => ['fullName' => 'Sita', 'email' => 'sita@example.com', 'phone' => '9820099999', 'city' => 'Pune', 'state' => 'MH', 'pincode' => '411001'],
            'subtotal' => 1190,
            'shipping_fee' => 0,
            'total_amount' => 1190,
            'payment_method' => 'razorpay',
            'payment_status' => 'paid',
            'order_status' => 'packed',
        ]);

        $loyalty = app(LoyaltyRewardService::class);
        $result = $loyalty->processFirstOrder($order->id);

        $this->assertTrue($result['counted']);
        $this->assertSame(1, $order->fresh()->loyalty_step);

        $cycle = LoyaltyCycle::query()->firstOrFail();
        $this->assertSame(1, $cycle->completed_orders_count);
        $this->assertSame(1, LoyaltyOrderStamp::query()->where('status', 'counted')->count());

        // Marking delivered later must NOT double-count circle 1 -> 2
        $this->patchJson("/api/orders/{$order->id}/status", ['orderStatus' => 'delivered'], $headers)
            ->assertOk();
        $this->assertSame(1, $cycle->fresh()->completed_orders_count);
        $this->assertSame(1, LoyaltyOrderStamp::query()->where('status', 'counted')->count());

        // Cancelling revokes circle 1 cleanly and clears loyalty_counted_at
        $this->patchJson("/api/orders/{$order->id}/status", ['orderStatus' => 'cancelled'], $headers)
            ->assertOk();
        $this->assertSame(0, $cycle->fresh()->completed_orders_count);
        $this->assertNull($order->fresh()->loyalty_counted_at);
    }

    public function test_seo_keywords_and_google_logo_assets(): void
    {
        $this->assertFileExists(public_path('google-logo.png'));
        $this->assertFileExists(public_path('favicon-48x48.png'));
        $this->assertFileExists(public_path('favicon-96x96.png'));
        $this->assertFileExists(public_path('favicon-192x192.png'));
        $this->assertFileExists(public_path('favicon-512x512.png'));
        $this->assertFileExists(public_path('apple-touch-icon.png'));
        $this->assertFileExists(public_path('site.webmanifest'));
        $this->assertGreaterThan(0, File::size(public_path('favicon.ico')));

        [$w, $h] = getimagesize(public_path('google-logo.png'));
        $this->assertSame($w, $h, 'google-logo.png must be square (1:1) for Google Search');
        $this->assertSame(512, $w);

        $blade = File::get(resource_path('views/app.blade.php'));
        $this->assertStringContainsString('pure desi ghee', $blade);
        $this->assertStringContainsString('desi cow ghee', $blade);
        $this->assertStringContainsString('A2 cow ghee', $blade);
        $this->assertStringContainsString('https://pure-desi.com/google-logo.png', $blade);
        $this->assertStringContainsString('favicon-48x48.png', $blade);
        $this->assertStringContainsString('site.webmanifest', $blade);
    }
}
