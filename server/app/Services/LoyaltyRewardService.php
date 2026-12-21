<?php

namespace App\Services;

use App\Models\LoyaltyCycle;
use App\Models\LoyaltyOrderStamp;
use App\Models\LoyaltyReward;
use App\Models\LoyaltySetting;
use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class LoyaltyRewardService
{
    public function __construct(
        private readonly CustomerResolverService $customerResolver,
        private readonly WhatsAppLoyaltyService $whatsAppLoyalty,
        private readonly PhoneNumberService $phoneService,
    ) {}

    /**
     * Evaluate whether an order qualifies for loyalty cycle counting.
     *
     * @return array{eligible: bool, reason: string}
     */
    public function isOrderEligible(Order $order, LoyaltySetting $settings, bool $requireDelivered = true): array
    {
        if (! $settings->is_enabled) {
            return ['eligible' => false, 'reason' => 'Loyalty program is currently disabled.'];
        }

        if (in_array($order->order_status, ['cancelled', 'returned'], true)) {
            return ['eligible' => false, 'reason' => 'Cancelled or returned orders are ineligible.'];
        }

        if ($requireDelivered && $order->order_status !== 'delivered') {
            return ['eligible' => false, 'reason' => 'Only delivered orders qualify for loyalty rewards.'];
        }

        if ($order->payment_status !== 'paid') {
            return ['eligible' => false, 'reason' => 'Only paid orders qualify for loyalty rewards.'];
        }

        if ($order->is_test_order && ! $settings->count_test_orders) {
            return ['eligible' => false, 'reason' => 'Test orders are excluded from loyalty counting.'];
        }

        if ($order->is_admin_created && ! $settings->count_admin_orders) {
            return ['eligible' => false, 'reason' => 'Admin-created orders are excluded from loyalty counting.'];
        }

        $minQualifying = (float) ($settings->min_qualifying_order_amount ?? 0);
        if ($minQualifying > 0 && (float) $order->subtotal < $minQualifying) {
            return ['eligible' => false, 'reason' => "Order subtotal below ₹{$minQualifying} qualifying threshold."];
        }

        return ['eligible' => true, 'reason' => 'Eligible delivered order.'];
    }

    /**
     * Mark circle 1 (out of 5) as completed upon the customer's very first eligible paid order,
     * even before it is marked delivered. Idempotent so marking it delivered later will not double-count.
     *
     * @return array{counted: bool, cycle: LoyaltyCycle|null, stamp: LoyaltyOrderStamp|null, reward: LoyaltyReward|null, reason: string}
     */
    public function processFirstOrder(int $orderId): array
    {
        $settings = LoyaltySetting::getOrCreateDefault();
        $result = DB::transaction(function () use ($orderId, $settings): array {
            /** @var Order|null $order */
            $order = Order::query()->whereKey($orderId)->lockForUpdate()->first();
            if (! $order) {
                return ['counted' => false, 'cycle' => null, 'stamp' => null, 'reward' => null, 'reason' => 'Order not found.'];
            }

            $existingStamp = LoyaltyOrderStamp::query()
                ->where('order_id', $order->id)
                ->lockForUpdate()
                ->first();

            if ($existingStamp || $order->loyalty_counted_at !== null) {
                return [
                    'counted' => false,
                    'cycle' => $order->loyaltyCycle,
                    'stamp' => $existingStamp,
                    'reward' => $order->loyaltyCycle?->reward,
                    'reason' => 'Order already counted for loyalty.',
                ];
            }

            $eligibility = $this->isOrderEligible($order, $settings, false);
            if (! $eligibility['eligible']) {
                return ['counted' => false, 'cycle' => null, 'stamp' => null, 'reward' => null, 'reason' => $eligibility['reason']];
            }

            $user = $this->customerResolver->resolveOrCreateFromOrder($order);
            if (! $user) {
                return ['counted' => false, 'cycle' => null, 'stamp' => null, 'reward' => null, 'reason' => 'Could not resolve customer.'];
            }

            // Only auto-complete step 1 immediately on the very first order of Cycle #1.
            $existingCyclesCount = LoyaltyCycle::query()->where('user_id', $user->id)->count();
            if ($existingCyclesCount > 1) {
                return ['counted' => false, 'cycle' => null, 'stamp' => null, 'reward' => null, 'reason' => 'Not the customer\'s first order cycle.'];
            }

            $cycle = $this->getOrCreateActiveCycleForUser($user, $settings);
            if (! $cycle || (int) $cycle->cycle_number !== 1 || (int) $cycle->completed_orders_count > 0) {
                return ['counted' => false, 'cycle' => $cycle, 'stamp' => null, 'reward' => null, 'reason' => 'First circle is already completed.'];
            }

            if (! $order->user_id) {
                $order->user_id = $user->id;
            }

            $cycle->completed_orders_count = 1;
            $cycle->last_order_at = now();
            if (! $cycle->started_at) {
                $cycle->started_at = now();
            }

            $reward = null;
            if ((int) $cycle->cycle_size <= 1) {
                $cycle->status = 'unlocked';
                $cycle->completed_at = now();
                $validityDays = max(1, (int) ($settings->coupon_validity_days ?: 90));
                $reward = LoyaltyReward::create([
                    'user_id' => $user->id,
                    'loyalty_cycle_id' => $cycle->id,
                    'reward_code' => LoyaltyReward::generateRewardCode((float) ($settings->reward_amount ?: 159)),
                    'reward_amount' => (float) ($settings->reward_amount ?: 159),
                    'min_order_amount' => (float) ($settings->min_order_amount ?: 0),
                    'status' => 'active',
                    'issued_at' => now(),
                    'expires_at' => now()->addDays($validityDays),
                ]);
            }

            $cycle->save();

            $stamp = LoyaltyOrderStamp::create([
                'order_id' => $order->id,
                'user_id' => $user->id,
                'loyalty_cycle_id' => $cycle->id,
                'step_number' => 1,
                'status' => 'counted',
                'counted_at' => now(),
            ]);

            $order->forceFill([
                'user_id' => $user->id,
                'loyalty_cycle_id' => $cycle->id,
                'loyalty_step' => 1,
                'loyalty_counted_at' => now(),
            ])->saveQuietly();

            return [
                'counted' => true,
                'cycle' => $cycle->fresh(),
                'stamp' => $stamp,
                'reward' => $reward?->fresh(),
                'user' => $user,
                'order' => $order->fresh(),
                'reason' => 'First order circle marked completed.',
            ];
        });

        if ($result['counted'] && isset($result['order'], $result['user'], $result['cycle'], $result['stamp'])) {
            $this->whatsAppLoyalty->queueOrderMilestoneMessage(
                order: $result['order'],
                user: $result['user'],
                cycle: $result['cycle'],
                stepNumber: 1,
                reward: $result['reward'],
            );
        }

        return [
            'counted' => $result['counted'],
            'cycle' => $result['cycle'],
            'stamp' => $result['stamp'],
            'reward' => $result['reward'],
            'reason' => $result['reason'],
        ];
    }

    /**
     * Idempotently count a delivered order toward the customer's 5-step loyalty cycle
     * and queue the appropriate WhatsApp milestone notification.
     *
     * @return array{counted: bool, cycle: LoyaltyCycle|null, stamp: LoyaltyOrderStamp|null, reward: LoyaltyReward|null, reason: string}
     */
    public function processDeliveredOrder(int $orderId): array
    {
        $settings = LoyaltySetting::getOrCreateDefault();
        $result = DB::transaction(function () use ($orderId, $settings): array {
            /** @var Order|null $order */
            $order = Order::query()->whereKey($orderId)->lockForUpdate()->first();
            if (! $order) {
                return ['counted' => false, 'cycle' => null, 'stamp' => null, 'reward' => null, 'reason' => 'Order not found.'];
            }

            $existingStamp = LoyaltyOrderStamp::query()
                ->where('order_id', $order->id)
                ->lockForUpdate()
                ->first();

            if ($existingStamp || $order->loyalty_counted_at !== null) {
                return [
                    'counted' => false,
                    'cycle' => $order->loyaltyCycle,
                    'stamp' => $existingStamp,
                    'reward' => $order->loyaltyCycle?->reward,
                    'reason' => 'Order already counted for loyalty.',
                ];
            }

            $eligibility = $this->isOrderEligible($order, $settings);
            if (! $eligibility['eligible']) {
                return ['counted' => false, 'cycle' => null, 'stamp' => null, 'reward' => null, 'reason' => $eligibility['reason']];
            }

            $user = $this->customerResolver->resolveOrCreateFromOrder($order);
            if (! $user) {
                return ['counted' => false, 'cycle' => null, 'stamp' => null, 'reward' => null, 'reason' => 'Could not resolve customer.'];
            }

            if (! $order->user_id) {
                $order->user_id = $user->id;
            }

            $cycle = $this->getOrCreateActiveCycleForUser($user, $settings);
            if (! $cycle) {
                return [
                    'counted' => false,
                    'cycle' => null,
                    'stamp' => null,
                    'reward' => null,
                    'reason' => 'Customer already has an unlocked reward pending redemption.',
                ];
            }

            $nextStep = min((int) $cycle->cycle_size, (int) $cycle->completed_orders_count + 1);
            $cycle->completed_orders_count = $nextStep;
            $cycle->last_order_at = now();
            if (! $cycle->started_at) {
                $cycle->started_at = now();
            }

            $reward = null;
            if ($nextStep >= (int) $cycle->cycle_size) {
                $cycle->status = 'unlocked';
                $cycle->completed_at = now();

                $reward = LoyaltyReward::query()
                    ->where('loyalty_cycle_id', $cycle->id)
                    ->first();

                if (! $reward) {
                    $validityDays = max(1, (int) ($settings->coupon_validity_days ?: 90));
                    $reward = LoyaltyReward::create([
                        'user_id' => $user->id,
                        'loyalty_cycle_id' => $cycle->id,
                        'reward_code' => LoyaltyReward::generateRewardCode((float) ($settings->reward_amount ?: 159)),
                        'reward_amount' => (float) ($settings->reward_amount ?: 159),
                        'min_order_amount' => (float) ($settings->min_order_amount ?: 0),
                        'status' => 'active',
                        'issued_at' => now(),
                        'expires_at' => now()->addDays($validityDays),
                    ]);
                }
            }

            $cycle->save();

            $stamp = LoyaltyOrderStamp::create([
                'order_id' => $order->id,
                'user_id' => $user->id,
                'loyalty_cycle_id' => $cycle->id,
                'step_number' => $nextStep,
                'status' => 'counted',
                'counted_at' => now(),
            ]);

            $order->forceFill([
                'user_id' => $user->id,
                'loyalty_cycle_id' => $cycle->id,
                'loyalty_step' => $nextStep,
                'loyalty_counted_at' => now(),
            ])->saveQuietly();

            return [
                'counted' => true,
                'cycle' => $cycle->fresh(),
                'stamp' => $stamp,
                'reward' => $reward?->fresh(),
                'user' => $user,
                'order' => $order->fresh(),
                'reason' => 'Order counted successfully.',
            ];
        });

        if ($result['counted'] && isset($result['order'], $result['user'], $result['cycle'], $result['stamp'])) {
            $this->whatsAppLoyalty->queueOrderMilestoneMessage(
                order: $result['order'],
                user: $result['user'],
                cycle: $result['cycle'],
                stepNumber: (int) $result['stamp']->step_number,
                reward: $result['reward'],
            );
        }

        return [
            'counted' => $result['counted'],
            'cycle' => $result['cycle'],
            'stamp' => $result['stamp'],
            'reward' => $result['reward'],
            'reason' => $result['reason'],
        ];
    }

    /**
     * Revoke loyalty progress if a counted order is later cancelled or returned.
     */
    public function revokeOrderIfCancelledOrReturned(Order $order, string $reason = 'Order cancelled or returned'): void
    {
        if (! in_array($order->order_status, ['cancelled', 'returned'], true)) {
            return;
        }

        DB::transaction(function () use ($order, $reason): void {
            /** @var LoyaltyOrderStamp|null $stamp */
            $stamp = LoyaltyOrderStamp::query()
                ->where('order_id', $order->id)
                ->where('status', 'counted')
                ->lockForUpdate()
                ->first();

            if (! $stamp) {
                return;
            }

            /** @var LoyaltyCycle|null $cycle */
            $cycle = LoyaltyCycle::query()->whereKey($stamp->loyalty_cycle_id)->lockForUpdate()->first();
            if (! $cycle || $cycle->status === 'redeemed') {
                return;
            }

            $stamp->forceFill([
                'status' => 'revoked',
                'revoked_at' => now(),
                'revoke_reason' => mb_strimwidth($reason, 0, 250, ''),
            ])->save();

            $newCount = max(0, (int) $cycle->completed_orders_count - 1);
            $cycle->completed_orders_count = $newCount;

            if ($cycle->status === 'unlocked' && $newCount < (int) $cycle->cycle_size) {
                $reward = LoyaltyReward::query()
                    ->where('loyalty_cycle_id', $cycle->id)
                    ->where('status', 'active')
                    ->lockForUpdate()
                    ->first();

                if ($reward) {
                    $reward->status = 'cancelled';
                    $reward->save();
                }

                $cycle->status = 'in_progress';
                $cycle->completed_at = null;
            }

            $cycle->save();

            $order->forceFill([
                'loyalty_step' => null,
                'loyalty_counted_at' => null,
            ])->saveQuietly();
        });
    }

    /**
     * Validate a reward coupon code against cart subtotal and optional customer email/phone ownership.
     *
     * @return array{valid: bool, message: string, discountAmount: float, reward: LoyaltyReward|null}
     */
    public function validateCoupon(
        string $rawCode,
        float $cartSubtotal,
        ?string $customerEmail = null,
        ?string $customerPhone = null,
        ?User $authenticatedCustomer = null,
    ): array {
        $code = strtoupper(trim($rawCode));
        if ($code === '') {
            return ['valid' => false, 'message' => 'Please enter a reward coupon code.', 'discountAmount' => 0.0, 'reward' => null];
        }

        /** @var LoyaltyReward|null $reward */
        $reward = LoyaltyReward::query()
            ->with('user')
            ->whereRaw('UPPER(reward_code) = ?', [$code])
            ->first();

        if (! $reward) {
            return ['valid' => false, 'message' => 'Invalid reward coupon code.', 'discountAmount' => 0.0, 'reward' => null];
        }

        if ($reward->status === 'redeemed') {
            return ['valid' => false, 'message' => 'This reward coupon has already been redeemed.', 'discountAmount' => 0.0, 'reward' => $reward];
        }

        if ($reward->isExpired() || $reward->status === 'expired') {
            if ($reward->status === 'active') {
                $reward->status = 'expired';
                $reward->save();
            }

            return ['valid' => false, 'message' => 'This reward coupon has expired.', 'discountAmount' => 0.0, 'reward' => $reward];
        }

        if ($reward->status !== 'active') {
            return ['valid' => false, 'message' => 'This reward coupon is not active.', 'discountAmount' => 0.0, 'reward' => $reward];
        }

        $owner = $reward->user;
        if ($authenticatedCustomer && $owner && (int) $authenticatedCustomer->id !== (int) $owner->id) {
            return ['valid' => false, 'message' => 'This reward coupon belongs to another customer account.', 'discountAmount' => 0.0, 'reward' => null];
        }

        if ($owner && ($customerEmail || $customerPhone)) {
            $ownerEmail = strtolower(trim((string) $owner->email));
            $ownerDigits = $this->phoneService->lastTenDigits((string) ($owner->normalized_phone ?: $owner->phone ?: ''));
            $givenEmail = strtolower(trim((string) $customerEmail));
            $givenDigits = $this->phoneService->lastTenDigits((string) $customerPhone);

            $emailMatches = $givenEmail !== '' && $ownerEmail !== '' && $givenEmail === $ownerEmail;
            $phoneMatches = $givenDigits !== '' && strlen($givenDigits) >= 8 && $ownerDigits !== '' && $givenDigits === $ownerDigits;

            if (! $emailMatches && ! $phoneMatches) {
                return [
                    'valid' => false,
                    'message' => 'This reward coupon is linked to a different Pure Desi customer account.',
                    'discountAmount' => 0.0,
                    'reward' => null,
                ];
            }
        }

        $minOrder = (float) $reward->min_order_amount;
        if ($minOrder > 0 && $cartSubtotal < $minOrder) {
            return [
                'valid' => false,
                'message' => 'Minimum order subtotal of ₹' . number_format($minOrder, 0) . ' is required to use this reward.',
                'discountAmount' => 0.0,
                'reward' => $reward,
            ];
        }

        $discount = min($cartSubtotal, (float) $reward->reward_amount);

        return [
            'valid' => true,
            'message' => 'Reward coupon applied! ₹' . number_format($discount, 0) . ' OFF unlocked.',
            'discountAmount' => round($discount, 2),
            'reward' => $reward,
        ];
    }

    /**
     * Mark a linked reward as redeemed once payment succeeds, and optionally reset to a new cycle.
     */
    public function redeemRewardForOrder(Order $order): ?LoyaltyReward
    {
        if (! $order->loyalty_reward_id && empty($order->coupon_code)) {
            return null;
        }

        if ($order->payment_status !== 'paid') {
            return null;
        }

        $settings = LoyaltySetting::getOrCreateDefault();

        return DB::transaction(function () use ($order, $settings): ?LoyaltyReward {
            $query = LoyaltyReward::query();
            if ($order->loyalty_reward_id) {
                $query->whereKey($order->loyalty_reward_id);
            } else {
                $query->whereRaw('UPPER(reward_code) = ?', [strtoupper((string) $order->coupon_code)]);
            }

            /** @var LoyaltyReward|null $reward */
            $reward = $query->lockForUpdate()->first();
            if (! $reward) {
                return null;
            }

            if ($reward->status === 'redeemed' && (int) $reward->redeemed_order_id === (int) $order->id) {
                return $reward;
            }

            if (! $reward->isRedeemable()) {
                return null;
            }

            $reward->forceFill([
                'status' => 'redeemed',
                'redeemed_at' => now(),
                'redeemed_order_id' => $order->id,
            ])->save();

            /** @var LoyaltyCycle|null $cycle */
            $cycle = LoyaltyCycle::query()->whereKey($reward->loyalty_cycle_id)->lockForUpdate()->first();
            if ($cycle) {
                $cycle->status = 'redeemed';
                $cycle->save();

                if ($settings->auto_reset_cycle_on_redemption) {
                    $hasNext = LoyaltyCycle::query()
                        ->where('user_id', $reward->user_id)
                        ->where('status', 'in_progress')
                        ->exists();

                    if (! $hasNext) {
                        $maxCycleNumber = (int) LoyaltyCycle::query()
                            ->where('user_id', $reward->user_id)
                            ->max('cycle_number');

                        LoyaltyCycle::create([
                            'user_id' => $reward->user_id,
                            'cycle_number' => $maxCycleNumber + 1,
                            'cycle_size' => max(1, (int) ($settings->cycle_size ?: 5)),
                            'completed_orders_count' => 0,
                            'status' => 'in_progress',
                            'started_at' => now(),
                            'qr_token' => LoyaltyCycle::generateQrToken(),
                        ]);
                    }
                }
            }

            return $reward->fresh();
        });
    }

    public function getOrCreateCurrentCycleForCustomer(User $user): LoyaltyCycle
    {
        $settings = LoyaltySetting::getOrCreateDefault();

        return DB::transaction(function () use ($user, $settings): LoyaltyCycle {
            $active = LoyaltyCycle::query()
                ->where('user_id', $user->id)
                ->whereIn('status', ['in_progress', 'unlocked'])
                ->orderByDesc('cycle_number')
                ->lockForUpdate()
                ->first();

            if ($active) {
                return $active;
            }

            $maxCycleNumber = (int) LoyaltyCycle::query()
                ->where('user_id', $user->id)
                ->max('cycle_number');

            return LoyaltyCycle::create([
                'user_id' => $user->id,
                'cycle_number' => $maxCycleNumber + 1,
                'cycle_size' => max(1, (int) ($settings->cycle_size ?: 5)),
                'completed_orders_count' => 0,
                'status' => 'in_progress',
                'started_at' => now(),
                'qr_token' => LoyaltyCycle::generateQrToken(),
            ]);
        });
    }

    private function getOrCreateActiveCycleForUser(User $user, LoyaltySetting $settings): ?LoyaltyCycle
    {
        $inProgress = LoyaltyCycle::query()
            ->where('user_id', $user->id)
            ->where('status', 'in_progress')
            ->orderByDesc('cycle_number')
            ->lockForUpdate()
            ->first();

        if ($inProgress) {
            return $inProgress;
        }

        $unlocked = LoyaltyCycle::query()
            ->where('user_id', $user->id)
            ->where('status', 'unlocked')
            ->lockForUpdate()
            ->first();

        if ($unlocked) {
            // Wait for customer to redeem the unlocked reward before resetting cycle,
            // or if auto_reset is disabled, do not start a new cycle.
            return null;
        }

        $maxCycleNumber = (int) LoyaltyCycle::query()
            ->where('user_id', $user->id)
            ->max('cycle_number');

        if ($maxCycleNumber > 0 && ! $settings->auto_reset_cycle_on_redemption) {
            return null;
        }

        return LoyaltyCycle::create([
            'user_id' => $user->id,
            'cycle_number' => $maxCycleNumber + 1,
            'cycle_size' => max(1, (int) ($settings->cycle_size ?: 5)),
            'completed_orders_count' => 0,
            'status' => 'in_progress',
            'started_at' => now(),
            'qr_token' => LoyaltyCycle::generateQrToken(),
        ]);
    }
}
