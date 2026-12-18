<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\AdminAlertMail;
use App\Models\Order;
use App\Services\FcmService;
use App\Services\PricingService;
use App\Services\RazorpayService;
use App\Services\RewardRedemptionService;
use App\Services\RewardValidationService;
use App\Services\ShiprocketService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use RuntimeException;

class PaymentController extends Controller
{
    public function __construct(
        private readonly RazorpayService $razorpay,
        private readonly PricingService $pricing,
        private readonly ShiprocketService $shiprocket,
        private readonly FcmService $fcm,
        private readonly RewardValidationService $rewardValidator,
        private readonly RewardRedemptionService $rewardRedemption,
    ) {}

    public function config(): JsonResponse
    {
        return response()->json($this->razorpay->getPublicConfig());
    }

    public function createRazorpayOrder(Request $request): JsonResponse
    {
        $items = $request->input('items');
        $shippingAddress = $request->input('shippingAddress');
        $couponCode = strtoupper(trim((string) $request->input('couponCode', '')));

        if (! is_array($items) || count($items) === 0 || empty($shippingAddress['fullName'])) {
            return response()->json(['message' => 'Items and shipping address are required'], 400);
        }

        $addressArr = is_array($shippingAddress) ? $shippingAddress : [];

        try {
            $discountAmount = 0.0;
            if ($couponCode !== '') {
                $validation = $this->rewardValidator->validateForCheckout(
                    rawCode: $couponCode,
                    items: $items,
                    shippingAddress: $addressArr,
                    requireIdentityMatch: true
                );

                if (! ($validation['valid'] ?? false)) {
                    return response()->json([
                        'message' => $validation['message'] ?? 'Invalid reward coupon.',
                        'code' => $validation['code'] ?? 'INVALID_COUPON',
                    ], 422);
                }

                $discountAmount = (float) ($validation['discountAmount'] ?? 0);
            }

            $totals = $this->pricing->computeOrderTotals($items, $addressArr, $discountAmount);
            $orderNumber = Order::generateOrderNumber();

            $order = DB::transaction(function () use (
                $items,
                $addressArr,
                $totals,
                $orderNumber,
                $couponCode,
                $request
            ): Order {
                $order = Order::create([
                    'order_number' => $orderNumber,
                    'items' => $items,
                    'shipping_address' => $addressArr,
                    'subtotal' => $totals['subtotal'],
                    'discount_amount' => $totals['discountAmount'],
                    'coupon_code' => $couponCode !== '' ? $couponCode : null,
                    'shipping_fee' => $totals['shippingFee'],
                    'total_amount' => $totals['totalAmount'],
                    'payment_method' => 'razorpay',
                    'payment_status' => 'pending',
                    'payment_info' => [
                        'mode' => $this->razorpay->isConfigured() ? 'live' : 'sandbox',
                    ],
                    'order_status' => 'placed',
                ]);

                if ($couponCode !== '') {
                    $reward = $this->rewardRedemption->reserveForOrder(
                        rawCode: $couponCode,
                        order: $order,
                        items: $items,
                        shippingAddress: $addressArr,
                        ip: $request->ip(),
                        userAgent: $request->userAgent()
                    );
                    $order->reward_id = $reward->id;
                    $order->save();
                }

                return $order;
            });

            try {
                $rzpOrder = $this->razorpay->createOrder($totals['totalAmount'], $orderNumber);
                $order->payment_info = array_merge($order->payment_info ?? [], [
                    'razorpayOrderId' => $rzpOrder['id'] ?? null,
                    'mode' => $rzpOrder['mode'] ?? 'sandbox',
                ]);
                $order->save();
            } catch (\Throwable $rzpErr) {
                $order->payment_status = 'failed';
                $order->save();
                $this->rewardRedemption->releaseForOrder($order, 'razorpay_create_failed', 'system');
                throw $rzpErr;
            }

            $this->fcm->registerCustomerOrderToken($order, $request->input('fcmToken'));
            $this->fcm->notifyAdminsNewOrder($order, 'razorpay_initiated');

            return response()->json([
                'order' => $order,
                'razorpayOrder' => $rzpOrder,
                'config' => $this->razorpay->getPublicConfig(),
            ], 201);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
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
                $failedOrder = Order::query()->find($orderId);
                if ($failedOrder) {
                    $failedOrder->payment_status = 'failed';
                    $failedOrder->save();
                    $this->rewardRedemption->releaseForOrder($failedOrder, 'razorpay_signature_failed', 'payment_webhook');
                    $this->fcm->notifyAdminsPaymentFailed($failedOrder);
                }
            }

            return response()->json(['message' => 'Razorpay signature verification failed'], 400);
        }

