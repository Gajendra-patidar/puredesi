<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\PricingService;
use App\Services\RazorpayService;
use App\Services\ShiprocketService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PaymentController extends Controller
{
    public function __construct(
        private readonly RazorpayService $razorpay,
        private readonly PricingService $pricing,
        private readonly ShiprocketService $shiprocket,
    ) {}

    public function config(): JsonResponse
    {
        return response()->json($this->razorpay->getPublicConfig());
    }

    public function createRazorpayOrder(Request $request): JsonResponse
    {
        $items = $request->input('items');
        $shippingAddress = $request->input('shippingAddress');

        if (! is_array($items) || count($items) === 0 || empty($shippingAddress['fullName'])) {
            return response()->json(['message' => 'Items and shipping address are required'], 400);
        }

        try {
            $totals = $this->pricing->computeOrderTotals($items);
            $orderNumber = Order::generateOrderNumber();
            $rzpOrder = $this->razorpay->createOrder($totals['totalAmount'], $orderNumber);

            $order = Order::create([
                'order_number' => $orderNumber,
                'items' => $items,
                'shipping_address' => $shippingAddress,
                'subtotal' => $totals['subtotal'],
                'shipping_fee' => $totals['shippingFee'],
                'total_amount' => $totals['totalAmount'],
                'payment_method' => 'razorpay',
                'payment_status' => 'pending',
                'payment_info' => [
                    'razorpayOrderId' => $rzpOrder['id'] ?? null,
                    'mode' => $rzpOrder['mode'] ?? 'sandbox',
                ],
                'order_status' => 'placed',
            ]);

            return response()->json([
                'order' => $order,
                'razorpayOrder' => $rzpOrder,
                'config' => $this->razorpay->getPublicConfig(),
            ], 201);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 500);
        }
    }

    public function verifyRazorpay(Request $request): JsonResponse
    {
        $orderId = $request->input('orderId');
        $rzpOrderId = $request->input('razorpay_order_id');
        $rzpPaymentId = $request->input('razorpay_payment_id');
        $rzpSignature = $request->input('razorpay_signature');

        $valid = $this->razorpay->verifySignature(
            is_string($rzpOrderId) ? $rzpOrderId : null,
            is_string($rzpPaymentId) ? $rzpPaymentId : null,
            is_string($rzpSignature) ? $rzpSignature : null
        );

        if (! $valid) {
            if ($orderId) {
                Order::query()->whereKey($orderId)->update(['payment_status' => 'failed']);
            }

            return response()->json(['message' => 'Razorpay signature verification failed'], 400);
        }

        $order = Order::query()->find($orderId);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        $order->payment_status = 'paid';
        $order->order_status = 'packed';
        $order->payment_info = array_merge($order->payment_info ?? [], [
            'razorpayOrderId' => $rzpOrderId,
            'razorpayPaymentId' => $rzpPaymentId,
            'razorpaySignature' => $rzpSignature ?: 'sandbox_verified',
        ]);

        $this->shiprocket->syncOrderSafely($order, 'Shiprocket sync pending');
        $order->save();

        return response()->json([
            'verified' => true,
            'order' => $order,
        ]);
    }
}
