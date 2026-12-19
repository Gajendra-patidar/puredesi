<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('whatsapp_settings', function (Blueprint $table): void {
            if (! Schema::hasColumn('whatsapp_settings', 'sending_mode')) {
                $table->string('sending_mode', 32)->default('manual')->after('enabled');
            }
        });
    }

    public function down(): void
    {
        Schema::table('whatsapp_settings', function (Blueprint $table): void {
            if (Schema::hasColumn('whatsapp_settings', 'sending_mode')) {
                $table->dropColumn('sending_mode');
            }
        });
    }
};
