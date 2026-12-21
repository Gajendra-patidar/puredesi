<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('site_settings', 'media')) {
            Schema::table('site_settings', function (Blueprint $table) {
                $table->json('media')->nullable()->after('footer');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('site_settings', 'media')) {
            Schema::table('site_settings', function (Blueprint $table) {
                $table->dropColumn('media');
            });
        }
    }
};
