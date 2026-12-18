<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('slug')->unique();
            $table->string('name');
            $table->string('hindi_tag')->default('');
            $table->string('category')->index();
            $table->string('badge')->default('Pure Bilona');
            $table->decimal('rating', 3, 2)->default(4.90);
            $table->unsignedInteger('reviews')->default(0);
            $table->text('short_desc');
            $table->text('description');
            $table->string('image');
            $table->json('variants');
            $table->json('highlights')->nullable();
            $table->string('batch_no')->default('PD-2612');
            $table->string('smoke_point')->default('250°C');
            $table->json('nutrition')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};
