<?php

namespace App\Jobs;

use App\Events\OrderDelivered;
use App\Models\Order;
use App\Models\ShadowfaxWebhookEvent;
use App\Models\Shipment;
use App\Models\ShipmentTrackingHistory;
use App\Services\FcmService;
use App\Services\RewardRedemptionService;
use App\Services\ShadowfaxService;
use Carbon\Carbon;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class ProcessShadowfaxWebhook implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public function __construct(public readonly int $webhookEventId) {}

    public function handle(FcmService $fcm): void
    {
        /** @var ShadowfaxWebhookEvent|null $eventRecord */
        $eventRecord = ShadowfaxWebhookEvent::query()->find($this->webhookEventId);
        if (! $eventRecord || $eventRecord->processing_status === 'processed') {
            return;
        }

        $payload = $eventRecord->payload ?? [];
        $awb = trim((string) ($payload['awb_number'] ?? ''));
        $clientOrderId = trim((string) ($payload['order_id'] ?? ''));
        $statusId = strtolower(trim((string) ($payload['event'] ?? '')));
        $statusLabel = trim((string) ($payload['status'] ?? ShadowfaxService::mapStatusLabel($statusId)));
        $eventTimestamp = ! empty($payload['event_timestamp'])
            ? Carbon::parse((string) $payload['event_timestamp'])
            : now();

        try {
            $notifiableOrder = null;
            $notificationBody = null;
            $notificationTitle = null;

            DB::transaction(function () use (
                $eventRecord,
                $payload,
                $awb,
                $clientOrderId,
                $statusId,
                $statusLabel,
                $eventTimestamp,
                &$notifiableOrder,
                &$notificationTitle,
                &$notificationBody
            ): void {
                /** @var Shipment|null $shipment */
                $shipment = Shipment::query()
                    ->where('courier', 'shadowfax')
                    ->when($awb !== '', fn ($q) => $q->where('awb_number', $awb))
                    ->when($awb === '' && $clientOrderId !== '', fn ($q) => $q->where('client_order_id', $clientOrderId))
                    ->lockForUpdate()
                    ->first();

                if (! $shipment && $clientOrderId !== '') {
                    $shipment = Shipment::query()
                        ->where('courier', 'shadowfax')
                        ->where('client_order_id', $clientOrderId)
                        ->lockForUpdate()
                        ->first();
                }

                if (! $shipment) {
                    $eventRecord->processing_status = 'ignored';
                    $eventRecord->error_message = 'Matching Shadowfax shipment not found.';
                    $eventRecord->processed_at = now();
                    $eventRecord->save();
                    return;
                }

                $historyExists = ShipmentTrackingHistory::query()
                    ->where('shipment_id', $shipment->id)
                    ->where('event_code', $statusId ?: 'update')
                    ->where('event_timestamp', $eventTimestamp)
                    ->exists();

                if (! $historyExists) {
                    ShipmentTrackingHistory::create([
                        'shipment_id' => $shipment->id,
                        'event_code' => $statusId ?: 'update',
                        'status_label' => $statusLabel,
                        'location' => (string) ($payload['current_location'] ?? ''),
                        'remarks' => (string) ($payload['comments'] ?? ''),
                        'event_timestamp' => $eventTimestamp,
                        'raw_payload' => $payload,
                        'source' => 'webhook',
                    ]);
                }

                // Guard against out-of-order callbacks downgrading terminal/later statuses
                $incomingRank = ShadowfaxService::statusRank($statusId);
                $currentRank = ShadowfaxService::statusRank((string) $shipment->shipment_status);

                if ($incomingRank >= $currentRank || $currentRank === 0) {
                    $shipment->shipment_status = $statusId ?: $shipment->shipment_status;
                    if ($statusId === 'delivered' && $shipment->delivered_at === null) {
                        $shipment->delivered_at = $eventTimestamp;
                    }
                    if (in_array($statusId, ['cancelled', 'cancelled_by_customer'], true) && $shipment->cancelled_at === null) {
                        $shipment->cancelled_at = $eventTimestamp;
                    }
                }

                if (! empty($payload['recipient_info']) && is_array($payload['recipient_info'])) {
                    $shipment->pod_payload = $payload['recipient_info'];
                }

                $shipment->save();

                /** @var Order|null $order */
                $order = Order::query()->whereKey($shipment->order_id)->lockForUpdate()->first();
                if ($order) {
                    $mappedOrderStatus = ShadowfaxService::mapOrderStatus($statusId);
                    $previousOrderStatus = $order->order_status;

                    if (
                        $mappedOrderStatus !== null
                        && $mappedOrderStatus !== $previousOrderStatus
                        && $this->canTransitionOrderStatus($previousOrderStatus, $mappedOrderStatus)
                    ) {
                        $order->order_status = $mappedOrderStatus;
                        if ($mappedOrderStatus === 'delivered' && strtolower((string) $order->payment_method) === 'cod') {
                            $order->payment_status = 'paid';
                        }
                        $order->save();

                        $notifiableOrder = $order;
                        $notificationTitle = "Order #{$order->order_number} {$statusLabel}";
                        $notificationBody = "Shadowfax update ({$shipment->awb_number}): {$statusLabel}.";
                    }
                }

                $eventRecord->processing_status = 'processed';
                $eventRecord->processed_at = now();
                $eventRecord->save();
            });

            if ($notifiableOrder && $notificationTitle && $notificationBody) {
                if ($notifiableOrder->order_status === 'delivered') {
                    event(new OrderDelivered($notifiableOrder));
                } elseif ($notifiableOrder->order_status === 'cancelled') {
                    app(RewardRedemptionService::class)->releaseForOrder($notifiableOrder, 'shadowfax_cancelled', 'webhook');
                }

                $fcm->notifyCustomerOrderUpdate(
                    $notifiableOrder,
                    'order.shadowfax_webhook',
                    $notificationTitle,
                    $notificationBody
                );
            }
        } catch (\Throwable $e) {
            Log::error('Shadowfax webhook processing failed', [
                'webhook_event_id' => $this->webhookEventId,
                'error' => $e->getMessage(),
            ]);

            $eventRecord->processing_status = 'failed';
            $eventRecord->error_message = $e->getMessage();
            $eventRecord->save();

            throw $e;
        }
    }

    private function canTransitionOrderStatus(string $current, string $next): bool
    {
        if (in_array($current, ['delivered', 'cancelled'], true)) {
            return false;
        }

        $orderRanks = [
            'placed' => 1,
            'packed' => 2,
            'shipped' => 3,
            'in_transit' => 4,
            'delivered' => 5,
            'cancelled' => 5,
        ];

        return ($orderRanks[$next] ?? 0) >= ($orderRanks[$current] ?? 0);
    }
}
