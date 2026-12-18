<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\SendWhatsAppRewardNotificationJob;
use App\Models\CustomerRewardCode;
use App\Models\LoyaltyRewardSetting;
use App\Models\Order;
use App\Models\RewardNotificationLog;
use App\Models\RewardRedemptionLog;
use App\Services\RewardCardPdfService;
use App\Services\RewardGenerationService;
use App\Services\RewardQrCodeService;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminLoyaltyRewardController extends Controller
{
    public function __construct(
        private readonly RewardGenerationService $generator,
        private readonly RewardQrCodeService $qrService,
        private readonly RewardCardPdfService $pdfService,
    ) {}

    public function dashboard(): JsonResponse
    {
        if (! Schema::hasTable('customer_reward_codes')) {
            return response()->json([
                'totalRewards' => 0,
                'activeRewards' => 0,
                'reservedRewards' => 0,
                'redeemedRewards' => 0,
                'expiredRewards' => 0,
                'disabledRewards' => 0,
                'cancelledRewards' => 0,
                'totalDiscountGiven' => 0,
                'repeatOrdersGenerated' => 0,
                'revenueFromRedemptions' => 0,
                'redemptionRate' => 0,
                'repeatCustomerPercentage' => 0,
                'whatsappSent' => 0,
                'whatsappDelivered' => 0,
                'whatsappRead' => 0,
                'whatsappFailed' => 0,
                'whatsappQueued' => 0,
                'dailySeries' => [],
            ]);
        }

        // Sync overdue active rewards lazily on dashboard read
        CustomerRewardCode::query()
            ->where('status', CustomerRewardCode::STATUS_ACTIVE)
            ->where('expires_at', '<=', now())
            ->update(['status' => CustomerRewardCode::STATUS_EXPIRED]);

        $rewards = CustomerRewardCode::query()->get();
        $total = $rewards->count();
        $active = $rewards->where('status', CustomerRewardCode::STATUS_ACTIVE)->count();
        $reserved = $rewards->where('status', CustomerRewardCode::STATUS_RESERVED)->count();
        $redeemed = $rewards->where('status', CustomerRewardCode::STATUS_REDEEMED)->count();
        $expired = $rewards->where('status', CustomerRewardCode::STATUS_EXPIRED)->count();
        $disabled = $rewards->where('status', CustomerRewardCode::STATUS_DISABLED)->count();
        $cancelled = $rewards->where('status', CustomerRewardCode::STATUS_CANCELLED)->count();

        $redeemedOrderIds = $rewards->pluck('redeemed_order_id')->filter()->unique()->values();
        $redeemedOrders = $redeemedOrderIds->isNotEmpty()
            ? Order::query()->whereIn('id', $redeemedOrderIds)->where('order_status', '!=', 'cancelled')->get()
            : collect();

        $totalDiscountGiven = round((float) $rewards->where('status', CustomerRewardCode::STATUS_REDEEMED)->sum(
            fn (CustomerRewardCode $r) => (float) ($r->redeemed_discount_amount ?? $r->discount_amount)
        ), 2);
        $revenueFromRedemptions = round((float) $redeemedOrders->sum('total_amount'), 2);
        $redemptionRate = $total > 0 ? round(($redeemed / $total) * 100, 1) : 0.0;

        // Repeat customer % across non-cancelled orders
        $allValidOrders = Order::query()
            ->where('order_status', '!=', 'cancelled')
            ->get(['id', 'customer_email', 'customer_phone', 'shipping_address']);

        $customerOrderCounts = [];
        foreach ($allValidOrders as $ord) {
            $email = CustomerRewardCode::normalizeEmail((string) ($ord->customer_email ?: ($ord->shipping_address['email'] ?? '')));
            $phone = CustomerRewardCode::normalizePhone((string) ($ord->customer_phone ?: ($ord->shipping_address['phone'] ?? '')));
            $key = $phone !== '' ? 'p:' . $phone : ($email !== '' ? 'e:' . $email : 'o:' . $ord->id);
            $customerOrderCounts[$key] = ($customerOrderCounts[$key] ?? 0) + 1;
        }
        $uniqueCustomers = count($customerOrderCounts);
        $repeatCustomers = count(array_filter($customerOrderCounts, fn (int $c) => $c >= 2));
        $repeatCustomerPercentage = $uniqueCustomers > 0 ? round(($repeatCustomers / $uniqueCustomers) * 100, 1) : 0.0;

        $notifLogs = Schema::hasTable('reward_notification_logs')
            ? RewardNotificationLog::query()->where('channel', 'whatsapp')->get(['status'])
            : collect();

        $whatsappSent = $notifLogs->whereIn('status', ['sent', 'delivered', 'read'])->count();
        $whatsappDelivered = $notifLogs->whereIn('status', ['delivered', 'read'])->count();
        $whatsappRead = $notifLogs->where('status', 'read')->count();
        $whatsappFailed = $notifLogs->where('status', 'failed')->count();
        $whatsappQueued = $notifLogs->where('status', 'queued')->count();

        // 14-day chart series
        $dailySeries = [];
        for ($i = 13; $i >= 0; $i--) {
            $day = now()->subDays($i)->startOfDay();
            $dayEnd = (clone $day)->endOfDay();
            $issuedDay = $rewards->filter(fn (CustomerRewardCode $r) => $r->issued_at && $r->issued_at->between($day, $dayEnd))->count();
            $redeemedDay = $rewards->filter(fn (CustomerRewardCode $r) => $r->redeemed_at && $r->redeemed_at->between($day, $dayEnd))->count();

            $dailySeries[] = [
                'date' => $day->format('Y-m-d'),
                'label' => $day->format('d M'),
                'issued' => $issuedDay,
                'redeemed' => $redeemedDay,
            ];
        }

        return response()->json([
            'totalRewards' => $total,
            'activeRewards' => $active,
            'reservedRewards' => $reserved,
            'redeemedRewards' => $redeemed,
            'expiredRewards' => $expired,
            'disabledRewards' => $disabled,
            'cancelledRewards' => $cancelled,
            'totalDiscountGiven' => $totalDiscountGiven,
            'repeatOrdersGenerated' => $redeemedOrders->count(),
            'revenueFromRedemptions' => $revenueFromRedemptions,
            'redemptionRate' => $redemptionRate,
            'repeatCustomerPercentage' => $repeatCustomerPercentage,
            'whatsappSent' => $whatsappSent,
            'whatsappDelivered' => $whatsappDelivered,
            'whatsappRead' => $whatsappRead,
            'whatsappFailed' => $whatsappFailed,
            'whatsappQueued' => $whatsappQueued,
            'dailySeries' => $dailySeries,
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $perPage = min(100, max(5, (int) $request->query('perPage', 20)));
        $query = $this->filteredRewardsQuery($request)
            ->orderByDesc('issued_at')
            ->orderByDesc('id');

        $paginator = $query->paginate($perPage);

        return response()->json([
            'data' => collect($paginator->items())->map(fn (CustomerRewardCode $r) => $r->toAdminArray())->values(),
            'pagination' => [
                'currentPage' => $paginator->currentPage(),
                'lastPage' => $paginator->lastPage(),
                'perPage' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function show(string $id): JsonResponse
    {
        /** @var CustomerRewardCode|null $reward */
        $reward = CustomerRewardCode::query()
            ->with(['originalOrder', 'redeemedOrder', 'redemptionLogs', 'notificationLogs'])
            ->find($id);

        if (! $reward) {
            return response()->json(['message' => 'Reward not found'], 404);
        }

        return response()->json([
            'reward' => $reward->toAdminArray(),
            'originalOrder' => $reward->originalOrder?->toArray(),
            'redeemedOrder' => $reward->redeemedOrder?->toArray(),
            'redemptionLogs' => $reward->redemptionLogs->map->toArray()->values(),
            'notificationLogs' => $reward->notificationLogs->map->toArray()->values(),
        ]);
    }

    public function generateForOrder(Request $request, string $orderId): JsonResponse
    {
        /** @var Order|null $order */
        $order = Order::query()->find($orderId);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        $force = (bool) $request->boolean('force', false);
        $reward = $this->generator->generateForOrder($order, $force);

        if (! $reward) {
            return response()->json([
                'message' => 'Order is not eligible for reward generation under current loyalty rules (check delivery status, payment status, or first-order eligibility).',
            ], 422);
        }

        return response()->json([
            'reward' => $reward->toAdminArray(),
            'message' => "Reward {$reward->coupon_code} ready for order #{$order->order_number}.",
        ], 201);
    }

    public function disable(Request $request, string $id): JsonResponse
    {
        return $this->transitionStatus($request, $id, CustomerRewardCode::STATUS_DISABLED, 'disabled');
    }

    public function enable(Request $request, string $id): JsonResponse
    {
        /** @var CustomerRewardCode|null $reward */
        $reward = CustomerRewardCode::query()->find($id);
        if (! $reward) {
            return response()->json(['message' => 'Reward not found'], 404);
        }

        if ($reward->status === CustomerRewardCode::STATUS_REDEEMED) {
            return response()->json(['message' => 'Redeemed rewards cannot be re-enabled.'], 422);
        }

        if ($reward->expires_at && $reward->expires_at->isPast()) {
            return response()->json(['message' => 'Reward is expired. Extend its expiry date first to enable it.'], 422);
        }

        $reward->status = CustomerRewardCode::STATUS_ACTIVE;
        $reward->save();
        $this->logAdminAction($request, $reward, 'enabled');

        return response()->json(['reward' => $reward->toAdminArray(), 'message' => 'Reward enabled.']);
    }

    public function cancel(Request $request, string $id): JsonResponse
    {
        return $this->transitionStatus($request, $id, CustomerRewardCode::STATUS_CANCELLED, 'cancelled');
    }

    public function extendExpiry(Request $request, string $id): JsonResponse
    {
        /** @var CustomerRewardCode|null $reward */
        $reward = CustomerRewardCode::query()->find($id);
        if (! $reward) {
            return response()->json(['message' => 'Reward not found'], 404);
        }

        if ($reward->status === CustomerRewardCode::STATUS_REDEEMED) {
            return response()->json(['message' => 'Cannot extend an already redeemed reward.'], 422);
        }

        $days = (int) $request->input('days', 0);
        $expiresAtInput = $request->input('expiresAt');

        if ($expiresAtInput) {
            $newExpiry = Carbon::parse((string) $expiresAtInput)->endOfDay();
            if ($newExpiry->isPast()) {
                return response()->json(['message' => 'New expiry date must be in the future.'], 422);
            }
        } elseif ($days >= 1 && $days <= 365) {
            $base = ($reward->expires_at && $reward->expires_at->isFuture()) ? $reward->expires_at : now();
            $newExpiry = (clone $base)->addDays($days);
        } else {
            return response()->json(['message' => 'Provide valid extension days (1-365) or a future expiresAt date.'], 422);
        }

        $reward->expires_at = $newExpiry;
        if ($reward->status === CustomerRewardCode::STATUS_EXPIRED) {
            $reward->status = CustomerRewardCode::STATUS_ACTIVE;
        }
        $reward->save();

        $this->logAdminAction($request, $reward, 'extended', [
            'newExpiresAt' => $newExpiry->toISOString(),
            'daysAdded' => $days ?: null,
        ]);

        return response()->json([
            'reward' => $reward->toAdminArray(),
            'message' => 'Reward expiry extended to ' . $newExpiry->format('d M Y') . '.',
        ]);
    }

    public function resendReminder(Request $request, string $id): JsonResponse
    {
        /** @var CustomerRewardCode|null $reward */
        $reward = CustomerRewardCode::query()->find($id);
        if (! $reward) {
            return response()->json(['message' => 'Reward not found'], 404);
        }

        if ($reward->effectiveStatus() !== CustomerRewardCode::STATUS_ACTIVE) {
            return response()->json(['message' => 'Reminders can only be sent for active rewards.'], 422);
        }

        if (empty($reward->customer_phone)) {
            return response()->json(['message' => 'Customer mobile number is missing on this reward.'], 422);
        }

        $reward->whatsapp_status = 'queued';
        $reward->save();

        SendWhatsAppRewardNotificationJob::dispatch($reward->id, 'manual_resend', true);
        $this->logAdminAction($request, $reward, 'reminder_queued');

        return response()->json([
            'reward' => $reward->fresh()->toAdminArray(),
            'message' => 'WhatsApp reminder queued for ' . $reward->customer_phone . '.',
        ]);
    }

    public function downloadCardPdf(Request $request, string $id): Response|JsonResponse
    {
        /** @var CustomerRewardCode|null $reward */
        $reward = CustomerRewardCode::query()->find($id);
        if (! $reward) {
            return response()->json(['message' => 'Reward not found'], 404);
        }

        $printReady = $request->boolean('printReady', true);
        $pdfBytes = $this->pdfService->generateSingleCardPdf($reward, $printReady);
        $filename = "pure-desi-reward-card-{$reward->coupon_code}.pdf";

        return response($pdfBytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }

    public function bulkCardsPdf(Request $request): Response|JsonResponse
    {
        $ids = $request->input('rewardIds', []);
        $printReady = $request->boolean('printReady', true);

        $query = CustomerRewardCode::query()->orderByDesc('issued_at');
        if (is_array($ids) && count($ids) > 0) {
            $query->whereIn('id', array_map('intval', $ids));
        } else {
            $query = $this->filteredRewardsQuery($request)->orderByDesc('issued_at')->limit(50);
        }

        $rewards = $query->get();
        if ($rewards->isEmpty()) {
            return response()->json(['message' => 'No rewards selected for bulk card generation.'], 422);
        }

        $pdfBytes = $this->pdfService->generateBulkCardsPdf($rewards, $printReady);
        $filename = 'pure-desi-reward-cards-batch-' . now()->format('Ymd-His') . '.pdf';

        return response($pdfBytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }

    public function exportCsv(Request $request): StreamedResponse
    {
        $rewards = $this->filteredRewardsQuery($request)->orderByDesc('issued_at')->get();
        $filename = 'pure-desi-loyalty-rewards-' . now()->format('Ymd-His') . '.csv';

        return response()->streamDownload(function () use ($rewards): void {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, [
                'Reward UID',
                'Coupon Code',
                'Customer Name',
                'Customer Email',
                'Customer Mobile',
                'Original Order',
                'Discount Amount',
                'Min Order Amount',
                'Issue Date',
                'Expiry Date',
                'Redemption Date',
                'Redeemed Order',
                'Status',
                'WhatsApp Status',
                'Landing URL',
            ]);

            foreach ($rewards as $r) {
                fputcsv($handle, [
                    $r->reward_uid,
                    $r->coupon_code,
                    $r->customer_name,
                    $r->customer_email,
                    $r->customer_phone,
                    $r->original_order_number,
                    $r->discount_amount,
                    $r->min_order_amount,
                    $r->issued_at?->format('Y-m-d H:i:s'),
                    $r->expires_at?->format('Y-m-d H:i:s'),
                    $r->redeemed_at?->format('Y-m-d H:i:s'),
                    $r->redeemed_order_number,
                    $r->effectiveStatus(),
                    $r->whatsapp_status,
                    $r->getRewardLandingUrl(),
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=utf-8',
        ]);
    }

    public function exportPdf(Request $request): Response
    {
        $rewards = $this->filteredRewardsQuery($request)->orderByDesc('issued_at')->limit(250)->get();
        $stats = $this->dashboard()->getData(true);
        $pdfBytes = $this->pdfService->generateReportPdf($stats, $rewards);
        $filename = 'pure-desi-loyalty-report-' . now()->format('Ymd-His') . '.pdf';

        return response($pdfBytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }

    public function getSettings(): JsonResponse
    {
        $settings = LoyaltyRewardSetting::getOrCreateDefault();

        return response()->json($settings->toAdminArray());
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'isEnabled' => ['sometimes', 'boolean'],
            'rewardAmount' => ['sometimes', 'numeric', 'min:1', 'max:10000'],
            'minOrderAmount' => ['sometimes', 'numeric', 'min:0', 'max:100000'],
            'validityDays' => ['sometimes', 'integer', 'min:1', 'max:730'],
            'codePrefix' => ['sometimes', 'string', 'min:2', 'max:8'],
            'firstOrderOnly' => ['sometimes', 'boolean'],
            'minQualifyingOrderAmount' => ['sometimes', 'numeric', 'min:0', 'max:100000'],
            'requirePaidOrder' => ['sometimes', 'boolean'],
            'generateAfterDelivery' => ['sometimes', 'boolean'],
            'eligibleProductCodes' => ['sometimes', 'array'],
            'eligibleCategories' => ['sometimes', 'array'],
            'allowCouponCombination' => ['sometimes', 'boolean'],
            'enforceCustomerOwnership' => ['sometimes', 'boolean'],
            'releaseOnCancelOrRefund' => ['sometimes', 'boolean'],
            'reservationTtlMinutes' => ['sometimes', 'integer', 'min:5', 'max:240'],
            'whatsappEnabled' => ['sometimes', 'boolean'],
            'whatsappProvider' => ['sometimes', 'string', 'max:50'],
            'whatsappApiUrl' => ['sometimes', 'nullable', 'string', 'max:255'],
            'whatsappPhoneNumberId' => ['sometimes', 'nullable', 'string', 'max:100'],
            'whatsappSenderNumber' => ['sometimes', 'nullable', 'string', 'max:32'],
            'whatsappAccessToken' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'whatsappAppSecret' => ['sometimes', 'nullable', 'string', 'max:500'],
            'whatsappVerifyToken' => ['sometimes', 'nullable', 'string', 'max:120'],
            'whatsappTemplateName' => ['sometimes', 'string', 'max:120'],
            'whatsappTemplateLanguage' => ['sometimes', 'string', 'max:20'],
            'whatsappSendOnActivation' => ['sometimes', 'boolean'],
            'whatsappReminderDaysBefore' => ['sometimes', 'array'],
            'whatsappMaxAttempts' => ['sometimes', 'integer', 'min:1', 'max:10'],
            'qrLandingConfig' => ['sometimes', 'array'],
            'cardDesignConfig' => ['sometimes', 'array'],
        ]);

        $settings = LoyaltyRewardSetting::getOrCreateDefault();

        $map = [
            'isEnabled' => 'is_enabled',
            'rewardAmount' => 'reward_amount',
            'minOrderAmount' => 'min_order_amount',
            'validityDays' => 'validity_days',
            'codePrefix' => 'code_prefix',
            'firstOrderOnly' => 'first_order_only',
            'minQualifyingOrderAmount' => 'min_qualifying_order_amount',
            'requirePaidOrder' => 'require_paid_order',
            'generateAfterDelivery' => 'generate_after_delivery',
            'eligibleProductCodes' => 'eligible_product_codes',
            'eligibleCategories' => 'eligible_categories',
            'allowCouponCombination' => 'allow_coupon_combination',
            'enforceCustomerOwnership' => 'enforce_customer_ownership',
            'releaseOnCancelOrRefund' => 'release_on_cancel_or_refund',
            'reservationTtlMinutes' => 'reservation_ttl_minutes',
            'whatsappEnabled' => 'whatsapp_enabled',
            'whatsappProvider' => 'whatsapp_provider',
            'whatsappApiUrl' => 'whatsapp_api_url',
            'whatsappPhoneNumberId' => 'whatsapp_phone_number_id',
            'whatsappSenderNumber' => 'whatsapp_sender_number',
            'whatsappVerifyToken' => 'whatsapp_verify_token',
            'whatsappTemplateName' => 'whatsapp_template_name',
            'whatsappTemplateLanguage' => 'whatsapp_template_language',
            'whatsappSendOnActivation' => 'whatsapp_send_on_activation',
            'whatsappReminderDaysBefore' => 'whatsapp_reminder_days_before',
            'whatsappMaxAttempts' => 'whatsapp_max_attempts',
            'qrLandingConfig' => 'qr_landing_config',
            'cardDesignConfig' => 'card_design_config',
        ];

        foreach ($map as $inputKey => $column) {
            if (array_key_exists($inputKey, $validated)) {
                $val = $validated[$inputKey];
                if ($inputKey === 'codePrefix') {
                    $val = strtoupper(preg_replace('/[^A-Z0-9]/i', '', (string) $val) ?: 'PD');
                }
                $settings->{$column} = $val;
            }
        }

        if (! empty($validated['whatsappAccessToken'])) {
            $settings->setWhatsappAccessToken((string) $validated['whatsappAccessToken']);
        }
        if (! empty($validated['whatsappAppSecret'])) {
            $settings->setWhatsappAppSecret((string) $validated['whatsappAppSecret']);
        }

        $settings->save();

        return response()->json([
            'settings' => $settings->fresh()->toAdminArray(),
            'message' => 'Loyalty reward settings updated successfully.',
        ]);
    }

    private function transitionStatus(Request $request, string $id, string $targetStatus, string $action): JsonResponse
    {
        /** @var CustomerRewardCode|null $reward */
        $reward = CustomerRewardCode::query()->find($id);
        if (! $reward) {
            return response()->json(['message' => 'Reward not found'], 404);
        }

        if ($reward->status === CustomerRewardCode::STATUS_REDEEMED) {
            return response()->json(['message' => 'Already redeemed rewards cannot be modified.'], 422);
        }

        $reward->status = $targetStatus;
        $reward->reserved_at = null;
        $reward->reserved_for_order_id = null;
        $reward->save();

        $this->logAdminAction($request, $reward, $action);

        return response()->json([
            'reward' => $reward->toAdminArray(),
            'message' => "Reward {$reward->coupon_code} marked as {$targetStatus}.",
        ]);
    }

    /**
     * @param  array<string, mixed>  $details
     */
    private function logAdminAction(Request $request, CustomerRewardCode $reward, string $action, array $details = []): void
    {
        $admin = $request->attributes->get('admin_user');

        RewardRedemptionLog::create([
            'reward_id' => $reward->id,
            'action' => $action,
            'actor_type' => 'admin',
            'actor_identifier' => (string) ($admin['email'] ?? 'admin'),
            'ip_address' => $request->ip(),
            'user_agent' => $request->userAgent() ? mb_strimwidth((string) $request->userAgent(), 0, 250, '') : null,
            'details' => $details,
        ]);
    }

    private function filteredRewardsQuery(Request $request): Builder
    {
        $query = CustomerRewardCode::query();

        $search = trim((string) $request->query('search', ''));
        if ($search !== '') {
            $like = '%' . $search . '%';
            $query->where(function (Builder $q) use ($like): void {
                $q->where('coupon_code', 'like', $like)
                    ->orWhere('reward_uid', 'like', $like)
                    ->orWhere('customer_name', 'like', $like)
                    ->orWhere('customer_email', 'like', $like)
                    ->orWhere('customer_phone', 'like', $like)
                    ->orWhere('original_order_number', 'like', $like)
                    ->orWhere('redeemed_order_number', 'like', $like);
            });
        }

        $status = trim((string) $request->query('status', 'all'));
        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        $waStatus = trim((string) $request->query('whatsappStatus', 'all'));
        if ($waStatus !== '' && $waStatus !== 'all') {
            $query->where('whatsapp_status', $waStatus);
        }

        foreach ([
            ['issueFrom', 'issued_at', '>='],
            ['issueTo', 'issued_at', '<='],
            ['expiryFrom', 'expires_at', '>='],
            ['expiryTo', 'expires_at', '<='],
            ['redeemFrom', 'redeemed_at', '>='],
            ['redeemTo', 'redeemed_at', '<='],
        ] as [$param, $col, $op]) {
            $val = trim((string) $request->query($param, ''));
            if ($val !== '') {
                $dt = $op === '>='
                    ? Carbon::parse($val)->startOfDay()
                    : Carbon::parse($val)->endOfDay();
                $query->where($col, $op, $dt);
            }
        }

        return $query;
    }
}
