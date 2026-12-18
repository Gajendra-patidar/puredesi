<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shipments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
            $table->string('courier', 50)->default('shadowfax')->index();
            $table->string('client_order_id')->unique();
            $table->string('awb_number')->nullable()->unique();
            $table->string('shipment_status', 64)->default('pending')->index();
            $table->string('payment_mode', 20)->default('prepaid');
            $table->decimal('cod_amount', 12, 2)->default(0);
            $table->decimal('shipping_charge', 12, 2)->nullable();
            $table->json('pickup_address')->nullable();
            $table->json('delivery_address')->nullable();
            $table->json('request_payload')->nullable();
            $table->json('response_payload')->nullable();
            $table->json('tracking_payload')->nullable();
            $table->text('label_url')->nullable();
            $table->timestamp('label_expires_at')->nullable();
            $table->json('pod_payload')->nullable();
            $table->string('cancellation_reason', 255)->nullable();
            $table->timestamp('booked_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();

            $table->index(['order_id', 'courier']);
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shipments');
    }
};
