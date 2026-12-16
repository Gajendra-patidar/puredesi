<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Shipment;
use App\Services\FcmService;
use App\Services\ShadowfaxService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class ShadowfaxController extends Controller
{
    public function __construct(
        private readonly ShadowfaxService $shadowfax,
        private readonly FcmService $fcm,
    ) {}

    /**
     * Public customer-facing pincode serviceability check.
     */
    public function publicServiceability(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'pincode' => ['required', 'regex:/^[1-9][0-9]{5}$/'],
        ], [
            'pincode.required' => 'Please enter a 6-digit Indian pincode.',
            'pincode.regex' => 'Please enter a valid 6-digit Indian pincode.',
        ]);

        try {
            $result = $this->shadowfax->checkServiceability((string) $validated['pincode']);

            return response()->json([
                'serviceable' => (bool) ($result['serviceable'] ?? false),
                'pincode' => $result['deliveryPincode'],
                'services' => $result['services'] ?? [],
                'message' => $result['message'],
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'serviceable' => false,
                'message' => 'Unable to verify delivery serviceability right now. Please try again shortly.',
            ], 503);
        }
    }

    public function status(): JsonResponse
    {
        return response()->json($this->shadowfax->getStatus());
    }

    public function dashboard(): JsonResponse
    {
        if (! Schema::hasTable('shipments')) {
            return response()->json([
                'totalShipments' => 0,
                'pendingPickup' => 0,
                'pickedUp' => 0,
                'inTransit' => 0,
                'outForDelivery' => 0,
                'delivered' => 0,
                'failedDelivery' => 0,
                'rto' => 0,
                'cancelled' => 0,
            ]);
        }

        $shipments = Shipment::query()
            ->where('courier', 'shadowfax')
            ->select(['id', 'shipment_status'])
            ->get();

        $countIn = fn (array $statuses): int => $shipments
            ->filter(fn (Shipment $s) => in_array(strtolower((string) $s->shipment_status), $statuses, true))
            ->count();

        return response()->json([
            'totalShipments' => $shipments->count(),
            'pendingPickup' => $countIn(['new', 'pending', 'assigned_for_pickup', 'assigned_for_seller_pickup']),
            'pickedUp' => $countIn(['picked']),
            'inTransit' => $countIn(['recd_at_fwd_hub', 'assigned_for_delivery']),
            'outForDelivery' => $countIn(['ofd', 'reopen_ndr']),
            'delivered' => $countIn(['delivered']),
            'failedDelivery' => $countIn(['cid', 'nc', 'na', 'on_hold']),
            'rto' => $countIn(['rto', 'rts', 'rto_d', 'rts_d']),
            'cancelled' => $countIn(['cancelled', 'cancelled_by_customer']),
        ]);
    }

    public function adminServiceability(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'deliveryPincode' => ['required', 'regex:/^[1-9][0-9]{5}$/'],
            'pickupPincode' => ['nullable', 'regex:/^[1-9][0-9]{5}$/'],
        ]);

        try {
            $res = $this->shadowfax->checkServiceability(
                (string) $validated['deliveryPincode'],
                $validated['pickupPincode'] ?? null
            );

            return response()->json($res);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function calculateRate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'originPincode' => ['nullable', 'regex:/^[1-9][0-9]{5}$/'],
            'destinationPincode' => ['required', 'regex:/^[1-9][0-9]{5}$/'],
            'weight' => ['nullable', 'numeric', 'min:0.1', 'max:500'],
            'service' => ['nullable', 'in:forward,reverse,reverse_qc'],
        ]);

        $origin = (string) ($validated['originPincode'] ?? config('services.shadowfax.pickup.pincode', '452001'));

        try {
            $quote = $this->shadowfax->calculateShippingCharges(
                $origin,
                (string) $validated['destinationPincode'],
                (float) ($validated['weight'] ?? 1.0),
                (string) ($validated['service'] ?? 'forward')
            );

            return response()->json($quote);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function createShipment(Request $request, string $id): JsonResponse
    {
        $order = Order::query()->find($id);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        $validated = $request->validate([
            'weight' => ['nullable', 'numeric', 'min:0.1', 'max:500'],
            'pickupPincode' => ['nullable', 'regex:/^[1-9][0-9]{5}$/'],
            'ewayBill' => ['nullable', 'string', 'max:32'],
            'gstinNumber' => ['nullable', 'string', 'max:32'],
        ]);

        try {
            $shipment = $this->shadowfax->createShipment($order, [
                'weight' => $validated['weight'] ?? null,
                'pickup_pincode' => $validated['pickupPincode'] ?? null,
                'eway_bill' => $validated['ewayBill'] ?? null,
                'gstin_number' => $validated['gstinNumber'] ?? null,
            ]);

            $order->refresh();

            $this->fcm->notifyCustomerOrderUpdate(
                $order,
                'order.shadowfax',
                "Shadowfax Dispatched #{$order->order_number}",
                "Dispatched via Shadowfax. AWB: {$shipment->awb_number}."
            );

            return response()->json([
                'order' => $order,
                'shipment' => $shipment->toPublicSummary(),
            ], 201);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function trackOrderShipment(string $id): JsonResponse
    {
        $order = Order::query()->find($id);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        $shipment = $order->shadowfaxShipment()->first();
        if (! $shipment || empty($shipment->awb_number)) {
            return response()->json(['message' => 'No Shadowfax shipment found for this order'], 404);
        }

        try {
            $tracking = $this->shadowfax->trackShipment($shipment->awb_number);
            $shipment->refresh()->load('trackingHistories');

            return response()->json([
                'shipment' => $shipment->toPublicSummary(),
                'tracking' => $tracking,
                'histories' => $shipment->trackingHistories->map->toPublicArray()->values(),
            ]);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function cancelShipment(Request $request, string $id): JsonResponse
    {
        $order = Order::query()->find($id);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $shipment = $order->shadowfaxShipment()->first();
        if (! $shipment) {
            return response()->json(['message' => 'No Shadowfax shipment found for this order'], 404);
        }

        try {
            $updated = $this->shadowfax->cancelShipment(
                $shipment,
                (string) ($validated['reason'] ?? 'Cancelled by admin')
            );

            $order->refresh();

            return response()->json([
                'order' => $order,
                'shipment' => $updated->toPublicSummary(),
            ]);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function label(Request $request, string $id): JsonResponse
    {
        $order = Order::query()->find($id);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        $shipment = $order->shadowfaxShipment()->first();
        if (! $shipment) {
            return response()->json(['message' => 'No Shadowfax shipment found for this order'], 404);
        }

        $fileType = (string) $request->query('fileType', 'pdf');

        try {
            return response()->json($this->shadowfax->getShippingLabel($shipment, $fileType));
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function pod(string $id): JsonResponse
    {
        $order = Order::query()->find($id);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        $shipment = $order->shadowfaxShipment()->first();
        if (! $shipment) {
            return response()->json(['message' => 'No Shadowfax shipment found for this order'], 404);
        }

        try {
            return response()->json($this->shadowfax->getProofOfDelivery($shipment));
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function history(string $id): JsonResponse
    {
        $order = Order::query()->find($id);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        $shipments = $order->shipments()->with('trackingHistories')->get();

        return response()->json([
            'orderNumber' => $order->order_number,
            'shipments' => $shipments->map(fn (Shipment $s): array => array_merge(
                $s->toPublicSummary(),
                ['histories' => $s->trackingHistories->map->toPublicArray()->values()]
            ))->values(),
        ]);
    }
}
