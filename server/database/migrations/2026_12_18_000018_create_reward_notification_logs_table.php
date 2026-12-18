<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reward_notification_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('reward_id')->constrained('customer_reward_codes')->cascadeOnDelete();
            $table->string('channel', 24)->default('whatsapp');
            $table->string('notification_type', 40)->index();
            $table->string('recipient', 191);
            $table->string('provider', 40)->default('meta_cloud');
            $table->string('template_name', 120)->nullable();
            $table->string('provider_message_id', 191)->nullable()->index();
            $table->string('status', 24)->default('queued')->index();
            $table->unsignedInteger('attempts')->default(1);
            $table->text('error_message')->nullable();
            $table->json('request_payload')->nullable();
            $table->json('response_payload')->nullable();
            $table->timestamp('scheduled_for')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->timestamp('read_at')->nullable();
            $table->timestamp('failed_at')->nullable();
            $table->timestamps();

            $table->index(['reward_id', 'notification_type', 'status'], 'reward_notif_type_status_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reward_notification_logs');
    }
};
