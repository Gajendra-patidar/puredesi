<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('whatsapp_settings', function (Blueprint $table): void {
            $table->id();
            $table->string('key', 32)->unique()->default('main');
            $table->boolean('enabled')->default(false);
            $table->string('api_provider', 64)->default('meta_cloud_api');
            $table->string('environment', 32)->default('production');
            $table->string('api_version', 16)->default('v21.0');
            $table->string('business_account_id', 64)->nullable();
            $table->string('phone_number_id', 64)->nullable();
            $table->text('access_token_encrypted')->nullable();
            $table->text('webhook_verify_token_encrypted')->nullable();
            $table->text('app_secret_encrypted')->nullable();
            $table->string('default_language', 16)->default('en');
            $table->string('default_country_code', 8)->default('91');
            $table->unsignedInteger('api_timeout_seconds')->default(15);
            $table->unsignedInteger('max_retries')->default(3);
            $table->json('retry_backoff_seconds')->nullable();
            $table->unsignedInteger('rate_limit_per_minute')->default(60);
            $table->string('queue_connection', 32)->default('database');
            $table->string('queue_name', 64)->default('default');
            $table->boolean('consent_required')->default(true);
            $table->boolean('allow_text_fallback')->default(false);
            $table->json('templates')->nullable();
            $table->json('enabled_events')->nullable();
            $table->json('reminder_schedule')->nullable();
            $table->json('cost_rates')->nullable();
            $table->timestamp('last_connection_check_at')->nullable();
            $table->string('last_connection_status', 32)->nullable();
            $table->text('last_connection_error')->nullable();
            $table->timestamps();
        });

        Schema::create('whatsapp_consents', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('phone_number', 32)->index();
            $table->boolean('consent_given')->default(false);
            $table->boolean('marketing_consent')->default(false);
            $table->boolean('transactional_consent')->default(false);
            $table->string('consent_source', 64)->default('checkout');
            $table->timestamp('consented_at')->nullable();
            $table->timestamp('withdrawn_at')->nullable();
            $table->string('withdrawal_source', 64)->nullable();
            $table->string('withdrawal_reason', 255)->nullable();
            $table->unsignedBigInteger('last_order_id')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->timestamps();

            $table->unique(['phone_number']);
        });

        Schema::create('whatsapp_message_logs', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('customer_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('order_id')->nullable()->constrained('orders')->nullOnDelete();
            $table->foreignId('loyalty_cycle_id')->nullable()->constrained('loyalty_cycles')->nullOnDelete();
            $table->foreignId('reward_id')->nullable()->constrained('loyalty_rewards')->nullOnDelete();
            $table->string('phone_number', 32)->index();
            $table->string('message_type', 64)->index();
            $table->string('template_category', 32)->default('marketing')->index();
            $table->string('template_name', 128)->nullable();
            $table->string('template_language', 16)->default('en');
            $table->json('message_payload')->nullable();
            $table->text('rendered_preview')->nullable();
            $table->string('idempotency_key', 191)->nullable()->unique();
            $table->string('meta_message_id', 191)->nullable()->index();
            $table->string('status', 32)->default('Pending')->index();
            $table->string('error_code', 64)->nullable();
            $table->text('error_message')->nullable();
            $table->decimal('estimated_cost', 10, 4)->default(0);
            $table->string('cost_currency', 8)->default('INR');
            $table->boolean('is_test')->default(false);
            $table->timestamp('queued_at')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->timestamp('read_at')->nullable();
            $table->timestamp('failed_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->unsignedInteger('retry_count')->default(0);
            $table->json('webhook_payload')->nullable();
            $table->timestamps();

            $table->index(['created_at', 'status']);
        });

        Schema::create('whatsapp_webhook_events', function (Blueprint $table): void {
            $table->id();
            $table->string('event_hash', 64)->unique();
            $table->string('event_type', 48)->default('unknown');
            $table->string('meta_message_id', 191)->nullable()->index();
            $table->string('phone_number', 32)->nullable();
            $table->string('status', 32)->nullable();
            $table->json('payload');
            $table->string('processing_status', 32)->default('processed');
            $table->timestamp('processed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('whatsapp_webhook_events');
        Schema::dropIfExists('whatsapp_message_logs');
        Schema::dropIfExists('whatsapp_consents');
        Schema::dropIfExists('whatsapp_settings');
    }
};
