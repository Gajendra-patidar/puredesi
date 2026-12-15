<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Inquiry;
use App\Models\Order;
use App\Models\Product;
use App\Models\Recipe;
use App\Models\Subscriber;
use App\Services\FcmService;
use App\Services\PricingService;
use App\Services\ShiprocketService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    public function __construct(
        private readonly PricingService $pricing,
        private readonly ShiprocketService $shiprocket,
        private readonly FcmService $fcm,
    ) {}

    public function placeCod(Request $request): JsonResponse
    {
        $items = $request->input('items');
        $shippingAddress = $request->input('shippingAddress');

        if (! is_array($items) || count($items) === 0 || empty($shippingAddress['fullName'])) {
            return response()->json(['message' => 'Items and shipping address are required'], 400);
        }

        $totals = $this->pricing->computeOrderTotals($items);

        $order = Order::create([
            'order_number' => Order::generateOrderNumber(),
            'items' => $items,
            'shipping_address' => $shippingAddress,
            'subtotal' => $totals['subtotal'],
            'shipping_fee' => $totals['shippingFee'],
            'total_amount' => $totals['totalAmount'],
            'payment_method' => 'cod',
            'payment_status' => 'pending',
            'order_status' => 'placed',
        ]);

        $this->shiprocket->syncOrderSafely($order, 'Pending Shiprocket sync');
        $order->save();

        $this->fcm->registerCustomerOrderToken($order, $request->input('fcmToken'));
        $this->fcm->notifyAdminsNewOrder($order, 'placed');
        $this->fcm->notifyCustomerOrderUpdate(
            $order,
            'order.placed',
            "Order #{$order->order_number} Confirmed!",
            'Thank you for choosing Pure देसी. Your A2 Bilona Ghee order is being prepared for dispatch.'
        );

        return response()->json(['order' => $order], 201);
    }

    public function track(string $query): JsonResponse
    {
        $q = trim($query);
        $order = Order::query()
            ->where('order_number', $q)
            ->orWhere('shiprocket_awb_code', $q)
            ->first();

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

        return response()->json([
            'order' => $order,
            'liveTracking' => $liveTracking,
        ]);
    }

    public function adminStats(): JsonResponse
    {
        $orders = Order::query()->orderByDesc('created_at')->orderByDesc('id')->get();
        $productCount = Product::query()->count();
        $activeProductCount = Product::query()->where('is_active', true)->count();
        $inquiryCount = Inquiry::query()->count();
        $newInquiryCount = Inquiry::query()->where('status', 'new')->count();
        $subscriberCount = Subscriber::query()->count();
        $recipeCount = Recipe::query()->where('is_active', true)->count();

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
            'pendingShipments' => $pendingShipments,
        ]);
    }

    public function index(): JsonResponse
    {
        $orders = Order::query()->orderByDesc('created_at')->orderByDesc('id')->get();

        return response()->json($orders);
    }

    public function updateStatus(Request $request, string $id): JsonResponse
    {
        $order = Order::query()->find($id);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        $allowedOrderStatuses = ['placed', 'packed', 'shipped', 'in_transit', 'delivered', 'cancelled'];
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
            return response()->json(['message' => $e->getMessage()], 500);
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
