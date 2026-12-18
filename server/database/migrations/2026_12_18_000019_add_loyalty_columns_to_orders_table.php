<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'user_id')) {
                $table->unsignedBigInteger('user_id')->nullable()->after('order_number')->index();
            }
            if (! Schema::hasColumn('orders', 'customer_email')) {
                $table->string('customer_email', 191)->nullable()->after('shipping_address')->index();
            }
            if (! Schema::hasColumn('orders', 'customer_phone')) {
                $table->string('customer_phone', 20)->nullable()->after('customer_email')->index();
            }
            if (! Schema::hasColumn('orders', 'discount_amount')) {
                $table->decimal('discount_amount', 12, 2)->default(0)->after('subtotal');
            }
            if (! Schema::hasColumn('orders', 'coupon_code')) {
                $table->string('coupon_code', 32)->nullable()->after('discount_amount')->index();
            }
            if (! Schema::hasColumn('orders', 'reward_id')) {
                $table->unsignedBigInteger('reward_id')->nullable()->after('coupon_code')->index();
            }
            if (! Schema::hasColumn('orders', 'delivered_at')) {
                $table->timestamp('delivered_at')->nullable()->after('order_status');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $cols = array_filter([
                'user_id',
                'customer_email',
                'customer_phone',
                'discount_amount',
                'coupon_code',
                'reward_id',
                'delivered_at',
            ], fn (string $c): bool => Schema::hasColumn('orders', $c));

            if (count($cols) > 0) {
                $table->dropColumn($cols);
            }
        });
    }
};
