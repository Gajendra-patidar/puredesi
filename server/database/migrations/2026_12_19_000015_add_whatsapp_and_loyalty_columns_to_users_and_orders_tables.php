<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            if (! Schema::hasColumn('users', 'phone')) {
                $table->string('phone', 32)->nullable()->after('email')->index();
            }
            if (! Schema::hasColumn('users', 'normalized_phone')) {
                $table->string('normalized_phone', 32)->nullable()->after('phone')->index();
            }
            if (! Schema::hasColumn('users', 'whatsapp_marketing_consent')) {
                $table->boolean('whatsapp_marketing_consent')->default(false)->after('role');
            }
            if (! Schema::hasColumn('users', 'whatsapp_transactional_consent')) {
                $table->boolean('whatsapp_transactional_consent')->default(false)->after('whatsapp_marketing_consent');
            }
            if (! Schema::hasColumn('users', 'whatsapp_consented_at')) {
                $table->timestamp('whatsapp_consented_at')->nullable()->after('whatsapp_transactional_consent');
            }
            if (! Schema::hasColumn('users', 'whatsapp_opted_out_at')) {
                $table->timestamp('whatsapp_opted_out_at')->nullable()->after('whatsapp_consented_at');
            }
            if (! Schema::hasColumn('users', 'whatsapp_consent_source')) {
                $table->string('whatsapp_consent_source', 64)->nullable()->after('whatsapp_opted_out_at');
            }
        });

        Schema::table('orders', function (Blueprint $table): void {
            if (! Schema::hasColumn('orders', 'user_id')) {
                $table->foreignId('user_id')->nullable()->after('order_number')->constrained('users')->nullOnDelete();
            }
            if (! Schema::hasColumn('orders', 'whatsapp_consent')) {
                $table->boolean('whatsapp_consent')->default(false)->after('shiprocket_awb_code');
            }
            if (! Schema::hasColumn('orders', 'whatsapp_consent_at')) {
                $table->timestamp('whatsapp_consent_at')->nullable()->after('whatsapp_consent');
            }
            if (! Schema::hasColumn('orders', 'whatsapp_consent_source')) {
                $table->string('whatsapp_consent_source', 64)->nullable()->after('whatsapp_consent_at');
            }
            if (! Schema::hasColumn('orders', 'coupon_code')) {
                $table->string('coupon_code', 64)->nullable()->after('whatsapp_consent_source')->index();
            }
            if (! Schema::hasColumn('orders', 'discount_amount')) {
                $table->decimal('discount_amount', 12, 2)->default(0)->after('coupon_code');
            }
            if (! Schema::hasColumn('orders', 'loyalty_reward_id')) {
                $table->unsignedBigInteger('loyalty_reward_id')->nullable()->after('discount_amount')->index();
            }
            if (! Schema::hasColumn('orders', 'loyalty_cycle_id')) {
                $table->unsignedBigInteger('loyalty_cycle_id')->nullable()->after('loyalty_reward_id')->index();
            }
            if (! Schema::hasColumn('orders', 'loyalty_step')) {
                $table->unsignedInteger('loyalty_step')->nullable()->after('loyalty_cycle_id');
            }
            if (! Schema::hasColumn('orders', 'loyalty_counted_at')) {
                $table->timestamp('loyalty_counted_at')->nullable()->after('loyalty_step');
            }
            if (! Schema::hasColumn('orders', 'is_test_order')) {
                $table->boolean('is_test_order')->default(false)->after('loyalty_counted_at');
            }
            if (! Schema::hasColumn('orders', 'is_admin_created')) {
                $table->boolean('is_admin_created')->default(false)->after('is_test_order');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            if (Schema::hasColumn('orders', 'user_id')) {
                $table->dropConstrainedForeignId('user_id');
            }
            foreach ([
                'whatsapp_consent',
                'whatsapp_consent_at',
                'whatsapp_consent_source',
                'coupon_code',
                'discount_amount',
                'loyalty_reward_id',
                'loyalty_cycle_id',
                'loyalty_step',
                'loyalty_counted_at',
                'is_test_order',
                'is_admin_created',
            ] as $col) {
                if (Schema::hasColumn('orders', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::table('users', function (Blueprint $table): void {
            foreach ([
                'phone',
                'normalized_phone',
                'whatsapp_marketing_consent',
                'whatsapp_transactional_consent',
                'whatsapp_consented_at',
                'whatsapp_opted_out_at',
                'whatsapp_consent_source',
            ] as $col) {
                if (Schema::hasColumn('users', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
