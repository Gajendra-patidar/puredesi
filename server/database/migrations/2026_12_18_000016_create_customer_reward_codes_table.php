<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customer_reward_codes', function (Blueprint $table) {
            $table->id();
            $table->string('reward_uid', 32)->unique();
            $table->string('coupon_code', 32)->unique();
            $table->string('qr_token', 64)->unique();

            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('original_order_id')->unique()->constrained('orders')->cascadeOnDelete();
            $table->string('original_order_number', 64)->index();

            $table->string('customer_name', 120);
            $table->string('customer_email', 191)->nullable()->index();
            $table->string('customer_phone', 20)->nullable()->index();
            $table->string('customer_identity_key', 64)->index();

            $table->decimal('discount_amount', 10, 2);
            $table->decimal('min_order_amount', 10, 2);
            $table->string('status', 24)->default('active')->index();

            $table->timestamp('issued_at');
            $table->timestamp('expires_at')->index();

            $table->timestamp('reserved_at')->nullable();
            $table->unsignedBigInteger('reserved_for_order_id')->nullable()->index();

            $table->timestamp('redeemed_at')->nullable()->index();
            $table->unsignedBigInteger('redeemed_order_id')->nullable()->index();
            $table->string('redeemed_order_number', 64)->nullable()->index();
            $table->decimal('redeemed_discount_amount', 10, 2)->nullable();

            $table->string('qr_image_path', 255)->nullable();

            $table->string('whatsapp_status', 32)->default('not_sent')->index();
            $table->unsignedInteger('whatsapp_attempts')->default(0);
            $table->timestamp('last_whatsapp_sent_at')->nullable();

            $table->text('notes')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customer_reward_codes');
    }
};
