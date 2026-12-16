<?php

namespace Tests\Feature;

use App\Models\Order;
use Database\Seeders\PureDesiSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use PDOException;
use Tests\TestCase;

class DatabaseErrorAndMigrationFallbackTest extends TestCase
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

    public function test_admin_and_blog_endpoints_tolerate_unmigrated_blog_and_shipment_tables(): void
    {
        Order::create([
            'order_number' => 'PD-900001',
            'items' => [
                ['productId' => 'a2-gir-cow-ghee', 'name' => 'A2 Gir Cow Cultured Bilona Ghee', 'size' => '500 ml', 'price' => 1190, 'qty' => 1],
            ],
            'shipping_address' => [
                'fullName' => 'Test User',
                'email' => 'test@example.com',
                'phone' => '9876543210',
                'addressLine' => '1 Test St',
                'city' => 'Indore',
                'state' => 'MP',
                'pincode' => '452016',
            ],
            'subtotal' => 1190,
            'shipping_fee' => 0,
            'total_amount' => 1190,
            'payment_method' => 'cod',
            'payment_status' => 'pending',
            'order_status' => 'placed',
        ]);

        $headers = $this->adminHeaders();

        Schema::dropIfExists('shipment_tracking_histories');
        Schema::dropIfExists('shipments');
        Schema::dropIfExists('blogs');

        $this->getJson('/api/orders', $headers)
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.orderNumber', 'PD-900001')
            ->assertJsonPath('0.shadowfaxShipment', null);

        $this->getJson('/api/admin/shadowfax/dashboard', $headers)
            ->assertOk()
            ->assertJsonPath('totalShipments', 0);

        $this->getJson('/api/blogs?all=true')
            ->assertOk()
            ->assertExactJson([]);

        $this->getJson('/api/blogs/missing-article')
            ->assertStatus(404);
    }

    public function test_exception_handler_distinguishes_query_errors_from_connection_errors(): void
    {
        Route::get('/api/_test/missing-table-query-error', function (): void {
            throw new QueryException(
                'mysql',
                'select * from `blogs`',
                [],
                new PDOException("SQLSTATE[42S02]: Base table or view not found: 1146 Table 'db.blogs' doesn't exist")
            );
        });

        Route::get('/api/_test/connection-refused-query-error', function (): void {
            throw new QueryException(
                'mysql',
                'select 1',
                [],
                new PDOException('SQLSTATE[HY000] [2002] Connection refused')
            );
        });

        Route::get('/api/_test/quota-limit-error', function (): void {
            throw new PDOException("SQLSTATE[HY000] [1226] User has exceeded the 'max_connections_per_hour' resource");
        });

        $this->getJson('/api/_test/missing-table-query-error')
            ->assertStatus(500);

        $this->getJson('/api/_test/connection-refused-query-error')
            ->assertStatus(503)
            ->assertJson([
                'ok' => false,
                'code' => 'DB_UNAVAILABLE',
                'message' => 'Database service is temporarily unavailable. Please try again shortly.',
            ]);

        $this->getJson('/api/_test/quota-limit-error')
            ->assertStatus(503)
            ->assertJson([
                'ok' => false,
                'code' => 'DB_CONNECTION_LIMIT',
            ]);
    }
}
