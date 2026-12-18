<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('site_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique()->default('main');
            $table->string('brand_name');
            $table->text('announcement_text');
            $table->decimal('free_shipping_threshold', 10, 2)->default(999);
            $table->decimal('shipping_fee', 10, 2)->default(79);
            $table->json('categories');
            $table->json('hero');
            $table->json('marquee_items');
            $table->json('heritage_banner');
            $table->json('bilona_steps');
            $table->json('lab_metrics');
            $table->json('contact');
            $table->json('footer');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('site_settings');
    }
};
