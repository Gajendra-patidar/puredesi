<?php

namespace App\Events;

use App\Models\CustomerRewardCode;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class LoyaltyRewardIssued
{
    use Dispatchable, SerializesModels;

    public function __construct(public readonly CustomerRewardCode $reward) {}
}
