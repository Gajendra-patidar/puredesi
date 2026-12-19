<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('loyalty_settings', function (Blueprint $table): void {
            $table->id();
            $table->string('key', 32)->unique()->default('main');
            $table->boolean('is_enabled')->default(true);
            $table->unsignedInteger('cycle_size')->default(5);
            $table->decimal('reward_amount', 10, 2)->default(159.00);
            $table->decimal('min_order_amount', 10, 2)->default(0.00);
            $table->decimal('min_qualifying_order_amount', 10, 2)->default(0.00);
            $table->unsignedInteger('coupon_validity_days')->default(90);
            $table->boolean('auto_reset_cycle_on_redemption')->default(true);
            $table->boolean('count_admin_orders')->default(false);
            $table->boolean('count_test_orders')->default(false);
            $table->boolean('whatsapp_enabled')->default(false);
            $table->boolean('first_order_msg_enabled')->default(true);
            $table->boolean('progress_msg_enabled')->default(true);
            $table->boolean('reward_unlocked_msg_enabled')->default(true);
            $table->boolean('reminder_msg_enabled')->default(true);
            $table->boolean('require_whatsapp_consent')->default(true);
            $table->unsignedInteger('inactivity_reminder_days')->default(21);
            $table->unsignedInteger('expiry_reminder_days_primary')->default(30);
            $table->unsignedInteger('expiry_reminder_days_final')->default(7);
            $table->unsignedInteger('reminder_cooldown_hours')->default(72);
            $table->unsignedInteger('max_retries')->default(3);
            $table->json('retry_backoff_seconds')->nullable();
            $table->string('qr_base_url', 255)->nullable();
            $table->unsignedBigInteger('updated_by_user_id')->nullable();
            $table->timestamps();
        });

        Schema::create('loyalty_cycles', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedInteger('cycle_number')->default(1);
            $table->unsignedInteger('cycle_size')->default(5);
            $table->unsignedInteger('completed_orders_count')->default(0);
            $table->string('status', 32)->default('in_progress')->index();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('last_order_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('last_inactivity_reminded_at')->nullable();
            $table->string('qr_token', 64)->unique();
            $table->timestamps();

            $table->unique(['user_id', 'cycle_number']);
        });

        Schema::create('loyalty_order_stamps', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('order_id')->unique()->constrained('orders')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('loyalty_cycle_id')->constrained('loyalty_cycles')->cascadeOnDelete();
            $table->unsignedInteger('step_number');
            $table->string('status', 32)->default('counted')->index();
            $table->timestamp('counted_at');
            $table->timestamp('revoked_at')->nullable();
            $table->string('revoke_reason', 255)->nullable();
            $table->timestamps();

            $table->index(['loyalty_cycle_id', 'step_number']);
        });

        Schema::create('loyalty_rewards', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('loyalty_cycle_id')->unique()->constrained('loyalty_cycles')->cascadeOnDelete();
            $table->string('reward_code', 40)->unique();
            $table->decimal('reward_amount', 10, 2);
            $table->decimal('min_order_amount', 10, 2)->default(0.00);
            $table->string('status', 32)->default('active')->index();
            $table->timestamp('issued_at');
            $table->timestamp('expires_at')->nullable()->index();
            $table->timestamp('redeemed_at')->nullable();
            $table->foreignId('redeemed_order_id')->nullable()->constrained('orders')->nullOnDelete();
            $table->timestamp('reminded_primary_at')->nullable();
            $table->timestamp('reminded_final_at')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
        });

        Schema::create('customer_otp_tokens', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('identifier', 191)->index();
            $table->string('code_hash', 128);
            $table->timestamp('expires_at');
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('verified_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customer_otp_tokens');
        Schema::dropIfExists('loyalty_rewards');
        Schema::dropIfExists('loyalty_order_stamps');
        Schema::dropIfExists('loyalty_cycles');
        Schema::dropIfExists('loyalty_settings');
    }
};
