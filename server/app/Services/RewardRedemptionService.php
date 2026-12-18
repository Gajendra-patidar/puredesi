<?php

namespace App\Services;

use App\Models\CustomerRewardCode;
use App\Models\LoyaltyRewardSetting;
use App\Models\Order;
use App\Models\RewardRedemptionLog;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use RuntimeException;

class RewardRedemptionService
{
    public function __construct(
        private readonly RewardValidationService $validator,
    ) {}

    /**
     * Atomically validate and reserve a reward coupon for an order inside a DB transaction.
     * Prevents concurrent double-redemption across simultaneous checkout attempts.
     */
    public function reserveForOrder(
        string $rawCode,
        Order $order,
        array $items,
        array $shippingAddress,
        ?string $ip = null,
        ?string $userAgent = null
    ): CustomerRewardCode {
        $code = strtoupper(trim($rawCode));
        if ($code === '') {
            throw new RuntimeException('Coupon code is required.');
        }

        return DB::transaction(function () use ($code, $order, $items, $shippingAddress, $ip, $userAgent): CustomerRewardCode {
            /** @var CustomerRewardCode|null $lockedReward */
            $lockedReward = CustomerRewardCode::query()
                ->where('coupon_code', $code)
                ->lockForUpdate()
                ->first();

            if (! $lockedReward) {
                throw new RuntimeException('Invalid reward coupon code.');
            }

            $result = $this->validator->validateForCheckout(
                rawCode: $code,
                items: $items,
                shippingAddress: $shippingAddress,
                existingCouponCode: $order->coupon_code,
                requireIdentityMatch: true,
                forOrderId: $order->id
            );

            if (! ($result['valid'] ?? false)) {
                $this->validator->logValidationAttempt(
                    $lockedReward,
                    false,
                    (string) ($result['code'] ?? 'INVALID'),
                    (float) ($result['subtotal'] ?? 0),
                    (string) ($shippingAddress['email'] ?? $shippingAddress['phone'] ?? ''),
                    $ip,
                    $userAgent
                );
                throw new RuntimeException((string) ($result['message'] ?? 'Coupon is not valid for this order.'));
            }

            $lockedReward->status = CustomerRewardCode::STATUS_RESERVED;
            $lockedReward->reserved_at = now();
            $lockedReward->reserved_for_order_id = $order->id;
            $lockedReward->save();

            $discount = (float) $result['discountAmount'];

            RewardRedemptionLog::create([
                'reward_id' => $lockedReward->id,
                'order_id' => $order->id,
                'order_number' => $order->order_number,
                'action' => 'reserved',
                'actor_type' => 'customer',
                'actor_identifier' => (string) ($shippingAddress['email'] ?? $shippingAddress['phone'] ?? ''),
                'cart_subtotal' => (float) $result['subtotal'],
                'discount_applied' => $discount,
                'ip_address' => $ip,
                'user_agent' => $userAgent ? mb_strimwidth($userAgent, 0, 250, '') : null,
                'details' => ['couponCode' => $code],
            ]);

            return $lockedReward;
        });
    }

    /**
     * Finalize redemption atomically once payment/order is confirmed.
     */
    public function confirmRedemptionForOrder(
        Order $order,
        string $actorType = 'payment_webhook',
        ?string $actorIdentifier = null
    ): ?CustomerRewardCode {
        if (! $order->reward_id && empty($order->coupon_code)) {
            return null;
        }

        return DB::transaction(function () use ($order, $actorType, $actorIdentifier): ?CustomerRewardCode {
            /** @var Order|null $lockedOrder */
            $lockedOrder = Order::query()->whereKey($order->id)->lockForUpdate()->first();
            if (! $lockedOrder) {
                return null;
            }

            $rewardQuery = CustomerRewardCode::query()->lockForUpdate();
            if ($lockedOrder->reward_id) {
                $rewardQuery->whereKey($lockedOrder->reward_id);
            } else {
                $rewardQuery->where('coupon_code', strtoupper(trim((string) $lockedOrder->coupon_code)));
            }

            /** @var CustomerRewardCode|null $lockedReward */
            $lockedReward = $rewardQuery->first();
            if (! $lockedReward) {
                throw new RuntimeException('Linked reward coupon no longer exists.');
            }

            // Idempotent return if already redeemed for THIS exact order
            if (
                $lockedReward->status === CustomerRewardCode::STATUS_REDEEMED
                && (int) $lockedReward->redeemed_order_id === (int) $lockedOrder->id
            ) {
                return $lockedReward;
            }

            if ($lockedReward->status === CustomerRewardCode::STATUS_REDEEMED) {
                throw new RuntimeException('This reward coupon has already been redeemed on another order.');
            }

            if ((int) $lockedReward->original_order_id === (int) $lockedOrder->id) {
                throw new RuntimeException('Cannot redeem a reward coupon on its original order.');
            }

            if (
                $lockedReward->status === CustomerRewardCode::STATUS_RESERVED
                && $lockedReward->reserved_for_order_id !== null
                && (int) $lockedReward->reserved_for_order_id !== (int) $lockedOrder->id
            ) {
                throw new RuntimeException('This reward coupon is currently reserved for another order.');
            }

            if (in_array($lockedReward->status, [CustomerRewardCode::STATUS_DISABLED, CustomerRewardCode::STATUS_CANCELLED], true)) {
                throw new RuntimeException('This reward coupon has been disabled or cancelled.');
            }

            if ($lockedReward->isEffectivelyExpired()) {
                $lockedReward->status = CustomerRewardCode::STATUS_EXPIRED;
                $lockedReward->reserved_at = null;
                $lockedReward->reserved_for_order_id = null;
                $lockedReward->save();
                throw new RuntimeException('This reward coupon has expired.');
            }

            $discountApplied = (float) ($lockedOrder->discount_amount > 0 ? $lockedOrder->discount_amount : $lockedReward->discount_amount);

            $lockedReward->status = CustomerRewardCode::STATUS_REDEEMED;
            $lockedReward->redeemed_at = now();
            $lockedReward->redeemed_order_id = $lockedOrder->id;
            $lockedReward->redeemed_order_number = $lockedOrder->order_number;
            $lockedReward->redeemed_discount_amount = $discountApplied;
            $lockedReward->reserved_at = null;
            $lockedReward->reserved_for_order_id = null;
            $lockedReward->save();

            RewardRedemptionLog::create([
                'reward_id' => $lockedReward->id,
                'order_id' => $lockedOrder->id,
                'order_number' => $lockedOrder->order_number,
                'action' => 'redeemed',
                'actor_type' => $actorType,
                'actor_identifier' => $actorIdentifier ?: ($lockedOrder->customer_email ?: $lockedOrder->customer_phone),
                'cart_subtotal' => (float) $lockedOrder->subtotal,
                'discount_applied' => $discountApplied,
                'details' => [
                    'couponCode' => $lockedReward->coupon_code,
                    'paymentMethod' => $lockedOrder->payment_method,
                ],
            ]);

            return $lockedReward;
        });
    }

