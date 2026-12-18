<?php

namespace App\Services;

use App\Events\LoyaltyRewardIssued;
use App\Models\CustomerRewardCode;
use App\Models\LoyaltyRewardSetting;
use App\Models\Order;
use App\Models\Product;
use App\Models\RewardRedemptionLog;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class RewardGenerationService
{
    public function __construct(
        private readonly RewardQrCodeService $qrService,
    ) {}

    public function generateForOrder(Order $order, bool $forceManual = false): ?CustomerRewardCode
    {
        if (! Schema::hasTable('customer_reward_codes') || ! Schema::hasTable('loyalty_reward_settings')) {
            return null;
        }

        $settings = LoyaltyRewardSetting::getOrCreateDefault();
        if (! $settings->is_enabled && ! $forceManual) {
            return null;
        }

        $issuedReward = DB::transaction(function () use ($order, $settings, $forceManual): ?CustomerRewardCode {
            /** @var Order|null $lockedOrder */
            $lockedOrder = Order::query()->whereKey($order->id)->lockForUpdate()->first();
            if (! $lockedOrder) {
                return null;
            }

            // Idempotency: return existing reward if already issued for this order
            $existingForOrder = CustomerRewardCode::query()
                ->where('original_order_id', $lockedOrder->id)
                ->lockForUpdate()
                ->first();

            if ($existingForOrder) {
                return $existingForOrder;
            }

            if (! $forceManual && ! $this->isOrderEligible($lockedOrder, $settings)) {
                return null;
            }

            $addr = $lockedOrder->shipping_address ?? [];
            $customerName = trim((string) ($addr['fullName'] ?? 'Pure Desi Patron')) ?: 'Pure Desi Patron';
            $email = CustomerRewardCode::normalizeEmail((string) ($lockedOrder->customer_email ?: ($addr['email'] ?? '')));
            $phone = CustomerRewardCode::normalizePhone((string) ($lockedOrder->customer_phone ?: ($addr['phone'] ?? '')));
            $identityKey = CustomerRewardCode::buildIdentityKey($email, $phone);

            if (! $forceManual && $settings->first_order_only && $this->customerAlreadyReceivedFirstOrderReward($lockedOrder, $email, $phone, $identityKey)) {
                Log::info('Loyalty reward skipped: customer already received a first-order reward or had prior delivered orders.', [
                    'order_id' => $lockedOrder->id,
                    'order_number' => $lockedOrder->order_number,
                ]);

                return null;
            }

            $couponCode = $this->generateUniqueCouponCode((string) ($settings->code_prefix ?: 'PD'));
            $rewardUid = $this->generateUniqueRewardUid();
            $qrToken = bin2hex(random_bytes(16));
            $validityDays = max(1, (int) ($settings->validity_days ?: 90));
            $issuedAt = now();
            $expiresAt = (clone $issuedAt)->addDays($validityDays);

            $reward = CustomerRewardCode::create([
                'reward_uid' => $rewardUid,
                'coupon_code' => $couponCode,
                'qr_token' => $qrToken,
                'user_id' => $lockedOrder->user_id,
                'original_order_id' => $lockedOrder->id,
                'original_order_number' => $lockedOrder->order_number,
                'customer_name' => $customerName,
                'customer_email' => $email !== '' ? $email : null,
                'customer_phone' => $phone !== '' ? $phone : null,
                'customer_identity_key' => $identityKey,
                'discount_amount' => round((float) $settings->reward_amount, 2),
                'min_order_amount' => round((float) $settings->min_order_amount, 2),
                'status' => CustomerRewardCode::STATUS_ACTIVE,
                'issued_at' => $issuedAt,
                'expires_at' => $expiresAt,
                'whatsapp_status' => 'not_sent',
                'metadata' => [
                    'qualifyingSubtotal' => (float) $lockedOrder->subtotal,
                    'qualifyingTotal' => (float) $lockedOrder->total_amount,
                    'paymentMethod' => (string) $lockedOrder->payment_method,
                    'generatedManually' => $forceManual,
                ],
            ]);

            RewardRedemptionLog::create([
                'reward_id' => $reward->id,
                'order_id' => $lockedOrder->id,
                'order_number' => $lockedOrder->order_number,
                'action' => 'issued',
                'actor_type' => $forceManual ? 'admin' : 'system',
                'actor_identifier' => $email ?: ($phone ?: 'system'),
                'cart_subtotal' => (float) $lockedOrder->subtotal,
                'discount_applied' => (float) $reward->discount_amount,
                'details' => [
                    'couponCode' => $couponCode,
                    'expiresAt' => $expiresAt->toISOString(),
                    'firstOrderOnly' => (bool) $settings->first_order_only,
                ],
            ]);

            return $reward;
        });

        if (! $issuedReward) {
            return null;
        }

        // Generate & cache QR code image outside lock
        $this->qrService->ensureQrGenerated($issuedReward);

        if ($issuedReward->wasRecentlyCreated) {
            Log::info('Loyalty reward coupon issued', [
                'reward_uid' => $issuedReward->reward_uid,
                'coupon_code' => $issuedReward->coupon_code,
                'order_number' => $order->order_number,
            ]);

            event(new LoyaltyRewardIssued($issuedReward));
        }

        return $issuedReward->fresh();
    }

    public function isOrderEligible(Order $order, LoyaltyRewardSetting $settings): bool
    {
        if ($order->order_status === 'cancelled') {
            return false;
        }

        if ($settings->generate_after_delivery && $order->order_status !== 'delivered') {
            return false;
        }

        if ($settings->require_paid_order && $order->payment_status !== 'paid') {
            return false;
        }

        if ((float) $order->subtotal < (float) $settings->min_qualifying_order_amount) {
            return false;
        }

        $eligibleProducts = array_values(array_filter(array_map('strval', $settings->eligible_product_codes ?? [])));
        $eligibleCategories = array_values(array_filter(array_map('strval', $settings->eligible_categories ?? [])));

        if (count($eligibleProducts) > 0 || count($eligibleCategories) > 0) {
            $items = $order->items ?? [];
            $matched = false;
            $productMap = [];

            if (count($eligibleCategories) > 0 && Schema::hasTable('products')) {
                $productMap = Product::query()
                    ->get(['code', 'slug', 'category'])
                    ->keyBy('code')
                    ->all();
            }

            foreach ($items as $item) {
                $code = (string) ($item['productId'] ?? '');
                if (count($eligibleProducts) > 0 && in_array($code, $eligibleProducts, true)) {
                    $matched = true;
                    break;
                }
                if (count($eligibleCategories) > 0) {
                    $cat = (string) ($item['category'] ?? ($productMap[$code]->category ?? ''));
                    if ($cat !== '' && in_array($cat, $eligibleCategories, true)) {
                        $matched = true;
                        break;
                    }
                }
            }

            if (! $matched) {
                return false;
            }
        }

        return true;
    }

    private function customerAlreadyReceivedFirstOrderReward(
        Order $currentOrder,
        string $email,
        string $phone,
        string $identityKey
    ): bool {
        $rewardQuery = CustomerRewardCode::query()
            ->where('original_order_id', '!=', $currentOrder->id)
            ->where(function ($q) use ($currentOrder, $email, $phone, $identityKey): void {
                $q->where('customer_identity_key', $identityKey);
                if ($email !== '') {
                    $q->orWhere('customer_email', $email);
                }
                if ($phone !== '') {
                    $q->orWhere('customer_phone', $phone);
                }
                if ($currentOrder->user_id) {
                    $q->orWhere('user_id', $currentOrder->user_id);
                }
            });

        if ($rewardQuery->exists()) {
            return true;
        }

        // Also guard against prior delivered orders from the same customer even before rewards existed
        if ($email === '' && $phone === '' && ! $currentOrder->user_id) {
            return false;
        }

        return Order::query()
            ->where('id', '<', $currentOrder->id)
            ->where('order_status', 'delivered')
            ->where(function ($q) use ($currentOrder, $email, $phone): void {
                $added = false;
                if ($email !== '' && Schema::hasColumn('orders', 'customer_email')) {
                    $q->where('customer_email', $email);
                    $added = true;
                }
                if ($phone !== '' && Schema::hasColumn('orders', 'customer_phone')) {
                    $method = $added ? 'orWhere' : 'where';
                    $q->{$method}('customer_phone', $phone);
                    $added = true;
                }
                if ($currentOrder->user_id && Schema::hasColumn('orders', 'user_id')) {
                    $method = $added ? 'orWhere' : 'where';
                    $q->{$method}('user_id', $currentOrder->user_id);
                }
            })
            ->exists();
    }

    private function generateUniqueCouponCode(string $prefix): string
    {
        $cleanPrefix = strtoupper(preg_replace('/[^A-Z0-9]/i', '', $prefix) ?: 'PD');
        // Unambiguous uppercase alphanumeric characters (excludes 0, O, 1, I)
        $alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
        $len = strlen($alphabet);

        for ($attempt = 0; $attempt < 30; $attempt++) {
            $suffix = '';
            $codeLen = $attempt < 15 ? 5 : 6;
            for ($i = 0; $i < $codeLen; $i++) {
                $suffix .= $alphabet[random_int(0, $len - 1)];
            }
            $candidate = "{$cleanPrefix}-{$suffix}";
            if (! CustomerRewardCode::query()->where('coupon_code', $candidate)->exists()) {
                return $candidate;
            }
        }

        return "{$cleanPrefix}-" . strtoupper(Str::random(7));
    }

    private function generateUniqueRewardUid(): string
    {
        do {
            $uid = 'RW-' . strtoupper(bin2hex(random_bytes(5)));
        } while (CustomerRewardCode::query()->where('reward_uid', $uid)->exists());

        return $uid;
    }
}
