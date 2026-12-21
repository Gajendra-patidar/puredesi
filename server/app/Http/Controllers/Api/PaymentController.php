<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\AdminAlertMail;
use App\Models\Order;
use App\Services\CustomerResolverService;
use App\Services\FcmService;
use App\Services\LoyaltyRewardService;
use App\Services\PricingService;
use App\Services\RazorpayService;
use App\Services\ShiprocketService;
use App\Services\WhatsAppConsentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class PaymentController extends Controller
{
    public function __construct(
        private readonly RazorpayService $razorpay,
        private readonly PricingService $pricing,
        private readonly ShiprocketService $shiprocket,
        private readonly FcmService $fcm,
        private readonly LoyaltyRewardService $loyalty,
        private readonly WhatsAppConsentService $consentService,
        private readonly CustomerResolverService $customerResolver,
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
            $baseTotals = $this->pricing->computeOrderTotals($items, is_array($shippingAddress) ? $shippingAddress : []);
            $couponCode = strtoupper(trim((string) $request->input('couponCode', '')));
            $discountAmount = 0.0;
            $rewardId = null;

            if ($couponCode !== '') {
                $validation = $this->loyalty->validateCoupon(
                    rawCode: $couponCode,
                    cartSubtotal: $baseTotals['subtotal'],
                    customerEmail: (string) ($shippingAddress['email'] ?? ''),
                    customerPhone: (string) ($shippingAddress['phone'] ?? ''),
                );
                if (! $validation['valid']) {
                    return response()->json(['message' => $validation['message']], 422);
                }
                $discountAmount = (float) $validation['discountAmount'];
                $rewardId = $validation['reward']?->id;
            }

            $totals = $this->pricing->computeOrderTotals(
                $items,
                is_array($shippingAddress) ? $shippingAddress : [],
                $discountAmount
            );

            $whatsappConsent = filter_var($request->input('whatsappConsent', false), FILTER_VALIDATE_BOOLEAN);
            $consentSource = trim((string) $request->input('consentSource', 'checkout')) ?: 'checkout';

            $orderNumber = Order::generateOrderNumber();
            $rzpOrder = $this->razorpay->createOrder($totals['totalAmount'], $orderNumber);

            $order = Order::create([
                'order_number' => $orderNumber,
                'items' => $items,
                'shipping_address' => $shippingAddress,
                'subtotal' => $totals['subtotal'],
                'shipping_fee' => $totals['shippingFee'],
                'discount_amount' => $totals['discountAmount'],
                'total_amount' => $totals['totalAmount'],
                'coupon_code' => $couponCode !== '' ? $couponCode : null,
                'loyalty_reward_id' => $rewardId,
                'whatsapp_consent' => $whatsappConsent,
                'whatsapp_consent_at' => $whatsappConsent ? now() : null,
                'whatsapp_consent_source' => $whatsappConsent ? $consentSource : null,
                'payment_method' => 'razorpay',
                'payment_status' => 'pending',
                'payment_info' => [
                    'razorpayOrderId' => $rzpOrder['id'] ?? null,
                    'mode' => $rzpOrder['mode'] ?? 'sandbox',
                ],
                'order_status' => 'placed',
            ]);

            $customer = $this->customerResolver->resolveOrCreateFromOrder($order);
            if ($customer) {
                $order->user_id = $customer->id;
                $order->saveQuietly();
            }

            $this->consentService->recordCheckoutConsent(
                user: $customer,
                rawPhone: (string) ($shippingAddress['phone'] ?? ''),
                consentGiven: $whatsappConsent,
                source: $consentSource,
                orderId: $order->id,
                ipAddress: $request->ip(),
                userAgent: $request->userAgent(),
            );

            $this->fcm->registerCustomerOrderToken($order, $request->input('fcmToken'));
            $this->fcm->notifyAdminsNewOrder($order, 'razorpay_initiated');

            return response()->json([
                'order' => $order->fresh(),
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
                $failedOrder = Order::query()->find($orderId);
                if ($failedOrder) {
                    $failedOrder->payment_status = 'failed';
                    $failedOrder->save();
                    $this->fcm->notifyAdminsPaymentFailed($failedOrder);
                }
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

        $this->loyalty->redeemRewardForOrder($order);
        $this->loyalty->processFirstOrder($order->id);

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
                details: [
                    'Customer' => (string) ($addr['fullName'] ?? 'Customer'),
                    'Phone' => (string) ($addr['phone'] ?? ''),
                    'Email' => (string) ($addr['email'] ?? ''),
                    'City' => trim((string) ($addr['city'] ?? '') . ', ' . (string) ($addr['state'] ?? '') . ' - ' . (string) ($addr['pincode'] ?? '')),
                    'Total Paid' => "₹{$order->total_amount}",
                    'Payment ID' => (string) ($rzpPaymentId ?: 'Verified'),
                ],
                bodyText: $itemsSummary,
                actionUrl: $adminUrl,
            ));
        } catch (\Throwable $e) {
            Log::error('Failed to send admin order alert email: ' . $e->getMessage());
        }

        return response()->json([
            'verified' => true,
            'order' => $order,
        ]);
    }
}
