<?php

namespace App\Providers;

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Schema::defaultStringLength(191);

        if (! $this->app->runningInConsole() && ! $this->app->runningUnitTests()) {
            $marker = storage_path('framework/migrations_2026_12_16.done');
            if (! is_file($marker)) {
                try {
                    if (
                        ! Schema::hasTable('reviews')
                        || ! Schema::hasTable('fcm_tokens')
                        || ! Schema::hasTable('notification_logs')
                    ) {
                        Artisan::call('migrate', ['--force' => true]);
                    }

                    if (
                        Schema::hasTable('reviews')
                        && Schema::hasTable('fcm_tokens')
                        && Schema::hasTable('notification_logs')
                    ) {
                        @file_put_contents($marker, date('c'));
                    }
                } catch (\Throwable $e) {
                    Log::warning('Auto-migration check failed: ' . $e->getMessage());
                }
            }
        }
    }
}
