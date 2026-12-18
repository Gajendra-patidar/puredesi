<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('shipment_tracking_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('shipment_id')->constrained('shipments')->cascadeOnDelete();
            $table->string('event_code', 64)->index();
            $table->string('status_label', 128);
            $table->string('location')->nullable();
            $table->text('remarks')->nullable();
            $table->timestamp('event_timestamp')->nullable()->index();
            $table->json('raw_payload')->nullable();
            $table->string('source', 32)->default('api');
            $table->timestamps();

            $table->index(['shipment_id', 'event_timestamp']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shipment_tracking_histories');
    }
};
