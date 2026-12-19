<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LoyaltyCycle;
use App\Models\LoyaltyReward;
use App\Models\Order;
use App\Models\WhatsAppConsent;
use App\Models\WhatsAppMessageLog;
use App\Models\WhatsAppSetting;
use App\Services\PhoneNumberService;
use App\Services\WhatsAppCloudApiService;
use App\Services\WhatsAppLoyaltyService;
use App\Services\WhatsAppTemplateValidator;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminWhatsAppController extends Controller
{
    public function __construct(
        private readonly WhatsAppCloudApiService $cloudApi,
        private readonly WhatsAppLoyaltyService $whatsAppLoyalty,
        private readonly WhatsAppTemplateValidator $templateValidator,
        private readonly PhoneNumberService $phoneService,
    ) {}

    public function settings(): JsonResponse
    {
        $setting = WhatsAppSetting::getOrCreateDefault();

        $pendingJobs = Schema::hasTable('jobs') ? DB::table('jobs')->count() : 0;
        $failedJobs = Schema::hasTable('failed_jobs') ? DB::table('failed_jobs')->count() : 0;

        return response()->json([
            'settings' => $setting->toAdminArray(),
            'queueDiagnostics' => [
                'connection' => (string) ($setting->queue_connection ?: config('queue.default', 'database')),
                'queueName' => (string) ($setting->queue_name ?: 'default'),
                'pendingJobs' => $pendingJobs,
                'failedJobs' => $failedJobs,
                'cronCommand' => '* * * * * cd /path/to/server && php artisan schedule:run >> /dev/null 2>&1',
                'hostingerQueueCron' => '* * * * * cd /path/to/server && php artisan queue:work database --stop-when-empty --max-time=50 --tries=3 >> /dev/null 2>&1',
                'supervisorCommand' => 'php artisan queue:work database --sleep=3 --tries=4 --max-time=3600',
            ],
        ]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $setting = WhatsAppSetting::getOrCreateDefault();

        if ($request->has('enabled')) {
            $setting->enabled = filter_var($request->input('enabled'), FILTER_VALIDATE_BOOLEAN);
        }
        if ($request->filled('sendingMode')) {
            $mode = (string) $request->input('sendingMode');
            if (in_array($mode, ['manual', 'auto_api'], true)) {
                $setting->sending_mode = $mode;
            }
        }
        if ($request->filled('apiProvider')) {
            $setting->api_provider = trim((string) $request->input('apiProvider'));
        }
        if ($request->filled('environment')) {
            $env = (string) $request->input('environment');
            if (in_array($env, ['production', 'testing'], true)) {
                $setting->environment = $env;
            }
        }
        if ($request->filled('apiVersion')) {
            $ver = trim((string) $request->input('apiVersion'));
            $setting->api_version = str_starts_with($ver, 'v') ? $ver : "v{$ver}";
        }
        if ($request->has('businessAccountId')) {
            $setting->business_account_id = trim((string) $request->input('businessAccountId'));
        }
        if ($request->has('phoneNumberId')) {
            $setting->phone_number_id = trim((string) $request->input('phoneNumberId'));
        }
        if ($request->boolean('clearAccessToken')) {
            $setting->setAccessToken(null);
        } elseif ($request->filled('accessToken')) {
            $setting->setAccessToken((string) $request->input('accessToken'));
        }

        if ($request->boolean('clearWebhookVerifyToken')) {
            $setting->setWebhookVerifyToken(null);
        } elseif ($request->filled('webhookVerifyToken')) {
            $setting->setWebhookVerifyToken((string) $request->input('webhookVerifyToken'));
        }

        if ($request->boolean('clearAppSecret')) {
            $setting->setAppSecret(null);
        } elseif ($request->filled('appSecret')) {
            $setting->setAppSecret((string) $request->input('appSecret'));
        }

        if ($request->filled('defaultLanguage')) {
            $setting->default_language = trim((string) $request->input('defaultLanguage'));
        }
        if ($request->filled('defaultCountryCode')) {
            $setting->default_country_code = preg_replace('/\D+/', '', (string) $request->input('defaultCountryCode')) ?: '91';
        }
        if ($request->has('apiTimeoutSeconds')) {
            $setting->api_timeout_seconds = max(5, min(60, (int) $request->input('apiTimeoutSeconds')));
        }
        if ($request->has('maxRetries')) {
            $setting->max_retries = max(0, min(10, (int) $request->input('maxRetries')));
        }
        if (is_array($request->input('retryBackoffSeconds'))) {
            $setting->retry_backoff_seconds = array_values(array_map(
                static fn ($v) => max(5, (int) $v),
                $request->input('retryBackoffSeconds')
            ));
        }
        if ($request->has('rateLimitPerMinute')) {
            $setting->rate_limit_per_minute = max(1, min(1000, (int) $request->input('rateLimitPerMinute')));
        }
        if ($request->filled('queueConnection')) {
            $setting->queue_connection = trim((string) $request->input('queueConnection'));
        }
        if ($request->filled('queueName')) {
            $setting->queue_name = trim((string) $request->input('queueName'));
        }
        if ($request->has('consentRequired')) {
            $setting->consent_required = filter_var($request->input('consentRequired'), FILTER_VALIDATE_BOOLEAN);
        }
        if ($request->has('allowTextFallback')) {
            $setting->allow_text_fallback = filter_var($request->input('allowTextFallback'), FILTER_VALIDATE_BOOLEAN);
        }

        $templates = array_replace_recursive(
            WhatsAppSetting::defaultTemplates(),
            is_array($setting->templates) ? $setting->templates : []
        );

        if (is_array($request->input('templates'))) {
            foreach ($request->input('templates') as $key => $tpl) {
                if (! is_array($tpl)) {
                    continue;
                }
                $merged = array_merge($templates[$key] ?? [], $tpl);
                $validation = $this->templateValidator->validate(
                    (string) ($merged['name'] ?? ''),
                    (string) ($merged['language'] ?? $setting->default_language ?: 'en'),
                    (string) ($merged['category'] ?? 'marketing'),
                );
                if (! $validation['valid']) {
                    return response()->json([
                        'message' => "Invalid template configuration for {$key}: " . implode(' ', $validation['errors']),
                    ], 422);
                }
                $templates[$key] = $merged;
            }
        }

        // Support flat convenience template name fields from Admin UI
        $flatMap = [
            'marketingTemplateName' => 'marketing_campaign',
            'utilityTemplateName' => 'order_utility_update',
            'loyaltyProgressTemplateName' => 'loyalty_progress_generic',
            'rewardUnlockedTemplateName' => 'fifth_order_reward_unlocked',
        ];
        foreach ($flatMap as $field => $tplKey) {
            if ($request->filled($field)) {
                $name = trim((string) $request->input($field));
                $validation = $this->templateValidator->validate(
                    $name,
                    (string) ($templates[$tplKey]['language'] ?? $setting->default_language ?: 'en'),
                    (string) ($templates[$tplKey]['category'] ?? 'marketing'),
                );
                if (! $validation['valid']) {
                    return response()->json([
                        'message' => "Invalid {$field}: " . implode(' ', $validation['errors']),
                    ], 422);
                }
                $templates[$tplKey]['name'] = $name;
            }
        }

        $setting->templates = $templates;

        if (is_array($request->input('enabledEvents'))) {
            $setting->enabled_events = array_merge(
                WhatsAppSetting::defaultEnabledEvents(),
                array_map(static fn ($v) => filter_var($v, FILTER_VALIDATE_BOOLEAN), $request->input('enabledEvents'))
            );
        }

        if (is_array($request->input('reminderSchedule'))) {
            $rs = $request->input('reminderSchedule');
            $setting->reminder_schedule = [
                'inactivity_days' => max(1, (int) ($rs['inactivity_days'] ?? 21)),
                'expiry_primary_days' => max(1, (int) ($rs['expiry_primary_days'] ?? 30)),
                'expiry_final_days' => max(1, (int) ($rs['expiry_final_days'] ?? 7)),
                'cooldown_hours' => max(1, (int) ($rs['cooldown_hours'] ?? 72)),
            ];
        }

        if (is_array($request->input('costRates'))) {
            $cr = $request->input('costRates');
            $setting->cost_rates = [
                'currency' => strtoupper(trim((string) ($cr['currency'] ?? 'INR')) ?: 'INR'),
                'marketing' => max(0.0, (float) ($cr['marketing'] ?? 0.88)),
                'utility' => max(0.0, (float) ($cr['utility'] ?? 0.14)),
                'authentication' => max(0.0, (float) ($cr['authentication'] ?? 0.14)),
                'service' => max(0.0, (float) ($cr['service'] ?? 0.0)),
            ];
        }

        $setting->save();

        return response()->json([
            'message' => 'WhatsApp integration settings saved.',
            'settings' => $setting->fresh()->toAdminArray(),
        ]);
    }

    public function testConnection(): JsonResponse
    {
        $result = $this->cloudApi->testConnection();

        return response()->json($result, $result['ok'] ? 200 : 422);
    }

    public function sendTestMessage(Request $request): JsonResponse
    {
        $rawPhone = trim((string) $request->input('phoneNumber', $request->input('phone', '')));
        $mode = (string) $request->input('mode', 'template');
        $templateKey = (string) $request->input('templateKey', 'first_order_delivered');
        $customText = $request->filled('text') ? (string) $request->input('text') : null;
        $params = is_array($request->input('params')) ? array_map('strval', $request->input('params')) : [];

        $setting = WhatsAppSetting::getOrCreateDefault();
        if (! $this->phoneService->isValid($rawPhone, $setting->default_country_code ?: '91')) {
            return response()->json(['message' => 'Valid recipient mobile number is required.'], 422);
        }

        if (! $setting->hasCredentials()) {
            return response()->json([
                'ok' => false,
                'message' => 'WhatsApp Phone Number ID and Access Token must be configured before sending a test message.',
            ], 422);
        }

        $result = $this->whatsAppLoyalty->sendTestMessage(
            rawPhone: $rawPhone,
            mode: $mode,
            templateKey: $templateKey,
            customText: $customText,
            params: $params,
        );

        if (! $result['ok']) {
            return response()->json([
                'ok' => false,
                'message' => $result['error'] ?: 'Meta API failed to send test message.',
                'log' => $result['log'],
            ], 422);
        }

        return response()->json([
            'ok' => true,
            'message' => 'Test message accepted by Meta WhatsApp Cloud API.',
            'log' => $result['log'],
        ]);
    }

    public function dashboard(): JsonResponse
    {
        $setting = WhatsAppSetting::getOrCreateDefault();
        $baseQuery = WhatsAppMessageLog::query()->where('is_test', false);

        $totalMessages = (clone $baseQuery)->count();
        $pendingMessages = (clone $baseQuery)->where('status', WhatsAppMessageLog::STATUS_PENDING)->count();
        $queuedMessages = (clone $baseQuery)->whereIn('status', [WhatsAppMessageLog::STATUS_PENDING, WhatsAppMessageLog::STATUS_QUEUED])->count();
        $sentMessages = (clone $baseQuery)->where('status', WhatsAppMessageLog::STATUS_SENT)->count();
        $deliveredMessages = (clone $baseQuery)->where('status', WhatsAppMessageLog::STATUS_DELIVERED)->count();
        $readMessages = (clone $baseQuery)->where('status', WhatsAppMessageLog::STATUS_READ)->count();
        $failedMessages = (clone $baseQuery)->where('status', WhatsAppMessageLog::STATUS_FAILED)->count();
        $cancelledMessages = (clone $baseQuery)->where('status', WhatsAppMessageLog::STATUS_CANCELLED)->count();

        $loyaltyProgressNotifications = (clone $baseQuery)
            ->whereIn('message_type', [
                'first_order_delivered',
                'second_order_delivered',
                'third_order_delivered',
                'fourth_order_delivered',
            ])
            ->whereIn('status', [WhatsAppMessageLog::STATUS_SENT, WhatsAppMessageLog::STATUS_DELIVERED, WhatsAppMessageLog::STATUS_READ])
            ->count();

        $rewardUnlockedNotifications = (clone $baseQuery)
            ->where('message_type', 'reward_unlocked')
            ->whereIn('status', [WhatsAppMessageLog::STATUS_SENT, WhatsAppMessageLog::STATUS_DELIVERED, WhatsAppMessageLog::STATUS_READ])
            ->count();

        $optedInCustomers = WhatsAppConsent::query()
            ->where('consent_given', true)
            ->where('marketing_consent', true)
            ->whereNull('withdrawn_at')
            ->count();

        $optedOutCustomers = WhatsAppConsent::query()
            ->where(function ($q): void {
                $q->whereNotNull('withdrawn_at')
                    ->orWhere('marketing_consent', false);
            })
            ->count();

        $billableStatuses = [
            WhatsAppMessageLog::STATUS_SENT,
            WhatsAppMessageLog::STATUS_DELIVERED,
            WhatsAppMessageLog::STATUS_READ,
        ];

        $monthStart = now()->startOfMonth();
        $monthlyCost = (float) (clone $baseQuery)
            ->whereIn('status', $billableStatuses)
            ->where('created_at', '>=', $monthStart)
            ->sum('estimated_cost');

        $totalEstimatedCost = (float) (clone $baseQuery)
            ->whereIn('status', $billableStatuses)
            ->sum('estimated_cost');

        $costByCategory = [];
        foreach (['marketing', 'utility', 'authentication', 'service'] as $cat) {
            $catQuery = (clone $baseQuery)
                ->whereIn('status', $billableStatuses)
                ->where('template_category', $cat);
            $costByCategory[$cat] = [
                'count' => (clone $catQuery)->count(),
                'monthlyCount' => (clone $catQuery)->where('created_at', '>=', $monthStart)->count(),
                'estimatedCost' => round((float) (clone $catQuery)->sum('estimated_cost'), 2),
                'monthlyEstimatedCost' => round((float) (clone $catQuery)->where('created_at', '>=', $monthStart)->sum('estimated_cost'), 2),
                'configuredRate' => $setting->estimateCostForCategory($cat),
            ];
        }

        $totalCycles = LoyaltyCycle::query()->count();
        $redeemedRewards = LoyaltyReward::query()->where('status', 'redeemed')->count();

        $costPerCycle = $totalCycles > 0 ? round($totalEstimatedCost / $totalCycles, 2) : 0.0;
        $costPerRedemption = $redeemedRewards > 0 ? round($totalEstimatedCost / $redeemedRewards, 2) : 0.0;

        return response()->json([
            'stats' => [
                'totalMessages' => $totalMessages,
                'pendingManualMessages' => $pendingMessages,
                'queuedMessages' => $queuedMessages,
                'sentMessages' => $sentMessages,
                'deliveredMessages' => $deliveredMessages,
                'readMessages' => $readMessages,
                'failedMessages' => $failedMessages,
                'cancelledMessages' => $cancelledMessages,
                'loyaltyProgressNotifications' => $loyaltyProgressNotifications,
                'rewardUnlockedNotifications' => $rewardUnlockedNotifications,
                'optedInCustomers' => $optedInCustomers,
                'optedOutCustomers' => $optedOutCustomers,
            ],
            'costTracking' => [
                'isEstimate' => true,
                'currency' => (string) ($setting->cost_rates['currency'] ?? 'INR'),
                'monthlyEstimatedCost' => round($monthlyCost, 2),
                'totalEstimatedCost' => round($totalEstimatedCost, 2),
                'costPerLoyaltyCycle' => $costPerCycle,
                'costPerRewardRedemption' => $costPerRedemption,
                'failedMessagesCount' => $failedMessages,
                'byCategory' => $costByCategory,
                'disclaimer' => 'Estimated messaging costs are calculated from your configurable category rate card and sent/delivered message counts. Actual Meta WhatsApp Business invoice charges depend on country, conversation window, rate card updates, and Meta billing rules.',
            ],
        ]);
    }

    public function logs(Request $request): JsonResponse
    {
        $query = $this->filteredLogsQuery($request);
        $perPage = max(5, min(100, (int) $request->query('perPage', 20)));
        $paginator = $query->paginate($perPage);

        return response()->json([
            'data' => $paginator->items(),
            'meta' => [
                'currentPage' => $paginator->currentPage(),
                'lastPage' => $paginator->lastPage(),
                'perPage' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    public function exportCsv(Request $request): StreamedResponse
    {
        $rows = $this->filteredLogsQuery($request)->limit(5000)->get();

        return response()->streamDownload(function () use ($rows): void {
            $out = fopen('php://output', 'w');
            if ($out === false) {
                return;
            }
            fputcsv($out, [
                'ID',
                'Customer',
                'Mobile',
                'Order Number',
                'Message Type',
                'Category',
                'Template',
                'Language',
                'Status',
                'Meta Message ID',
                'Estimated Cost',
                'Retry Count',
                'Error Code',
                'Failure Reason',
                'Created At',
                'Sent At',
                'Delivered At',
                'Read At',
            ]);

            foreach ($rows as $row) {
                fputcsv($out, [
                    $row->id,
                    $row->customer?->name ?? '',
                    $row->phone_number,
                    $row->order?->order_number ?? '',
                    $row->message_type,
                    $row->template_category,
                    $row->template_name ?? '',
                    $row->template_language,
                    $row->status,
                    $row->meta_message_id ?? '',
                    $row->estimated_cost . ' ' . ($row->cost_currency ?: 'INR'),
                    $row->retry_count,
                    $row->error_code ?? '',
                    $row->error_message ?? '',
                    $row->created_at?->toISOString() ?? '',
                    $row->sent_at?->toISOString() ?? '',
                    $row->delivered_at?->toISOString() ?? '',
                    $row->read_at?->toISOString() ?? '',
                ]);
            }
            fclose($out);
        }, 'puredesi-whatsapp-logs-' . now()->format('Ymd-His') . '.csv', [
            'Content-Type' => 'text/csv; charset=utf-8',
        ]);
    }

    public function retryLog(string $id): JsonResponse
    {
        $log = WhatsAppMessageLog::query()->find($id);
        if (! $log) {
            return response()->json(['message' => 'Message log not found'], 404);
        }

        $result = $this->whatsAppLoyalty->retryFailedLog($log);

        return response()->json($result, $result['ok'] ? 200 : 422);
    }

    public function cancelLog(string $id): JsonResponse
    {
        $log = WhatsAppMessageLog::query()->find($id);
        if (! $log) {
            return response()->json(['message' => 'Message log not found'], 404);
        }

        $updated = $this->whatsAppLoyalty->cancelLog($log);

        return response()->json([
            'message' => 'Pending message cancelled.',
            'log' => $updated,
        ]);
    }

    public function markSent(string $id): JsonResponse
    {
        $log = WhatsAppMessageLog::query()->find($id);
        if (! $log) {
            return response()->json(['message' => 'Message log not found'], 404);
        }

        $updated = $this->whatsAppLoyalty->markManualLogSent($log);

        return response()->json([
            'message' => 'WhatsApp message marked as manually sent.',
            'log' => $updated,
        ]);
    }

    public function manualDraft(Request $request): JsonResponse
    {
        $order = $request->filled('orderId')
            ? Order::query()->with(['user', 'loyaltyCycle.reward'])->find($request->input('orderId'))
            : null;
        $cycle = $request->filled('cycleId')
            ? LoyaltyCycle::query()->with(['user', 'reward'])->find($request->input('cycleId'))
            : null;

        if (! $order && ! $cycle) {
            return response()->json(['message' => 'An orderId or cycleId is required to prepare a manual WhatsApp draft.'], 422);
        }

        $customMessage = $request->filled('customMessage') ? (string) $request->input('customMessage') : null;
        $result = $this->whatsAppLoyalty->createManualDraft($order, $cycle, $customMessage);

        return response()->json($result, 201);
    }

    private function filteredLogsQuery(Request $request)
    {
        $query = WhatsAppMessageLog::query()
            ->with(['customer:id,name,email', 'order:id,order_number'])
            ->orderByDesc('id');

        if ($request->filled('status') && $request->query('status') !== 'all') {
            $query->where('status', (string) $request->query('status'));
        }

        if ($request->filled('messageType') && $request->query('messageType') !== 'all') {
            $query->where('message_type', (string) $request->query('messageType'));
        }

        if ($request->filled('customerId')) {
            $query->where('customer_id', (int) $request->query('customerId'));
        }

        if ($request->filled('dateFrom')) {
            $from = Carbon::parse((string) $request->query('dateFrom'))->startOfDay();
            $query->where('created_at', '>=', $from);
        }

        if ($request->filled('dateTo')) {
            $to = Carbon::parse((string) $request->query('dateTo'))->endOfDay();
            $query->where('created_at', '<=', $to);
        }

        if ($request->filled('search')) {
            $q = trim((string) $request->query('search'));
            $like = '%' . $q . '%';
            $query->where(function ($sub) use ($like): void {
                $sub->where('phone_number', 'like', $like)
                    ->orWhere('template_name', 'like', $like)
                    ->orWhere('meta_message_id', 'like', $like)
                    ->orWhere('message_type', 'like', $like)
                    ->orWhereHas('customer', function ($cq) use ($like): void {
                        $cq->where('name', 'like', $like)
                            ->orWhere('email', 'like', $like);
                    })
                    ->orWhereHas('order', function ($oq) use ($like): void {
                        $oq->where('order_number', 'like', $like);
                    });
            });
        }

        return $query;
    }
}
