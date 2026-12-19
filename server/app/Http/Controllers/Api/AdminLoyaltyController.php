<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LoyaltyCycle;
use App\Models\LoyaltyReward;
use App\Models\LoyaltySetting;
use App\Services\RewardQrCodeService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Artisan;

class AdminLoyaltyController extends Controller
{
    public function __construct(
        private readonly RewardQrCodeService $qrService,
    ) {}

    public function dashboard(): JsonResponse
    {
        $settings = LoyaltySetting::getOrCreateDefault();

        LoyaltyReward::query()
            ->where('status', 'active')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<', now())
            ->update(['status' => 'expired']);

        $inProgressCycles = LoyaltyCycle::query()->where('status', 'in_progress')->count();
        $unlockedCycles = LoyaltyCycle::query()->where('status', 'unlocked')->count();
        $redeemedCycles = LoyaltyCycle::query()->where('status', 'redeemed')->count();

        $activeRewards = LoyaltyReward::query()->where('status', 'active')->count();
        $redeemedRewards = LoyaltyReward::query()->where('status', 'redeemed')->count();
        $expiredRewards = LoyaltyReward::query()->where('status', 'expired')->count();
        $totalDiscountGranted = (float) LoyaltyReward::query()->where('status', 'redeemed')->sum('reward_amount');

        return response()->json([
            'settings' => $settings,
            'stats' => [
                'inProgressCycles' => $inProgressCycles,
                'unlockedCycles' => $unlockedCycles,
                'redeemedCycles' => $redeemedCycles,
                'activeRewards' => $activeRewards,
                'redeemedRewards' => $redeemedRewards,
                'expiredRewards' => $expiredRewards,
                'totalDiscountGranted' => $totalDiscountGranted,
            ],
        ]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $settings = LoyaltySetting::getOrCreateDefault();

        $boolMap = [
            'isEnabled' => 'is_enabled',
            'autoResetCycleOnRedemption' => 'auto_reset_cycle_on_redemption',
            'countAdminOrders' => 'count_admin_orders',
            'countTestOrders' => 'count_test_orders',
            'whatsappEnabled' => 'whatsapp_enabled',
            'firstOrderMsgEnabled' => 'first_order_msg_enabled',
            'progressMsgEnabled' => 'progress_msg_enabled',
            'rewardUnlockedMsgEnabled' => 'reward_unlocked_msg_enabled',
            'reminderMsgEnabled' => 'reminder_msg_enabled',
            'requireWhatsappConsent' => 'require_whatsapp_consent',
        ];

        foreach ($boolMap as $inputKey => $col) {
            if ($request->has($inputKey)) {
                $settings->{$col} = filter_var($request->input($inputKey), FILTER_VALIDATE_BOOLEAN);
            }
        }

        if ($request->has('cycleSize')) {
            $settings->cycle_size = max(1, min(20, (int) $request->input('cycleSize')));
        }
        if ($request->has('rewardAmount')) {
            $settings->reward_amount = max(1.0, (float) $request->input('rewardAmount'));
        }
        if ($request->has('minOrderAmount')) {
            $settings->min_order_amount = max(0.0, (float) $request->input('minOrderAmount'));
        }
        if ($request->has('minQualifyingOrderAmount')) {
            $settings->min_qualifying_order_amount = max(0.0, (float) $request->input('minQualifyingOrderAmount'));
        }
        if ($request->has('couponValidityDays')) {
            $settings->coupon_validity_days = max(1, min(1825, (int) $request->input('couponValidityDays')));
        }
        if ($request->has('inactivityReminderDays')) {
            $settings->inactivity_reminder_days = max(1, min(365, (int) $request->input('inactivityReminderDays')));
        }
        if ($request->has('expiryReminderDaysPrimary')) {
            $settings->expiry_reminder_days_primary = max(1, min(365, (int) $request->input('expiryReminderDaysPrimary')));
        }
        if ($request->has('expiryReminderDaysFinal')) {
            $settings->expiry_reminder_days_final = max(1, min(365, (int) $request->input('expiryReminderDaysFinal')));
        }
        if ($request->has('reminderCooldownHours')) {
            $settings->reminder_cooldown_hours = max(1, min(720, (int) $request->input('reminderCooldownHours')));
        }
        if ($request->has('maxRetries')) {
            $settings->max_retries = max(0, min(10, (int) $request->input('maxRetries')));
        }
        if (is_array($request->input('retryBackoffSeconds'))) {
            $settings->retry_backoff_seconds = array_values(array_map(
                static fn ($v) => max(5, (int) $v),
                $request->input('retryBackoffSeconds')
            ));
        }
        if ($request->filled('qrBaseUrl')) {
            $settings->qr_base_url = rtrim(trim((string) $request->input('qrBaseUrl')), '/');
        }

        $adminPayload = $request->attributes->get('admin_user');
        if (! empty($adminPayload['id'])) {
            $settings->updated_by_user_id = (int) $adminPayload['id'];
        }

        $settings->save();

        return response()->json([
            'message' => 'Loyalty reward settings updated.',
            'settings' => $settings->fresh(),
        ]);
    }

    public function cycles(Request $request): JsonResponse
    {
        $query = LoyaltyCycle::query()
            ->with(['user:id,name,email,phone,normalized_phone,whatsapp_marketing_consent,whatsapp_opted_out_at', 'reward', 'stamps.order'])
            ->orderByDesc('updated_at')
            ->orderByDesc('id');

        if ($request->filled('status') && $request->query('status') !== 'all') {
            $query->where('status', (string) $request->query('status'));
        }

        if ($request->filled('search')) {
            $like = '%' . trim((string) $request->query('search')) . '%';
            $query->whereHas('user', function ($uq) use ($like): void {
                $uq->where('name', 'like', $like)
                    ->orWhere('email', 'like', $like)
                    ->orWhere('phone', 'like', $like)
                    ->orWhere('normalized_phone', 'like', $like);
            });
        }

        $cycles = $query->limit(100)->get()->map(function (LoyaltyCycle $c): array {
            $arr = $c->toArray();
            $arr['customer'] = $c->user ? [
                'id' => (string) $c->user->id,
                'name' => $c->user->name,
                'email' => $c->user->email,
                'phone' => $c->user->phone ?: $c->user->normalized_phone,
                'whatsappMarketingConsent' => (bool) $c->user->whatsapp_marketing_consent,
            ] : null;
            $arr['reward'] = $c->reward?->toArray();
            $arr['rewardsUrl'] = $this->qrService->buildRewardsUrl($c->qr_token);
            $arr['stamps'] = $c->stamps->where('status', 'counted')->values()->map(fn ($s) => [
                'stepNumber' => (int) $s->step_number,
                'orderNumber' => $s->order?->order_number,
                'countedAt' => $s->counted_at?->toISOString(),
            ]);

            return $arr;
        });

        return response()->json(['cycles' => $cycles]);
    }

    public function rewards(Request $request): JsonResponse
    {
        $query = LoyaltyReward::query()
            ->with(['user:id,name,email,phone,normalized_phone', 'redeemedOrder:id,order_number'])
            ->orderByDesc('id');

        if ($request->filled('status') && $request->query('status') !== 'all') {
            $query->where('status', (string) $request->query('status'));
        }

        if ($request->filled('search')) {
            $like = '%' . trim((string) $request->query('search')) . '%';
            $query->where(function ($sub) use ($like): void {
                $sub->where('reward_code', 'like', $like)
                    ->orWhereHas('user', function ($uq) use ($like): void {
                        $uq->where('name', 'like', $like)
                            ->orWhere('email', 'like', $like)
                            ->orWhere('phone', 'like', $like);
                    });
            });
        }

        $rewards = $query->limit(100)->get()->map(function (LoyaltyReward $r): array {
            $arr = $r->toArray();
            $arr['customer'] = $r->user ? [
                'id' => (string) $r->user->id,
                'name' => $r->user->name,
                'email' => $r->user->email,
                'phone' => $r->user->phone ?: $r->user->normalized_phone,
            ] : null;
            $arr['redeemedOrderNumber'] = $r->redeemedOrder?->order_number;

            return $arr;
        });

        return response()->json(['rewards' => $rewards]);
    }

    public function updateRewardStatus(Request $request, string $id): JsonResponse
    {
        $reward = LoyaltyReward::query()->find($id);
        if (! $reward) {
            return response()->json(['message' => 'Reward not found'], 404);
        }

        $next = (string) $request->input('status', '');
        if (! in_array($next, ['active', 'disabled', 'cancelled'], true)) {
            return response()->json(['message' => 'Invalid reward status'], 422);
        }

        if ($reward->status === 'redeemed') {
            return response()->json(['message' => 'Redeemed rewards cannot be modified.'], 422);
        }

        $reward->status = $next;
        $reward->save();

        return response()->json(['reward' => $reward->fresh()]);
    }

    public function cycleQr(string $id): Response|JsonResponse
    {
        $cycle = LoyaltyCycle::query()->find($id);
        if (! $cycle) {
            return response()->json(['message' => 'Loyalty cycle not found'], 404);
        }

        $url = $this->qrService->buildRewardsUrl($cycle->qr_token);
        $svg = $this->qrService->generateSvg($url);

        return response($svg, 200, ['Content-Type' => 'image/svg+xml']);
    }

    public function downloadThankYouCardPdf(string $id): Response|JsonResponse
    {
        $cycle = LoyaltyCycle::query()->with('user')->find($id);
        if (! $cycle) {
            return response()->json(['message' => 'Loyalty cycle not found'], 404);
        }

        $settings = LoyaltySetting::getOrCreateDefault();
        $url = $this->qrService->buildRewardsUrl($cycle->qr_token);
        $qrDataUri = $this->qrService->generateDataUri($url);

        $pdf = Pdf::loadView('pdf.loyalty-thank-you-card', [
            'customerName' => $cycle->user?->name ?? 'Valued Pure Desi Patron',
            'cycle' => $cycle,
            'settings' => $settings,
            'rewardsUrl' => $url,
            'qrDataUri' => $qrDataUri,
        ])->setPaper('a6', 'landscape');

        return $pdf->download("puredesi-thank-you-card-cycle-{$cycle->id}.pdf");
    }

    public function runReminders(): JsonResponse
    {
        Artisan::call('loyalty:expire-rewards');
        Artisan::call('loyalty:send-reminders');
        $output = trim(Artisan::output());

        return response()->json([
            'message' => 'Loyalty reminder scheduler executed.',
            'output' => $output,
        ]);
    }
}
