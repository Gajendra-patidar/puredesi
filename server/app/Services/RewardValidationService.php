<?php

namespace App\Services;

use App\Models\CustomerRewardCode;
use App\Models\LoyaltyRewardSetting;
use App\Models\RewardRedemptionLog;
use Illuminate\Support\Facades\Schema;

class RewardValidationService
{
    public function __construct(
        private readonly PricingService $pricing,
    ) {}

    /**
     * Validate a reward coupon against server-side cart items, customer identity, expiry, and rules.
     *
     * @param  array<int, array<string, mixed>>  $items
     * @param  array<string, mixed>  $shippingAddress
     * @return array<string, mixed>
     */
    public function validateForCheckout(
        string $rawCode,
        array $items,
        array $shippingAddress = [],
        ?string $existingCouponCode = null,
        bool $requireIdentityMatch = false,
        ?int $forOrderId = null,
    ): array {
        $subtotal = $this->pricing->computeCartSubtotal($items);
        $code = strtoupper(trim($rawCode));

        if ($code === '') {
            return $this->fail('EMPTY_CODE', 'Please enter a reward coupon code.', $subtotal);
        }

        if (! Schema::hasTable('customer_reward_codes') || ! Schema::hasTable('loyalty_reward_settings')) {
            return $this->fail('UNAVAILABLE', 'Reward coupons are temporarily unavailable.', $subtotal);
        }

        $settings = LoyaltyRewardSetting::getOrCreateDefault();
        if (! $settings->is_enabled) {
            return $this->fail('PROGRAM_DISABLED', 'The loyalty reward program is currently paused.', $subtotal);
        }

        if (
            ! $settings->allow_coupon_combination
            && $existingCouponCode !== null
            && trim($existingCouponCode) !== ''
            && strcasecmp(trim($existingCouponCode), $code) !== 0
        ) {
            return $this->fail(
                'COMBINATION_NOT_ALLOWED',
                'Reward coupons cannot be combined with another coupon on the same order.',
                $subtotal
            );
        }

        /** @var CustomerRewardCode|null $reward */
        $reward = CustomerRewardCode::query()->where('coupon_code', $code)->first();
        if (! $reward) {
            return $this->fail('INVALID_CODE', 'Invalid coupon code. Please verify the code on your loyalty card.', $subtotal);
        }

        if ($forOrderId !== null && (int) $reward->original_order_id === $forOrderId) {
            return $this->fail('ORIGINAL_ORDER_FORBIDDEN', 'This reward coupon cannot be applied to the original qualifying order.', $subtotal, $reward);
        }

        // Release stale reservation automatically if past TTL
        if ($reward->status === CustomerRewardCode::STATUS_RESERVED && $reward->reserved_at !== null) {
            $ttl = max(5, (int) ($settings->reservation_ttl_minutes ?: 30));
            if ($reward->reserved_at->lt(now()->subMinutes($ttl)) && $reward->reserved_for_order_id !== $forOrderId) {
                $reward->status = $reward->isEffectivelyExpired()
                    ? CustomerRewardCode::STATUS_EXPIRED
                    : CustomerRewardCode::STATUS_ACTIVE;
                $reward->reserved_at = null;
                $reward->reserved_for_order_id = null;
                $reward->save();
            }
        }

        if ($reward->status === CustomerRewardCode::STATUS_REDEEMED) {
            return $this->fail('ALREADY_REDEEMED', 'This reward coupon has already been redeemed.', $subtotal, $reward);
        }

        if ($reward->status === CustomerRewardCode::STATUS_RESERVED && $reward->reserved_for_order_id !== $forOrderId) {
            return $this->fail(
                'COUPON_IN_USE',
                'This coupon is currently reserved in an active checkout. Complete or cancel that payment first.',
                $subtotal,
                $reward
            );
        }

        if (in_array($reward->status, [CustomerRewardCode::STATUS_DISABLED, CustomerRewardCode::STATUS_CANCELLED], true)) {
            return $this->fail('COUPON_INACTIVE', 'This reward coupon is no longer active.', $subtotal, $reward);
        }

        if ($reward->isEffectivelyExpired()) {
            if ($reward->status === CustomerRewardCode::STATUS_ACTIVE) {
                $reward->status = CustomerRewardCode::STATUS_EXPIRED;
                $reward->save();
            }

            return $this->fail(
                'COUPON_EXPIRED',
                'This reward coupon expired on ' . ($reward->expires_at?->format('d M Y') ?? 'expiry') . '.',
                $subtotal,
                $reward
            );
        }

        // Customer ownership check
        $email = CustomerRewardCode::normalizeEmail((string) ($shippingAddress['email'] ?? ''));
        $phone = CustomerRewardCode::normalizePhone((string) ($shippingAddress['phone'] ?? ''));
        $ownershipPending = false;

        if ($settings->enforce_customer_ownership) {
            $hasInputIdentity = $email !== '' || $phone !== '';
            $hasRewardIdentity = ! empty($reward->customer_email) || ! empty($reward->customer_phone);

            if ($hasRewardIdentity) {
                if (! $hasInputIdentity) {
                    if ($requireIdentityMatch) {
                        return $this->fail(
                            'IDENTITY_REQUIRED',
                            'Please provide your email or 10-digit mobile number to verify reward ownership.',
                            $subtotal,
                            $reward
                        );
                    }
                    $ownershipPending = true;
                } else {
                    $emailMatches = $email !== '' && ! empty($reward->customer_email) && hash_equals((string) $reward->customer_email, $email);
                    $phoneMatches = $phone !== '' && ! empty($reward->customer_phone) && hash_equals((string) $reward->customer_phone, $phone);

                    if (! $emailMatches && ! $phoneMatches) {
                        return $this->fail(
                            'OWNERSHIP_MISMATCH',
                            'This reward coupon is linked to a different Pure Desi customer email or mobile number.',
                            $subtotal,
                            $reward
                        );
                    }
                }
            }
        }

        $minOrder = (float) $reward->min_order_amount;
        if ($subtotal < $minOrder) {
            $shortfall = round($minOrder - $subtotal, 2);

            return [
                'valid' => false,
                'code' => 'MIN_ORDER_NOT_MET',
                'message' => 'Minimum order value of ₹' . number_format($minOrder, 0) . ' is required. Add ₹' . number_format($shortfall, 0) . ' more to apply this ₹' . number_format((float) $reward->discount_amount, 0) . ' reward.',
                'subtotal' => $subtotal,
                'minOrderAmount' => $minOrder,
                'shortfall' => $shortfall,
                'discountAmount' => 0.0,
                'finalSubtotal' => $subtotal,
                'ownershipPending' => $ownershipPending,
                'reward' => $reward->toPublicLandingArray(),
            ];
        }

        $discountAmount = round(min((float) $reward->discount_amount, $subtotal), 2);
        $finalSubtotal = round(max(0.0, $subtotal - $discountAmount), 2);

        return [
            'valid' => true,
            'code' => 'VALID',
            'message' => 'Reward coupon applied! You save ₹' . number_format($discountAmount, 0) . ' on this order.',
            'subtotal' => $subtotal,
            'minOrderAmount' => $minOrder,
            'shortfall' => 0.0,
            'discountAmount' => $discountAmount,
            'finalSubtotal' => $finalSubtotal,
            'ownershipPending' => $ownershipPending,
            'rewardModel' => $reward,
            'reward' => $reward->toPublicLandingArray(),
        ];
    }