        $order = Order::query()->find($orderId);
        if (! $order) {
            return response()->json(['message' => 'Order not found'], 404);
        }

        try {
            $order = DB::transaction(function () use ($order, $rzpOrderId, $rzpPaymentId, $rzpSignature): Order {
                /** @var Order $lockedOrder */
                $lockedOrder = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

                if ($lockedOrder->payment_status === 'paid') {
                    return $lockedOrder;
                }

                if ($lockedOrder->reward_id || ! empty($lockedOrder->coupon_code)) {
                    $this->rewardRedemption->confirmRedemptionForOrder(
                        $lockedOrder,
                        'payment_webhook',
                        is_string($rzpPaymentId) ? $rzpPaymentId : null
                    );
                }

                $lockedOrder->payment_status = 'paid';
                $lockedOrder->order_status = 'packed';
                $lockedOrder->payment_info = array_merge($lockedOrder->payment_info ?? [], [
                    'razorpayOrderId' => $rzpOrderId,
                    'razorpayPaymentId' => $rzpPaymentId,
                    'razorpaySignature' => $rzpSignature ?: 'sandbox_verified',
                ]);
                $lockedOrder->save();

                return $lockedOrder;
            });
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 409);
        }

        $this->shiprocket->syncOrderSafely($order, 'Shiprocket sync pending');
        $order->save();

        $this->fcm->notifyAdminsNewOrder($order, 'razorpay_paid');
        $this->fcm->notifyCustomerOrderUpdate(
            $order,
            'order.paid',
            "Payment Verified: #{$order->order_number}",
            'Your payment is confirmed and your Pure देसी Bilona Ghee is ready for Shiprocket dispatch!'
        );

        $recipient = (string) (config('mail.from.address') ?: 'info@pure-desi.com');
        try {
            $addr = $order->shipping_address ?? [];
            $itemsSummary = collect($order->items ?? [])
                ->map(fn ($i) => ($i['name'] ?? 'Item') . ' (' . ($i['size'] ?? '') . ') × ' . ($i['qty'] ?? 1))
                ->implode("\n");
            $adminUrl = rtrim((string) config('app.url', 'https://pure-desi.com'), '/') . '/admin/orders';

            Mail::to($recipient)->send(new AdminAlertMail(
                mailSubject: "[Pure Desi Order] #{$order->order_number} — ₹{$order->total_amount}",
                headline: "New Paid Order #{$order->order_number}",
                details: array_filter([
                    'Customer' => (string) ($addr['fullName'] ?? 'Customer'),
                    'Phone' => (string) ($addr['phone'] ?? ''),
                    'Email' => (string) ($addr['email'] ?? ''),
                    'City' => trim((string) ($addr['city'] ?? '') . ', ' . (string) ($addr['state'] ?? '') . ' - ' . (string) ($addr['pincode'] ?? '')),
                    'Coupon' => $order->coupon_code ? "{$order->coupon_code} (-₹{$order->discount_amount})" : null,
                    'Total Paid' => "₹{$order->total_amount}",
                    'Payment ID' => (string) ($rzpPaymentId ?: 'Verified'),
                ]),
                bodyText: $itemsSummary,
                actionUrl: $adminUrl,
            ));
        } catch (\Throwable $e) {
            Log::error('Failed to send admin order alert email: ' . $e->getMessage());
        }

        return response()->json([
            'verified' => true,
            'order' => $order->fresh(),
        ]);
    }

    /**
     * Release reserved coupon if customer cancels or abandons Razorpay checkout modal.
     */
    public function cancelRazorpayAttempt(Request $request): JsonResponse
    {
        $orderId = $request->input('orderId');
        $rzpOrderId = (string) $request->input('razorpay_order_id', '');

        $order = Order::query()->find($orderId);
        if (! $order) {
            return response()->json(['released' => false, 'message' => 'Order not found'], 404);
        }

        if ($order->payment_status === 'paid') {
            return response()->json(['released' => false, 'message' => 'Paid orders cannot be released'], 409);
        }

        $storedRzpOrderId = (string) ($order->payment_info['razorpayOrderId'] ?? '');
        if ($storedRzpOrderId !== '' && $rzpOrderId !== '' && ! hash_equals($storedRzpOrderId, $rzpOrderId)) {
            return response()->json(['released' => false, 'message' => 'Order mismatch'], 403);
        }

        $order->payment_status = 'failed';
        $order->order_status = 'cancelled';
        $order->save();

        $this->rewardRedemption->releaseForOrder($order, 'checkout_dismissed', 'customer');

        return response()->json([
            'released' => true,
            'message' => 'Checkout attempt cancelled and coupon reservation released.',
        ]);
    }
}
