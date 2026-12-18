<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reward_redemption_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('reward_id')->constrained('customer_reward_codes')->cascadeOnDelete();
            $table->unsignedBigInteger('order_id')->nullable()->index();
            $table->string('order_number', 64)->nullable()->index();
            $table->string('action', 40)->index();
            $table->string('actor_type', 24)->default('system');
            $table->string('actor_identifier', 191)->nullable();
            $table->decimal('cart_subtotal', 12, 2)->nullable();
            $table->decimal('discount_applied', 10, 2)->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->json('details')->nullable();
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reward_redemption_logs');
    }
};
