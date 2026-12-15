<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Inquiry;
use App\Models\Order;
use App\Models\Product;
use App\Models\Recipe;
use App\Models\Subscriber;
use App\Services\PricingService;
use App\Services\ShiprocketService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    public function __construct(
        private readonly PricingService $pricing,
        private readonly ShiprocketService $shiprocket,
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
