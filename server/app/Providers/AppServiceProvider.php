<?php

namespace App\Providers;

use App\Events\LoyaltyRewardIssued;
use App\Events\OrderDelivered;
use App\Listeners\GenerateLoyaltyRewardOnDelivery;
use App\Listeners\QueueRewardActivationNotification;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Event;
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

        Event::listen(OrderDelivered::class, GenerateLoyaltyRewardOnDelivery::class);
        Event::listen(LoyaltyRewardIssued::class, QueueRewardActivationNotification::class);

        if (! $this->app->runningInConsole() && ! $this->app->runningUnitTests()) {
            $migrationFiles = glob(database_path('migrations/*.php')) ?: [];
            $migrationNames = array_map('basename', $migrationFiles);
            sort($migrationNames);
            $schemaHash = md5(implode('|', $migrationNames));
            $marker = storage_path("framework/migrations_{$schemaHash}.done");

            if (! is_file($marker)) {
                $this->runPendingMigrationsOnce($marker);
            }
        }
    }

    private function runPendingMigrationsOnce(string $marker): void
    {
        $dir = dirname($marker);
        if (! is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }

        $lockHandle = @fopen(storage_path('framework/migrations.lock'), 'c');

        try {
            if ($lockHandle !== false) {
                @flock($lockHandle, LOCK_EX);
            }

            if (is_file($marker)) {
                return;
            }

            $exitCode = Artisan::call('migrate', ['--force' => true]);
            if ($exitCode === 0) {
                @file_put_contents($marker, date('c'));
            }
        } catch (\Throwable $e) {
            Log::warning('Auto-migration check failed: ' . $e->getMessage());
        } finally {
            if ($lockHandle !== false) {
                @flock($lockHandle, LOCK_UN);
                @fclose($lockHandle);
            }
        }
    }
}
