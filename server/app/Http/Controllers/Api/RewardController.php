<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LoyaltyCycle;
use App\Models\LoyaltyReward;
use App\Models\LoyaltySetting;
use App\Models\Order;
use App\Models\User;
use App\Models\WhatsAppConsent;
use App\Models\WhatsAppMessageLog;
use App\Models\WhatsAppSetting;
use App\Services\CustomerResolverService;
use App\Services\JwtService;
use App\Services\LoyaltyRewardService;
use App\Services\RewardQrCodeService;
use App\Services\WhatsAppConsentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class RewardController extends Controller
{
    public function __construct(
        private readonly LoyaltyRewardService $loyalty,
        private readonly CustomerResolverService $customerResolver,
        private readonly RewardQrCodeService $qrService,
        private readonly WhatsAppConsentService $consentService,
        private readonly JwtService $jwt,
    ) {}

    public function publicConfig(): JsonResponse
    {
        $settings = LoyaltySetting::getOrCreateDefault();
        $waSettings = WhatsAppSetting::getOrCreateDefault();

        return response()->json([
            'isEnabled' => (bool) $settings->is_enabled,
            'cycleSize' => (int) $settings->cycle_size,
            'rewardAmount' => (float) $settings->reward_amount,
            'minOrderAmount' => (float) $settings->min_order_amount,
            'couponValidityDays' => (int) $settings->coupon_validity_days,
            'whatsappEnabled' => (bool) ($settings->whatsapp_enabled && $waSettings->isEnabled()),
        ]);
    }

    public function validateCoupon(Request $request): JsonResponse
    {
        $code = (string) $request->input('couponCode', $request->input('code', ''));
        $subtotal = (float) $request->input('subtotal', $request->input('cartSubtotal', 0));
        $email = $request->filled('email') ? (string) $request->input('email') : null;
        $phone = $request->filled('phone') ? (string) $request->input('phone') : null;

        $authUser = $this->resolveOptionalCustomerFromRequest($request);
        $result = $this->loyalty->validateCoupon($code, $subtotal, $email, $phone, $authUser);

        if (! $result['valid']) {
            return response()->json([
                'valid' => false,
                'message' => $result['message'],
                'discountAmount' => 0,
            ], 422);
        }

        return response()->json([
            'valid' => true,
            'message' => $result['message'],
            'discountAmount' => $result['discountAmount'],
            'reward' => $result['reward'],
        ]);
    }

    public function verifyByOrder(Request $request): JsonResponse
    {
        $orderNumber = (string) $request->input('orderNumber', '');
        $contact = (string) $request->input('contact', '');

        $user = $this->customerResolver->verifyByOrder($orderNumber, $contact);
        if (! $user) {
            return response()->json([
                'message' => 'We could not verify that order number and email/mobile combination.',
            ], 401);
        }

        $token = $this->customerResolver->signCustomerToken($user);

        return response()->json([
            'token' => $token,
            'customer' => $user->toApiArray(),
        ]);
    }

    public function requestOtp(Request $request): JsonResponse
    {
        $identifier = (string) $request->input('identifier', $request->input('email', ''));
        $result = $this->customerResolver->requestOtp($identifier);

        if (! $result['sent']) {
            return response()->json(['message' => $result['message']], 404);
        }

        return response()->json($result);
    }

    public function verifyOtp(Request $request): JsonResponse
    {
        $identifier = (string) $request->input('identifier', $request->input('email', ''));
        $otp = (string) $request->input('otp', $request->input('code', ''));

        $user = $this->customerResolver->verifyOtp($identifier, $otp);
        if (! $user) {
            return response()->json(['message' => 'Invalid or expired OTP code.'], 401);
        }

        $token = $this->customerResolver->signCustomerToken($user);

        return response()->json([
            'token' => $token,
            'customer' => $user->toApiArray(),
        ]);
    }

    public function myRewards(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->attributes->get('customer_user');
        $settings = LoyaltySetting::getOrCreateDefault();
        $currentCycle = $this->loyalty->getOrCreateCurrentCycleForCustomer($user);
        if ((int) $currentCycle->cycle_number === 1 && (int) $currentCycle->completed_orders_count === 0) {
            $firstOrder = Order::query()
                ->where('user_id', $user->id)
                ->where('payment_status', 'paid')
                ->whereNotIn('order_status', ['cancelled', 'returned'])
                ->whereNull('loyalty_counted_at')
                ->orderBy('id')
                ->first();
            if ($firstOrder) {
                $this->loyalty->processFirstOrder($firstOrder->id);
                $currentCycle = $currentCycle->fresh();
            }
        }
        $currentCycle->load(['stamps.order', 'reward']);

        // Expire any overdue active rewards for this customer on read
        LoyaltyReward::query()
            ->where('user_id', $user->id)
            ->where('status', 'active')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<', now())
            ->update(['status' => 'expired']);

        $rewards = LoyaltyReward::query()
            ->where('user_id', $user->id)
            ->orderByDesc('id')
            ->get();

        $activeReward = $rewards->first(fn (LoyaltyReward $r) => $r->status === 'active');

        $cyclesHistory = LoyaltyCycle::query()
            ->where('user_id', $user->id)
            ->with('reward')
            ->orderByDesc('cycle_number')
            ->get();

        $rewardsUrl = $this->qrService->buildRewardsUrl($currentCycle->qr_token);
        $qrSvg = $this->qrService->generateSvg($rewardsUrl);

        $consent = null;
        if ($user->normalized_phone) {
            $consent = WhatsAppConsent::query()->where('phone_number', $user->normalized_phone)->first();
        }

        $recentWaStatus = WhatsAppMessageLog::query()
            ->where('customer_id', $user->id)
            ->where('is_test', false)
            ->orderByDesc('id')
            ->limit(5)
            ->get(['id', 'message_type', 'status', 'sent_at', 'delivered_at', 'read_at', 'created_at']);

        $completedOrders = (int) $currentCycle->completed_orders_count;
        $cycleSize = max(1, (int) $currentCycle->cycle_size);

        $stamps = $currentCycle->stamps
            ->where('status', 'counted')
            ->values()
            ->map(fn ($s) => [
                'stepNumber' => (int) $s->step_number,
                'orderNumber' => $s->order?->order_number,
                'countedAt' => $s->counted_at?->toISOString(),
            ]);

        $eligibleOrdersCount = Order::query()
            ->where('user_id', $user->id)
            ->whereNotNull('loyalty_counted_at')
            ->count();

        return response()->json([
            'customer' => $user->toApiArray(),
            'program' => [
                'isEnabled' => (bool) $settings->is_enabled,
                'cycleSize' => $cycleSize,
                'rewardAmount' => (float) $settings->reward_amount,
                'minOrderAmount' => (float) $settings->min_order_amount,
                'couponValidityDays' => (int) $settings->coupon_validity_days,
            ],
            'currentCycle' => [
                'id' => (string) $currentCycle->id,
                'cycleNumber' => (int) $currentCycle->cycle_number,
                'cycleSize' => $cycleSize,
                'completedOrdersCount' => $completedOrders,
                'remainingOrders' => max(0, $cycleSize - $completedOrders),
                'status' => $currentCycle->status,
                'qrToken' => $currentCycle->qr_token,
                'rewardsUrl' => $rewardsUrl,
                'qrSvg' => $qrSvg,
                'stamps' => $stamps,
            ],
            'activeReward' => $activeReward,
            'rewards' => $rewards,
            'cyclesHistory' => $cyclesHistory,
            'eligibleOrdersCount' => $eligibleOrdersCount,
            'whatsapp' => [
                'marketingConsent' => $consent ? $consent->canReceiveMarketing() : (bool) $user->whatsapp_marketing_consent,
                'transactionalConsent' => $consent ? $consent->canReceiveTransactional() : (bool) $user->whatsapp_transactional_consent,
                'optedOut' => $consent ? $consent->isOptedOut() : ($user->whatsapp_opted_out_at !== null && ! $user->whatsapp_marketing_consent),
                'consentedAt' => ($consent?->consented_at ?? $user->whatsapp_consented_at)?->toISOString(),
                'optedOutAt' => ($consent?->withdrawn_at ?? $user->whatsapp_opted_out_at)?->toISOString(),
                'phoneNumber' => $user->phone ?: $user->normalized_phone,
                'recentNotifications' => $recentWaStatus,
            ],
        ]);
    }

    public function myQrCode(Request $request): Response|JsonResponse
    {
        /** @var User $user */
        $user = $request->attributes->get('customer_user');
        $cycle = $this->loyalty->getOrCreateCurrentCycleForCustomer($user);
        $url = $this->qrService->buildRewardsUrl($cycle->qr_token);
        $svg = $this->qrService->generateSvg($url);

        if ($request->query('format') === 'json') {
            return response()->json(['qrUrl' => $url, 'svg' => $svg]);
        }

        return response($svg, 200, ['Content-Type' => 'image/svg+xml']);
    }

    public function updatePreferences(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->attributes->get('customer_user');
        $marketing = filter_var($request->input('whatsappMarketingConsent', false), FILTER_VALIDATE_BOOLEAN);
        $transactional = $request->has('whatsappTransactionalConsent')
            ? filter_var($request->input('whatsappTransactionalConsent'), FILTER_VALIDATE_BOOLEAN)
            : null;
        $phone = $request->filled('phone') ? (string) $request->input('phone') : null;

        $consent = $this->consentService->updateCustomerPreferences(
            user: $user,
            marketingConsent: $marketing,
            transactionalConsent: $transactional,
            rawPhone: $phone,
            source: 'my_rewards',
        );

        $user->refresh();

        return response()->json([
            'message' => $marketing
                ? 'WhatsApp loyalty & reward updates enabled.'
                : 'You have been opted out of WhatsApp promotional & loyalty messages.',
            'whatsapp' => [
                'marketingConsent' => $consent ? $consent->canReceiveMarketing() : (bool) $user->whatsapp_marketing_consent,
                'transactionalConsent' => $consent ? $consent->canReceiveTransactional() : (bool) $user->whatsapp_transactional_consent,
                'optedOut' => $consent ? $consent->isOptedOut() : ($user->whatsapp_opted_out_at !== null && ! $user->whatsapp_marketing_consent),
                'consentedAt' => ($consent?->consented_at ?? $user->whatsapp_consented_at)?->toISOString(),
                'optedOutAt' => ($consent?->withdrawn_at ?? $user->whatsapp_opted_out_at)?->toISOString(),
                'phoneNumber' => $user->phone ?: $user->normalized_phone,
            ],
        ]);
    }

    private function resolveOptionalCustomerFromRequest(Request $request): ?User
    {
        $bearer = $request->bearerToken();
        if (! $bearer) {
            return null;
        }
        $decoded = $this->jwt->verify($bearer);
        if (! $decoded || empty($decoded['id'])) {
            return null;
        }

        return User::query()->find($decoded['id']);
    }
}
