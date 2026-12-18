<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CustomerRewardCode;
use App\Models\LoyaltyRewardSetting;
use App\Models\Order;
use App\Services\JwtService;
use App\Services\PricingService;
use App\Services\RewardQrCodeService;
use App\Services\RewardValidationService;
use App\Services\StoreCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class RewardController extends Controller
{
    public function __construct(
        private readonly RewardValidationService $validator,
        private readonly PricingService $pricing,
        private readonly RewardQrCodeService $qrService,
        private readonly JwtService $jwt,
    ) {}

    public function publicConfig(): JsonResponse
    {
        $settings = LoyaltyRewardSetting::getOrCreateDefault();

        return response()->json($settings->toPublicConfig());
    }

    public function landing(string $code): JsonResponse
    {
        $clean = strtoupper(trim($code));
        /** @var CustomerRewardCode|null $reward */
        $reward = CustomerRewardCode::query()->where('coupon_code', $clean)->first();

        if (! $reward) {
            return response()->json(['message' => 'Reward coupon not found.'], 404);
        }

        if ($reward->isEffectivelyExpired() && $reward->status === CustomerRewardCode::STATUS_ACTIVE) {
            $reward->status = CustomerRewardCode::STATUS_EXPIRED;
            $reward->save();
        }

        $settings = LoyaltyRewardSetting::getOrCreateDefault();

        return response()->json([
            'reward' => $reward->toPublicLandingArray(),
            'program' => $settings->toPublicConfig(),
        ]);
    }

    public function qrCode(Request $request, string $code): Response|JsonResponse
    {
        $clean = strtoupper(trim($code));
        /** @var CustomerRewardCode|null $reward */
        $reward = CustomerRewardCode::query()->where('coupon_code', $clean)->first();

        if (! $reward) {
            return response()->json(['message' => 'Reward coupon not found.'], 404);
        }

        $format = strtolower((string) $request->query('format', 'svg'));
        if ($format === 'png') {
            $dataUri = $this->qrService->getPngDataUri($reward);
            if (str_starts_with($dataUri, 'data:image/png;base64,')) {
                $binary = base64_decode(substr($dataUri, strlen('data:image/png;base64,')));
                if ($binary !== false) {
                    return response($binary, 200, [
                        'Content-Type' => 'image/png',
                        'Cache-Control' => 'public, max-age=3600',
                    ]);
                }
            }
        }

        $svg = $this->qrService->getSvgContent($reward);

        return response($svg, 200, [
            'Content-Type' => 'image/svg+xml; charset=utf-8',
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }

    /**
     * Guest customer identity verification using Order Number + matching Email or Mobile.
     */
    public function verifyByOrder(Request $request): JsonResponse
    {
        $orderNumber = strtoupper(trim((string) $request->input('orderNumber', '')));
        $contact = trim((string) $request->input('contact', ''));

        if ($orderNumber === '' || $contact === '') {
            return response()->json(['message' => 'Order number and matching email or mobile number are required.'], 400);
        }

        /** @var Order|null $order */
        $order = Order::query()
            ->where('order_number', $orderNumber)
            ->first();

        if (! $order) {
            return response()->json(['message' => 'No matching order found for these details.'], 404);
        }

        $addr = $order->shipping_address ?? [];
        $orderEmail = CustomerRewardCode::normalizeEmail((string) ($order->customer_email ?: ($addr['email'] ?? '')));
        $orderPhone = CustomerRewardCode::normalizePhone((string) ($order->customer_phone ?: ($addr['phone'] ?? '')));

        $inputEmail = CustomerRewardCode::normalizeEmail($contact);
        $inputPhone = CustomerRewardCode::normalizePhone($contact);

        $emailMatches = $inputEmail !== '' && $orderEmail !== '' && hash_equals($orderEmail, $inputEmail);
        $phoneMatches = $inputPhone !== '' && $orderPhone !== '' && hash_equals($orderPhone, $inputPhone);

        if (! $emailMatches && ! $phoneMatches) {
            return response()->json(['message' => 'Order number and contact details do not match our records.'], 403);
        }

        $token = $this->jwt->signCustomer(
            email: $orderEmail,
            phone: $orderPhone,
            name: (string) ($addr['fullName'] ?? '')
        );

        $rewards = $this->queryCustomerRewards($orderEmail, $orderPhone);

        return response()->json([
            'token' => $token,
            'customer' => [
                'name' => (string) ($addr['fullName'] ?? 'Customer'),
                'email' => $orderEmail,
                'phone' => $orderPhone,
            ],
            'rewards' => $rewards->map->toCustomerArray()->values(),
        ]);
    }

    /**
     * Request a 6-digit OTP to the customer's email for verifying guest identity.
     */
    public function requestOtp(Request $request): JsonResponse
    {
        $email = CustomerRewardCode::normalizeEmail((string) $request->input('email', ''));
        if ($email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return response()->json(['message' => 'Please enter a valid email address.'], 400);
        }

        $hasOrdersOrRewards = Order::query()
            ->where('customer_email', $email)
            ->exists()
            || CustomerRewardCode::query()->where('customer_email', $email)->exists();

        // Fallback scan for older orders stored only in JSON shipping_address
        if (! $hasOrdersOrRewards) {
            $hasOrdersOrRewards = Order::query()
                ->orderByDesc('id')
                ->limit(200)
                ->get(['id', 'shipping_address'])
                ->contains(fn (Order $o) => CustomerRewardCode::normalizeEmail((string) ($o->shipping_address['email'] ?? '')) === $email);
        }

        if (! $hasOrdersOrRewards) {
            return response()->json([
                'message' => 'No orders or rewards found for this email address yet.',
            ], 404);
        }

        $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $cacheKey = 'puredesi_reward_otp_' . hash('sha256', $email);
        StoreCache::store()->put($cacheKey, [
            'otpHash' => hash('sha256', $otp),
            'attempts' => 0,
        ], now()->addMinutes(10));

        try {
            Mail::raw(
                "Namaste!\n\nYour Pure Desi Rewards verification code is: {$otp}\n\nThis code is valid for 10 minutes. Do not share it with anyone.\n\nWarm regards,\nPure Desi",
                function ($msg) use ($email): void {
                    $msg->to($email)->subject('Your Pure Desi Loyalty Rewards Verification Code');
                }
            );
        } catch (\Throwable $e) {
            Log::warning('Failed to send customer loyalty OTP email: ' . $e->getMessage());

            return response()->json([
                'message' => 'Unable to send email OTP right now. Please verify using your Order Number + Email/Mobile below.',
            ], 503);
        }

        return response()->json([
            'sent' => true,
            'message' => 'A 6-digit verification code has been sent to your email address.',
        ]);
    }

    public function verifyOtp(Request $request): JsonResponse
    {
        $email = CustomerRewardCode::normalizeEmail((string) $request->input('email', ''));
        $otp = trim((string) $request->input('otp', ''));

        if ($email === '' || $otp === '') {
            return response()->json(['message' => 'Email and 6-digit verification code are required.'], 400);
        }

        $cacheKey = 'puredesi_reward_otp_' . hash('sha256', $email);
        $cached = StoreCache::store()->get($cacheKey);
        if (! is_array($cached) || empty($cached['otpHash'])) {
            return response()->json(['message' => 'Verification code expired or not requested.'], 400);
        }

        $attempts = (int) ($cached['attempts'] ?? 0) + 1;
        if ($attempts > 5) {
            StoreCache::store()->forget($cacheKey);

            return response()->json(['message' => 'Too many incorrect attempts. Please request a new code.'], 429);
        }

        if (! hash_equals((string) $cached['otpHash'], hash('sha256', $otp))) {
            $cached['attempts'] = $attempts;
            StoreCache::store()->put($cacheKey, $cached, now()->addMinutes(10));

            return response()->json(['message' => 'Incorrect verification code.'], 400);
        }

        StoreCache::store()->forget($cacheKey);

        $latestOrder = Order::query()
            ->where('customer_email', $email)
            ->orderByDesc('id')
            ->first();

        $phone = $latestOrder ? CustomerRewardCode::normalizePhone((string) ($latestOrder->customer_phone ?: ($latestOrder->shipping_address['phone'] ?? ''))) : '';
        $name = (string) ($latestOrder?->shipping_address['fullName'] ?? 'Customer');
        $token = $this->jwt->signCustomer(email: $email, phone: $phone, name: $name);
        $rewards = $this->queryCustomerRewards($email, $phone);

        return response()->json([
            'token' => $token,
            'customer' => [
                'name' => $name,
                'email' => $email,
                'phone' => $phone,
            ],
            'rewards' => $rewards->map->toCustomerArray()->values(),
        ]);
    }

    public function myRewards(Request $request): JsonResponse
    {
        $claims = $this->resolveCustomerClaims($request);
        if (! $claims) {
            return response()->json(['message' => 'Customer verification required to access rewards.'], 401);
        }

        $email = CustomerRewardCode::normalizeEmail((string) ($claims['email'] ?? ''));
        $phone = CustomerRewardCode::normalizePhone((string) ($claims['phone'] ?? ''));

        if ($email === '' && $phone === '') {
            return response()->json(['message' => 'Invalid customer identity token.'], 401);
        }

        $rewards = $this->queryCustomerRewards($email, $phone);
        $mapped = $rewards->map->toCustomerArray()->values();

        return response()->json([
            'customer' => [
                'name' => (string) ($claims['name'] ?? 'Customer'),
                'email' => $email,
                'phone' => $phone,
            ],
            'rewards' => $mapped,
            'activeRewards' => $mapped->where('status', CustomerRewardCode::STATUS_ACTIVE)->values(),
            'redeemedRewards' => $mapped->where('status', CustomerRewardCode::STATUS_REDEEMED)->values(),
            'expiredRewards' => $mapped->whereIn('status', [CustomerRewardCode::STATUS_EXPIRED, CustomerRewardCode::STATUS_CANCELLED, CustomerRewardCode::STATUS_DISABLED])->values(),
        ]);
    }

    public function showMyReward(Request $request, string $code): JsonResponse
    {
        $claims = $this->resolveCustomerClaims($request);
        if (! $claims) {
            return response()->json(['message' => 'Customer verification required.'], 401);
        }

        $clean = strtoupper(trim($code));
        /** @var CustomerRewardCode|null $reward */
        $reward = CustomerRewardCode::query()->where('coupon_code', $clean)->first();
        if (! $reward) {
            return response()->json(['message' => 'Reward coupon not found.'], 404);
        }

        $email = CustomerRewardCode::normalizeEmail((string) ($claims['email'] ?? ''));
        $phone = CustomerRewardCode::normalizePhone((string) ($claims['phone'] ?? ''));

        $ownsByEmail = $email !== '' && ! empty($reward->customer_email) && hash_equals((string) $reward->customer_email, $email);
        $ownsByPhone = $phone !== '' && ! empty($reward->customer_phone) && hash_equals((string) $reward->customer_phone, $phone);

        if (! $ownsByEmail && ! $ownsByPhone) {
            return response()->json(['message' => 'You do not have permission to view this reward.'], 403);
        }

        return response()->json([
            'reward' => $reward->toCustomerArray(),
        ]);
    }

    public function validateCoupon(Request $request): JsonResponse
    {
        $code = (string) $request->input('couponCode', $request->input('code', ''));
        $items = is_array($request->input('items')) ? $request->input('items') : [];
        $shippingAddress = is_array($request->input('shippingAddress')) ? $request->input('shippingAddress') : [];
        $existingCoupon = $request->input('existingCouponCode');

        $result = $this->validator->validateForCheckout(
            rawCode: $code,
            items: $items,
            shippingAddress: $shippingAddress,
            existingCouponCode: is_string($existingCoupon) ? $existingCoupon : null,
            requireIdentityMatch: false
        );

        $totals = $this->pricing->computeOrderTotals(
            $items,
            $shippingAddress,
            $result['valid'] ? (float) $result['discountAmount'] : 0.0
        );

        $this->validator->logValidationAttempt(
            $result['rewardModel'] ?? null,
            (bool) $result['valid'],
            (string) $result['code'],
            (float) $totals['subtotal'],
            (string) ($shippingAddress['email'] ?? $shippingAddress['phone'] ?? ''),
            $request->ip(),
            $request->userAgent()
        );

        $status = $result['valid'] ? 200 : 422;

        return response()->json([
            'valid' => (bool) $result['valid'],
            'code' => $result['code'],
            'message' => $result['message'],
            'couponCode' => $result['valid'] ? strtoupper(trim($code)) : null,
            'subtotal' => $totals['subtotal'],
            'discountAmount' => $totals['discountAmount'],
            'shippingFee' => $totals['shippingFee'],
            'totalAmount' => $totals['totalAmount'],
            'isFreeIndore' => $totals['isFreeIndore'],
            'minOrderAmount' => $result['minOrderAmount'],
            'shortfall' => $result['shortfall'],
            'ownershipPending' => $result['ownershipPending'],
            'reward' => $result['reward'],
        ], $status);
    }

    public function applyCoupon(Request $request): JsonResponse
    {
        return $this->validateCoupon($request);
    }

    public function removeCoupon(Request $request): JsonResponse
    {
        $items = is_array($request->input('items')) ? $request->input('items') : [];
        $shippingAddress = is_array($request->input('shippingAddress')) ? $request->input('shippingAddress') : [];

        $totals = $this->pricing->computeOrderTotals($items, $shippingAddress, 0.0);

        return response()->json([
            'removed' => true,
            'couponCode' => null,
            'subtotal' => $totals['subtotal'],
            'discountAmount' => 0.0,
            'shippingFee' => $totals['shippingFee'],
            'totalAmount' => $totals['totalAmount'],
            'isFreeIndore' => $totals['isFreeIndore'],
            'message' => 'Coupon removed.',
        ]);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function resolveCustomerClaims(Request $request): ?array
    {
        $token = $request->header('X-Customer-Token') ?: $request->bearerToken();
        if (! is_string($token) || trim($token) === '') {
            return null;
        }

        $claims = $this->jwt->verify(trim($token));
        if (! $claims || ($claims['scope'] ?? null) !== 'customer_rewards') {
            return null;
        }

        return $claims;
    }

    /**
     * @return \Illuminate\Database\Eloquent\Collection<int, CustomerRewardCode>
     */
    private function queryCustomerRewards(string $email, string $phone)
    {
        $rewards = CustomerRewardCode::query()
            ->where(function ($q) use ($email, $phone): void {
                $added = false;
                if ($email !== '') {
                    $q->where('customer_email', $email);
                    $added = true;
                }
                if ($phone !== '') {
                    $method = $added ? 'orWhere' : 'where';
                    $q->{$method}('customer_phone', $phone);
                }
            })
            ->orderByDesc('issued_at')
            ->orderByDesc('id')
            ->get();

        foreach ($rewards as $reward) {
            if ($reward->isEffectivelyExpired() && $reward->status === CustomerRewardCode::STATUS_ACTIVE) {
                $reward->status = CustomerRewardCode::STATUS_EXPIRED;
                $reward->save();
            }
        }

        return $rewards;
    }
}