    public function logValidationAttempt(
        ?CustomerRewardCode $reward,
        bool $success,
        string $reasonCode,
        float $subtotal,
        ?string $actorIdentifier = null,
        ?string $ip = null,
        ?string $userAgent = null
    ): void {
        if (! $reward) {
            return;
        }

        try {
            RewardRedemptionLog::create([
                'reward_id' => $reward->id,
                'action' => $success ? 'validated' : 'validation_failed',
                'actor_type' => 'customer',
                'actor_identifier' => $actorIdentifier,
                'cart_subtotal' => $subtotal,
                'discount_applied' => $success ? (float) $reward->discount_amount : 0.0,
                'ip_address' => $ip,
                'user_agent' => $userAgent ? mb_strimwidth($userAgent, 0, 250, '') : null,
                'details' => ['reasonCode' => $reasonCode],
            ]);
        } catch (\Throwable) {
            // Non-blocking audit log
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function fail(
        string $code,
        string $message,
        float $subtotal,
        ?CustomerRewardCode $reward = null
    ): array {
        return [
            'valid' => false,
            'code' => $code,
            'message' => $message,
            'subtotal' => $subtotal,
            'minOrderAmount' => $reward ? (float) $reward->min_order_amount : 0.0,
            'shortfall' => 0.0,
            'discountAmount' => 0.0,
            'finalSubtotal' => $subtotal,
            'ownershipPending' => false,
            'rewardModel' => $reward,
            'reward' => $reward?->toPublicLandingArray(),
        ];
    }
}
