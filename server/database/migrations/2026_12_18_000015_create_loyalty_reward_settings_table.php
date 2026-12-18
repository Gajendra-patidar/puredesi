<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('loyalty_reward_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key', 64)->unique()->default('default');
            $table->boolean('is_enabled')->default(true);
            $table->decimal('reward_amount', 10, 2)->default(100);
            $table->decimal('min_order_amount', 10, 2)->default(999);
            $table->unsignedInteger('validity_days')->default(90);
            $table->string('code_prefix', 12)->default('PD');
            $table->boolean('first_order_only')->default(true);
            $table->decimal('min_qualifying_order_amount', 10, 2)->default(0);
            $table->boolean('require_paid_order')->default(true);
            $table->boolean('generate_after_delivery')->default(true);
            $table->json('eligible_product_codes')->nullable();
            $table->json('eligible_categories')->nullable();
            $table->boolean('allow_coupon_combination')->default(false);
            $table->boolean('enforce_customer_ownership')->default(true);
            $table->boolean('release_on_cancel_or_refund')->default(true);
            $table->unsignedInteger('reservation_ttl_minutes')->default(30);

            // WhatsApp Business API configuration
            $table->boolean('whatsapp_enabled')->default(false);
            $table->string('whatsapp_provider', 50)->default('meta_cloud');
            $table->string('whatsapp_api_url', 255)->nullable();
            $table->string('whatsapp_phone_number_id', 100)->nullable();
            $table->string('whatsapp_sender_number', 32)->nullable();
            $table->text('whatsapp_access_token_encrypted')->nullable();
            $table->text('whatsapp_app_secret_encrypted')->nullable();
            $table->string('whatsapp_verify_token', 120)->nullable();
            $table->string('whatsapp_template_name', 120)->default('pure_desi_loyalty_reward');
            $table->string('whatsapp_template_language', 20)->default('en');
            $table->boolean('whatsapp_send_on_activation')->default(true);
            $table->json('whatsapp_reminder_days_before')->nullable();
            $table->unsignedInteger('whatsapp_max_attempts')->default(3);

            // QR landing page & print card design
            $table->json('qr_landing_config')->nullable();
            $table->json('card_design_config')->nullable();

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('loyalty_reward_settings');
    }
};
