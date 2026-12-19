<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('loyalty:expire-rewards')->hourly()->withoutOverlapping();
Schedule::command('loyalty:send-reminders')->dailyAt('10:00')->withoutOverlapping();
