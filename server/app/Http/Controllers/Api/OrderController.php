<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Inquiry;
use App\Models\Order;
use App\Models\Product;
use App\Models\Recipe;
use App\Models\Review;
use App\Models\Shipment;
use App\Models\Subscriber;
use App\Services\FcmService;
use App\Services\LoyaltyRewardService;
use App\Services\PricingService;
use App\Services\ShadowfaxService;
use App\Services\ShiprocketService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class OrderController extends Controller
{
    public function __construct(
        private readonly PricingService $pricing,
        private readonly ShiprocketService $shiprocket,
        private readonly ShadowfaxService $shadowfax,
        private readonly FcmService $fcm,
        private readonly LoyaltyRewardService $loyalty,
    ) {}

    public function history(Request $request): JsonResponse
    {
        $contact = trim((string) $request->query('contact', ''));
        $numbersParam = trim((string) $request->query('numbers', ''));

        $orderNumbers = array_values(array_filter(array_map('trim', explode(',', $numbersParam))));
        $orders = collect();

        if (count($orderNumbers) > 0) {
            $query = Order::query()
                ->whereIn('order_number', array_slice($orderNumbers, 0, 25))
                ->orderByDesc('created_at')
                ->orderByDesc('id');
            if (Schema::hasTable('shipments')) {
                $query->with(Schema::hasTable('shipment_tracking_histories') ? 'shadowfaxShipment.trackingHistories' : 'shadowfaxShipment');
            }
            $orders = $query->get();
        } elseif ($contact !== '') {
            $needle = strtolower($contact);
            $digitsNeedle = preg_replace('/\D+/', '', $contact) ?: '';

            $query = Order::query()
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->limit(200);
            if (Schema::hasTable('shipments')) {
                $query->with(Schema::hasTable('shipment_tracking_histories') ? 'shadowfaxShipment.trackingHistories' : 'shadowfaxShipment');
            }

            $orders = $query
                ->get()
                ->filter(function (Order $order) use ($needle, $digitsNeedle): bool {
                    $addr = $order->shipping_address ?? [];
                    $email = strtolower(trim((string) ($addr['email'] ?? '')));
                    $phone = preg_replace('/\D+/', '', (string) ($addr['phone'] ?? '')) ?: '';

                    if ($email !== '' && $email === $needle) {
                        return true;
                    }
                    if ($digitsNeedle !== '' && strlen($digitsNeedle) >= 8 && str_ends_with($phone, substr($digitsNeedle, -10))) {
                        return true;
                    }

                    return false;
                })
                ->values();
        }

        $sanitized = $orders->map(function (Order $order): array {
            $arr = $order->toArray();
            $addr = $arr['shippingAddress'] ?? [];
            $arr['shippingAddress'] = [
                'fullName' => $addr['fullName'] ?? '',
                'city' => $addr['city'] ?? '',
                'state' => $addr['state'] ?? '',
                'pincode' => $addr['pincode'] ?? '',
            ];

            return $arr;
        })->values();

        return response()
            ->json(['orders' => $sanitized])
            ->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    }

    public function track(string $query): JsonResponse
    {
        $q = trim($query);
        $order = Order::query()
            ->where('order_number', $q)
            ->orWhere('shiprocket_awb_code', $q)
            ->first();

        if (! $order && Schema::hasTable('shipments')) {
            $shipmentMatch = Shipment::query()
                ->where('awb_number', $q)
                ->orWhere('client_order_id', $q)
                ->first();
            if ($shipmentMatch) {
                $order = $shipmentMatch->order;
            }
        }

        if (! $order) {
            return response()->json(['message' => 'Order or AWB not found'], 404);
        }

        $liveTracking = null;
        $awbCode = $order->shiprocket_info['awbCode'] ?? null;
        if (! empty($awbCode)) {
            try {
                $liveTracking = $this->shiprocket->trackAwb((string) $awbCode);
            } catch (\Throwable) {
                $liveTracking = null;
            }
        }

        $shadowfaxTracking = null;
        $sfxShipment = Schema::hasTable('shipments')
            ? $order->shadowfaxShipment()->with('trackingHistories')->first()
            : null;

        if ($sfxShipment && ! empty($sfxShipment->awb_number)) {
            try {
                if ($this->shadowfax->isConfigured()) {
                    $shadowfaxTracking = $this->shadowfax->trackShipment($sfxShipment->awb_number);
                    $sfxShipment->refresh()->load('trackingHistories');
                }
            } catch (\Throwable) {
                $shadowfaxTracking = null;
            }

            if ($shadowfaxTracking === null) {
                $shadowfaxTracking = [
                    'awbNumber' => $sfxShipment->awb_number,
                    'courier' => 'shadowfax',
                    'courierName' => 'Shadowfax',
                    'status' => $sfxShipment->shipment_status,
                    'statusDisplay' => ShadowfaxService::mapStatusLabel((string) $sfxShipment->shipment_status),
                    'promisedDeliveryDate' => $sfxShipment->response_payload['data']['promised_delivery_date'] ?? null,
                    'events' => $sfxShipment->trackingHistories->map->toPublicArray()->values()->all(),
                ];
            }
        }

        return response()
            ->json([
                'order' => $order,
                'liveTracking' => $liveTracking,
                'shadowfaxTracking' => $shadowfaxTracking,
            ])
            ->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
            ->header('Pragma', 'no-cache');
    }

    public function adminStats(): JsonResponse
    {
        $orders = Order::query()
            ->select(['id', 'order_status', 'payment_status', 'payment_method', 'total_amount', 'shiprocket_info'])
            ->get();
        $productCount = Product::query()->count();
        $activeProductCount = Product::query()->where('is_active', true)->count();
        $inquiryCount = Inquiry::query()->count();
        $newInquiryCount = Inquiry::query()->where('status', 'new')->count();
        $subscriberCount = Subscriber::query()->count();
        $recipeCount = Recipe::query()->where('is_active', true)->count();
        $reviewCount = Schema::hasTable('reviews') ? Review::query()->count() : 0;

        $validOrders = $orders->filter(fn (Order $o) => $o->order_status !== 'cancelled');
        $totalRevenue = $validOrders
            ->filter(fn (Order $o) => $o->payment_status === 'paid' || $o->payment_method === 'cod')
            ->sum(fn (Order $o) => (float) $o->total_amount);

        $paidOrders = $validOrders->filter(fn (Order $o) => $o->payment_status === 'paid')->count();
        $codOrders = $validOrders->filter(fn (Order $o) => $o->payment_method === 'cod')->count();
        $pendingShipments = $validOrders->filter(fn (Order $o) => ! ($o->shiprocket_info['synced'] ?? false))->count();

        return response()->json([
            'totalOrders' => $orders->count(),
            'totalRevenue' => $totalRevenue,
            'paidOrders' => $paidOrders,
            'codOrders' => $codOrders,
            'productCount' => $productCount,
            'activeProductCount' => $activeProductCount,
            'inquiryCount' => $inquiryCount,
            'newInquiryCount' => $newInquiryCount,
            'subscriberCount' => $subscriberCount,
            'recipeCount' => $recipeCount,
            'reviewCount' => $reviewCount,
            'pendingShipments' => $pendingShipments,
        ]);
    }

    public function index(): JsonResponse
    {
        $query = Order::query()->orderByDesc('created_at')->orderByDesc('id');
        if (Schema::hasTable('shipments')) {
            $query->with(Schema::hasTable('shipment_tracking_histories') ? 'shadowfaxShipment.trackingHistories' : 'shadowfaxShipment');
        }

        return response()->json($query->get());
    }

    public function updateStatus(Request $request, string $id): JsonResponse
    {
        $order = Order::query()->find($id);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        $allowedOrderStatuses = ['placed', 'packed', 'shipped', 'in_transit', 'delivered', 'cancelled', 'returned'];
        $allowedPaymentStatuses = ['pending', 'paid', 'failed'];
        $previousOrderStatus = $order->order_status;
        $previousPaymentStatus = $order->payment_status;

        if ($request->filled('orderStatus')) {
            $orderStatus = (string) $request->input('orderStatus');
            if (! in_array($orderStatus, $allowedOrderStatuses, true)) {
                return response()->json(['message' => 'Invalid order status'], 400);
            }
            $order->order_status = $orderStatus;
        }

        if ($request->filled('paymentStatus')) {
            $paymentStatus = (string) $request->input('paymentStatus');
            if (! in_array($paymentStatus, $allowedPaymentStatuses, true)) {
                return response()->json(['message' => 'Invalid payment status'], 400);
            }
            $order->payment_status = $paymentStatus;
        }

        $order->save();

        if ($order->order_status === 'delivered' && $order->payment_status === 'paid' && $order->loyalty_counted_at === null) {
            $this->loyalty->processDeliveredOrder($order->id);
            $order->refresh();
        } elseif (in_array($order->order_status, ['cancelled', 'returned'], true)) {
            $this->loyalty->revokeOrderIfCancelledOrReturned($order, "Order marked {$order->order_status}");
            $order->refresh();
        } elseif ($order->payment_status === 'paid' && $order->loyalty_counted_at === null) {
            $this->loyalty->processFirstOrder($order->id);
            $order->refresh();
        }

        if ($order->order_status !== $previousOrderStatus) {
            $messages = [
                'packed' => ["Order #{$order->order_number} Packed", 'Your Pure देसी Bilona Ghee has been packed in eco-safe glass jars.'],
                'shipped' => ["Order #{$order->order_number} Shipped", 'Your Pure देसी parcel has been dispatched via Shiprocket.'],
                'in_transit' => ["Order #{$order->order_number} In Transit", 'Your Pure देसी parcel is on the way to your doorstep.'],
                'delivered' => ["Order #{$order->order_number} Delivered!", 'Your Pure देसी Ghee has arrived. Enjoy pure Vedic nourishment!'],
                'cancelled' => ["Order #{$order->order_number} Cancelled", 'Your order has been cancelled. Contact us if you need assistance.'],
                'placed' => ["Order #{$order->order_number} Updated", 'Your order status has been updated to Placed.'],
            ];
            [$title, $body] = $messages[$order->order_status] ?? ["Order #{$order->order_number} Updated", "Status: {$order->order_status}"];
            $this->fcm->notifyCustomerOrderUpdate($order, 'order.status_updated', $title, $body);
        } elseif ($order->payment_status !== $previousPaymentStatus) {
            $this->fcm->notifyCustomerOrderUpdate(
                $order,
                'order.payment_updated',
                "Payment Update: #{$order->order_number}",
                'Payment status is now ' . strtoupper((string) $order->payment_status) . '.'
            );
        }

        return response()->json($order);
    }

    public function pushShiprocket(string $id): JsonResponse
    {
        $order = Order::query()->find($id);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        try {
            $srInfo = $this->shiprocket->createShipment($order);
            $order->shiprocket_info = $srInfo;
            $order->order_status = 'shipped';
            $order->save();

            $awb = (string) ($srInfo['awbCode'] ?? '');
            $courier = (string) ($srInfo['courierName'] ?? 'Shiprocket');
            $body = $awb !== ''
                ? "Dispatched via {$courier}. AWB: {$awb}."
                : "Your order has been synced to {$courier} for pickup.";

            $this->fcm->notifyCustomerOrderUpdate(
                $order,
                'order.shiprocket',
                "Shiprocket Dispatched #{$order->order_number}",
                $body
            );

            return response()->json($order);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function shiprocketStatus(): JsonResponse
    {
        return response()->json($this->shiprocket->getStatus());
    }

    public function shiprocketServiceability(Request $request): JsonResponse
    {
        $pickup = trim((string) $request->query('pickup', '452001'));
        $delivery = trim((string) $request->query('delivery', ''));
        $weight = (float) $request->query('weight', 0.5);

        if ($delivery === '') {
            return response()->json(['message' => 'Delivery pincode is required'], 400);
        }

        try {
            return response()->json($this->shiprocket->checkServiceability($pickup, $delivery, $weight));
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function assignShiprocketAwb(string $id): JsonResponse
    {
        $order = Order::query()->find($id);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        try {
            $order->shiprocket_info = $this->shiprocket->assignAwb($order);
            $order->save();

            return response()->json($order);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function requestShiprocketPickup(string $id): JsonResponse
    {
        $order = Order::query()->find($id);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        try {
            $order->shiprocket_info = $this->shiprocket->requestPickup($order);
            $order->save();

            return response()->json($order);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function shiprocketLabel(string $id): JsonResponse
    {
        $order = Order::query()->find($id);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        try {
            $url = $this->shiprocket->generateLabel($order);
            if ($order->isDirty('shiprocket_info')) {
                $order->save();
            }

            return response()->json(['url' => $url]);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function shiprocketInvoice(string $id): JsonResponse
    {
        $order = Order::query()->find($id);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        try {
            $url = $this->shiprocket->generateInvoice($order);

            return response()->json(['url' => $url]);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function cancelShiprocket(string $id): JsonResponse
    {
        $order = Order::query()->find($id);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        try {
            $order->shiprocket_info = $this->shiprocket->cancelShipment($order);
            $order->order_status = 'cancelled';
            $order->save();

            return response()->json($order);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function destroy(string $id): JsonResponse
    {
        $order = Order::query()->find($id);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        $order->delete();

        return response()->json(['message' => 'Order deleted']);
    }
}