    /**
     * Release a reserved or redeemed coupon when payment fails or order is cancelled.
     */
    public function releaseForOrder(
        Order $order,
        string $reason = 'payment_failed',
        string $actorType = 'system',
        ?string $actorIdentifier = null
    ): void {
        if (! Schema::hasTable('customer_reward_codes')) {
            return;
        }

        if (! $order->reward_id && empty($order->coupon_code)) {
            return;
        }

        $settings = LoyaltyRewardSetting::getOrCreateDefault();

        DB::transaction(function () use ($order, $reason, $actorType, $actorIdentifier, $settings): void {
            /** @var CustomerRewardCode|null $reward */
            $reward = CustomerRewardCode::query()
                ->when($order->reward_id, fn ($q) => $q->whereKey($order->reward_id))
                ->when(! $order->reward_id && $order->coupon_code, fn ($q) => $q->where('coupon_code', $order->coupon_code))
                ->lockForUpdate()
                ->first();

            if (! $reward) {
                return;
            }

            $wasReservedForThisOrder = $reward->status === CustomerRewardCode::STATUS_RESERVED
                && (int) $reward->reserved_for_order_id === (int) $order->id;

            $wasRedeemedForThisOrder = $reward->status === CustomerRewardCode::STATUS_REDEEMED
                && (int) $reward->redeemed_order_id === (int) $order->id;

            if (! $wasReservedForThisOrder && ! $wasRedeemedForThisOrder) {
                return;
            }

            if ($wasRedeemedForThisOrder && ! $settings->release_on_cancel_or_refund) {
                return;
            }

            $nextStatus = ($reward->expires_at && $reward->expires_at->isPast())
                ? CustomerRewardCode::STATUS_EXPIRED
                : CustomerRewardCode::STATUS_ACTIVE;

            $reward->status = $nextStatus;
            $reward->reserved_at = null;
            $reward->reserved_for_order_id = null;

            if ($wasRedeemedForThisOrder) {
                $reward->redeemed_at = null;
                $reward->redeemed_order_id = null;
                $reward->redeemed_order_number = null;
                $reward->redeemed_discount_amount = null;
            }

            $reward->save();

            RewardRedemptionLog::create([
                'reward_id' => $reward->id,
                'order_id' => $order->id,
                'order_number' => $order->order_number,
                'action' => 'released',
                'actor_type' => $actorType,
                'actor_identifier' => $actorIdentifier,
                'cart_subtotal' => (float) $order->subtotal,
                'discount_applied' => (float) $order->discount_amount,
                'details' => [
                    'reason' => $reason,
                    'restoredStatus' => $nextStatus,
                ],
            ]);
        });
    }

    public function releaseExpiredReservations(): int
    {
        if (! Schema::hasTable('customer_reward_codes') || ! Schema::hasTable('loyalty_reward_settings')) {
            return 0;
        }

        $settings = LoyaltyRewardSetting::getOrCreateDefault();
        $cutoff = now()->subMinutes(max(5, (int) ($settings->reservation_ttl_minutes ?: 30)));
        $releasedCount = 0;

        $stale = CustomerRewardCode::query()
            ->where('status', CustomerRewardCode::STATUS_RESERVED)
            ->where('reserved_at', '<', $cutoff)
            ->get();

        foreach ($stale as $reward) {
            DB::transaction(function () use ($reward, &$releasedCount): void {
                $locked = CustomerRewardCode::query()->whereKey($reward->id)->lockForUpdate()->first();
                if (! $locked || $locked->status !== CustomerRewardCode::STATUS_RESERVED) {
                    return;
                }

                $nextStatus = ($locked->expires_at && $locked->expires_at->isPast())
                    ? CustomerRewardCode::STATUS_EXPIRED
                    : CustomerRewardCode::STATUS_ACTIVE;

                $orderId = $locked->reserved_for_order_id;
                $locked->status = $nextStatus;
                $locked->reserved_at = null;
                $locked->reserved_for_order_id = null;
                $locked->save();

                RewardRedemptionLog::create([
                    'reward_id' => $locked->id,
                    'order_id' => $orderId,
                    'action' => 'released',
                    'actor_type' => 'scheduler',
                    'details' => [
                        'reason' => 'reservation_ttl_expired',
                        'restoredStatus' => $nextStatus,
                    ],
                ]);

                $releasedCount++;
            });
        }

        return $releasedCount;
    }
}
