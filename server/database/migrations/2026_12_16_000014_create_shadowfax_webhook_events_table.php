<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shadowfax_webhook_events', function (Blueprint $table) {
            $table->id();
            $table->string('event_hash', 64)->unique();
            $table->string('awb_number')->nullable()->index();
            $table->string('client_order_id')->nullable()->index();
            $table->string('event', 64)->nullable();
            $table->string('status', 128)->nullable();
            $table->timestamp('event_timestamp')->nullable();
            $table->json('payload');
            $table->string('processing_status', 32)->default('pending')->index();
            $table->text('error_message')->nullable();
            $table->timestamp('processed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shadowfax_webhook_events');
    }
};
