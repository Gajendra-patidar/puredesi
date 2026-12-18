<?php

use App\Http\Controllers\Api\AdminLoyaltyRewardController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BlogController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\InquiryController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\RecipeController;
use App\Http\Controllers\Api\ReviewController;
use App\Http\Controllers\Api\RewardController;
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\ShadowfaxController;
use App\Http\Controllers\Api\ShadowfaxWebhookController;
use App\Http\Controllers\Api\SubscriberController;
use App\Http\Controllers\Api\UploadController;
use App\Http\Controllers\Api\WhatsAppWebhookController;
use Illuminate\Support\Facades\Route;

Route::get('/health', HealthController::class);

// Auth
Route::prefix('auth')->group(function (): void {
    Route::post('/login', [AuthController::class, 'login']);
    Route::middleware('admin')->group(function (): void {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/change-password', [AuthController::class, 'changePassword']);
    });
});

// Products
Route::get('/products', [ProductController::class, 'index']);
Route::get('/products/{slug}', [ProductController::class, 'show']);
Route::middleware('admin')->group(function (): void {
    Route::post('/products', [ProductController::class, 'store']);
    Route::put('/products/{id}', [ProductController::class, 'update']);
    Route::delete('/products/{id}', [ProductController::class, 'destroy']);
});

// Payments (Razorpay)
Route::prefix('payments')->group(function (): void {
    Route::get('/config', [PaymentController::class, 'config']);
    Route::post('/razorpay/create-order', [PaymentController::class, 'createRazorpayOrder']);
    Route::post('/razorpay/verify', [PaymentController::class, 'verifyRazorpay']);
    Route::post('/razorpay/cancel', [PaymentController::class, 'cancelRazorpayAttempt']);
});

// Orders & Shiprocket
Route::post('/orders/cod', [OrderController::class, 'createCodOrder'])->middleware('throttle:20,1');
Route::get('/orders/history', [OrderController::class, 'history']);
Route::get('/orders/track/{query}', [OrderController::class, 'track'])->middleware('throttle:60,1');
Route::get('/shipping/shadowfax/serviceability', [ShadowfaxController::class, 'publicServiceability'])
    ->middleware('throttle:60,1');

// Shadowfax Webhook
Route::post('/webhooks/shadowfax', [ShadowfaxWebhookController::class, 'handle'])
    ->middleware('throttle:120,1');

Route::middleware('admin')->group(function (): void {
    Route::get('/orders/admin/stats', [OrderController::class, 'adminStats']);
    Route::get('/orders/shiprocket/status', [OrderController::class, 'shiprocketStatus']);
    Route::get('/orders/shiprocket/serviceability', [OrderController::class, 'shiprocketServiceability']);
    Route::get('/orders', [OrderController::class, 'index']);
    Route::patch('/orders/{id}/status', [OrderController::class, 'updateStatus']);
    Route::post('/orders/{id}/shiprocket', [OrderController::class, 'pushShiprocket']);
    Route::post('/orders/{id}/shiprocket/awb', [OrderController::class, 'assignShiprocketAwb']);
    Route::post('/orders/{id}/shiprocket/pickup', [OrderController::class, 'requestShiprocketPickup']);
    Route::get('/orders/{id}/shiprocket/label', [OrderController::class, 'shiprocketLabel']);
    Route::get('/orders/{id}/shiprocket/invoice', [OrderController::class, 'shiprocketInvoice']);
    Route::post('/orders/{id}/shiprocket/cancel', [OrderController::class, 'cancelShiprocket']);
    Route::delete('/orders/{id}', [OrderController::class, 'destroy']);

    // Shadowfax Admin Logistics
    Route::prefix('admin/shadowfax')->group(function (): void {
        Route::get('/status', [ShadowfaxController::class, 'status']);
        Route::get('/dashboard', [ShadowfaxController::class, 'dashboard']);
        Route::post('/serviceability', [ShadowfaxController::class, 'adminServiceability']);
        Route::post('/rate-calculator', [ShadowfaxController::class, 'calculateRate']);
    });

    Route::prefix('admin/orders/{id}/shadowfax')->group(function (): void {
        Route::post('/shipment', [ShadowfaxController::class, 'createShipment']);
        Route::get('/track', [ShadowfaxController::class, 'trackOrderShipment']);
        Route::post('/cancel', [ShadowfaxController::class, 'cancelShipment']);
        Route::get('/label', [ShadowfaxController::class, 'label']);
        Route::get('/pod', [ShadowfaxController::class, 'pod']);
        Route::get('/history', [ShadowfaxController::class, 'history']);
    });
});

// Inquiries
Route::post('/inquiries', [InquiryController::class, 'store']);
Route::middleware('admin')->group(function (): void {
    Route::get('/inquiries', [InquiryController::class, 'index']);
    Route::patch('/inquiries/{id}', [InquiryController::class, 'updateStatus']);
    Route::delete('/inquiries/{id}', [InquiryController::class, 'destroy']);
});

// Reviews
Route::get('/reviews', [ReviewController::class, 'index']);
Route::get('/reviews/order/{orderNumber}', [ReviewController::class, 'forOrder']);
Route::post('/reviews', [ReviewController::class, 'store']);
Route::middleware('admin')->group(function (): void {
    Route::get('/reviews/admin', [ReviewController::class, 'adminIndex']);
    Route::patch('/reviews/{id}', [ReviewController::class, 'updateApproval']);
    Route::delete('/reviews/{id}', [ReviewController::class, 'destroy']);
});

// Site Settings (CMS & Shipping)
Route::get('/settings', [SettingsController::class, 'show']);
Route::put('/settings', [SettingsController::class, 'update'])->middleware('admin');

