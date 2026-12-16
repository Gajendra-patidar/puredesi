<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('blogs', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique();
            $table->string('title');
            $table->string('category')->default('Ayurveda & Wellness')->index();
            $table->string('author')->default('Pure Desi Editorial');
            $table->string('read_time')->default('4 min read');
            $table->string('image')->default('/images/a2-gir-ghee.jpg');
            $table->text('excerpt');
            $table->longText('content');
            $table->json('tags')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamp('published_at')->nullable()->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('blogs');
    }
};