// Recipes
Route::get('/recipes', [RecipeController::class, 'index']);
Route::middleware('admin')->group(function (): void {
    Route::post('/recipes', [RecipeController::class, 'store']);
    Route::put('/recipes/{id}', [RecipeController::class, 'update']);
    Route::delete('/recipes/{id}', [RecipeController::class, 'destroy']);
});

// Blogs
Route::get('/blogs', [BlogController::class, 'index']);
Route::get('/blogs/{slug}', [BlogController::class, 'show']);
Route::middleware('admin')->group(function (): void {
    Route::post('/blogs', [BlogController::class, 'store']);
    Route::put('/blogs/{id}', [BlogController::class, 'update']);
    Route::delete('/blogs/{id}', [BlogController::class, 'destroy']);
});

// Subscribers
Route::post('/subscribers', [SubscriberController::class, 'store']);
Route::middleware('admin')->group(function (): void {
    Route::get('/subscribers', [SubscriberController::class, 'index']);
    Route::delete('/subscribers/{id}', [SubscriberController::class, 'destroy']);
});

// Uploads
Route::post('/upload/product-image', [UploadController::class, 'uploadProductImage'])
    ->middleware('admin');

// Firebase Push Notifications
Route::prefix('notifications')->group(function (): void {
    Route::get('/config', [NotificationController::class, 'config']);
    Route::post('/register', [NotificationController::class, 'register']);
    Route::post('/unregister', [NotificationController::class, 'unregister']);

    Route::middleware('admin')->group(function (): void {
        Route::get('/status', [NotificationController::class, 'status']);
        Route::post('/test', [NotificationController::class, 'sendTest']);
        Route::post('/broadcast', [NotificationController::class, 'broadcast']);
    });
});

// Customer Loyalty Rewards & Checkout Coupons
Route::prefix('rewards')->group(function (): void {
    Route::get('/config', [RewardController::class, 'publicConfig']);
    Route::get('/landing/{code}', [RewardController::class, 'landing'])->middleware('throttle:60,1');
    Route::get('/{code}/qr', [RewardController::class, 'qrCode'])->middleware('throttle:120,1');

    // Guest customer identity verification & My Rewards account endpoints
    Route::post('/auth/verify-order', [RewardController::class, 'verifyByOrder'])->middleware('throttle:20,1');
    Route::post('/auth/request-otp', [RewardController::class, 'requestOtp'])->middleware('throttle:6,1');
    Route::post('/auth/verify-otp', [RewardController::class, 'verifyOtp'])->middleware('throttle:15,1');
    Route::get('/my', [RewardController::class, 'myRewards'])->middleware('throttle:60,1');
    Route::get('/my/{code}', [RewardController::class, 'showMyReward'])->middleware('throttle:60,1');

    // Checkout coupon endpoints
    Route::post('/validate', [RewardController::class, 'validateCoupon'])->middleware('throttle:30,1');
    Route::post('/apply', [RewardController::class, 'applyCoupon'])->middleware('throttle:30,1');
    Route::post('/remove', [RewardController::class, 'removeCoupon'])->middleware('throttle:30,1');
});

// Coupon API aliases
Route::prefix('coupons')->group(function (): void {
    Route::post('/validate', [RewardController::class, 'validateCoupon'])->middleware('throttle:30,1');
    Route::post('/apply', [RewardController::class, 'applyCoupon'])->middleware('throttle:30,1');
    Route::post('/remove', [RewardController::class, 'removeCoupon'])->middleware('throttle:30,1');
});

// WhatsApp Business Cloud API Webhook
Route::get('/webhooks/whatsapp', [WhatsAppWebhookController::class, 'verify']);
Route::post('/webhooks/whatsapp', [WhatsAppWebhookController::class, 'handle'])->middleware('throttle:120,1');

// Admin Loyalty Rewards Management & Reports
Route::prefix('admin/loyalty')->middleware('admin')->group(function (): void {
    Route::get('/dashboard', [AdminLoyaltyRewardController::class, 'dashboard']);
    Route::get('/rewards', [AdminLoyaltyRewardController::class, 'index']);
    Route::post('/rewards/generate-for-order/{orderId}', [AdminLoyaltyRewardController::class, 'generateForOrder']);
    Route::post('/rewards/bulk-cards-pdf', [AdminLoyaltyRewardController::class, 'bulkCardsPdf']);
    Route::get('/rewards/{id}', [AdminLoyaltyRewardController::class, 'show']);
    Route::patch('/rewards/{id}/disable', [AdminLoyaltyRewardController::class, 'disable']);
    Route::patch('/rewards/{id}/enable', [AdminLoyaltyRewardController::class, 'enable']);
    Route::patch('/rewards/{id}/cancel', [AdminLoyaltyRewardController::class, 'cancel']);
    Route::patch('/rewards/{id}/extend', [AdminLoyaltyRewardController::class, 'extendExpiry']);
    Route::post('/rewards/{id}/resend-reminder', [AdminLoyaltyRewardController::class, 'resendReminder']);
    Route::get('/rewards/{id}/card-pdf', [AdminLoyaltyRewardController::class, 'downloadCardPdf']);
    Route::get('/export/csv', [AdminLoyaltyRewardController::class, 'exportCsv']);
    Route::get('/export/pdf', [AdminLoyaltyRewardController::class, 'exportPdf']);
    Route::get('/settings', [AdminLoyaltyRewardController::class, 'getSettings']);
    Route::put('/settings', [AdminLoyaltyRewardController::class, 'updateSettings']);
});
