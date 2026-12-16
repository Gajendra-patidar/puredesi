<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\AdminAlertMail;
use App\Models\Order;
use App\Models\Product;
use App\Models\Review;
use App\Services\FcmService;
use App\Services\StoreCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;

class ReviewController extends Controller
{
    public function __construct(private readonly FcmService $fcm) {}

    public function index(Request $request): JsonResponse
    {
        $productCode = trim((string) $request->query('productCode', ''));
        $limit = (int) $request->query('limit', 0);
        $cacheKey = 'puredesi_reviews_v1_' . md5($productCode) . '_' . $limit;

        $payload = StoreCache::rememberReviewKey($cacheKey, 600, function () use ($productCode, $limit): array {
            if (! Schema::hasTable('reviews')) {
                return [
                    'reviews' => [],
                    'totalCount' => 0,
                    'averageRating' => 4.9,
                    'breakdown' => [5 => 0, 4 => 0, 3 => 0, 2 => 0, 1 => 0],
                ];
            }

            $query = Review::query()
                ->where('is_approved', true)
                ->orderByDesc('created_at')
                ->orderByDesc('id');

            if ($productCode !== '') {
                $query->where('product_code', $productCode);
            }

            $allMatching = $query->get();
            $totalCount = $allMatching->count();
            $averageRating = $totalCount > 0
                ? round((float) $allMatching->avg('rating'), 2)
                : 4.9;

            $breakdown = [5 => 0, 4 => 0, 3 => 0, 2 => 0, 1 => 0];
            foreach ($allMatching as $rev) {
                $r = (int) $rev->rating;
                if (isset($breakdown[$r])) {
                    $breakdown[$r]++;
                }
            }

            $reviews = $limit > 0 ? $allMatching->take($limit)->values()->toArray() : $allMatching->toArray();

            return [
                'reviews' => $reviews,
                'totalCount' => $totalCount,
                'averageRating' => $averageRating,
                'breakdown' => $breakdown,
            ];
        });

        return response()->json($payload);
    }

    public function forOrder(string $orderNumber): JsonResponse
    {
        $trimmed = strtoupper(trim($orderNumber));
        $order = Order::query()
            ->where('order_number', $trimmed)
            ->orWhere('order_number', trim($orderNumber))
            ->first();

        if (! $order) {
            return response()->json(['message' => 'Order not found. Please check your Order Number (e.g. PD-123456).'], 404);
        }

        $existingReviews = Review::query()
            ->where('order_number', $order->order_number)
            ->get();

        $reviewedProductCodes = $existingReviews
            ->pluck('product_code')
            ->filter()
            ->values()
            ->all();

        $shipping = $order->shipping_address ?? [];

        return response()->json([
            'order' => [
                'orderNumber' => $order->order_number,
                'orderStatus' => $order->order_status,
                'customerName' => $shipping['fullName'] ?? '',
                'city' => $shipping['city'] ?? '',
                'items' => $order->items ?? [],
                'createdAt' => $order->created_at?->toISOString(),
            ],
            'reviewedProductCodes' => $reviewedProductCodes,
            'existingReviews' => $existingReviews,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $customerName = trim((string) $request->input('customerName', ''));
        $comment = trim((string) $request->input('comment', ''));
        $rating = (int) $request->input('rating', 0);
        $title = trim((string) $request->input('title', ''));
        $city = trim((string) $request->input('city', ''));
        $orderNumber = trim((string) $request->input('orderNumber', ''));
        $productCode = trim((string) $request->input('productCode', ''));
        $productName = trim((string) $request->input('productName', ''));
        $customerEmail = trim((string) $request->input('customerEmail', ''));

        if ($customerName === '' || $comment === '') {
            return response()->json(['message' => 'Your name and review comment are required'], 400);
        }

        if ($rating < 1 || $rating > 5) {
            return response()->json(['message' => 'Rating must be between 1 and 5 stars'], 400);
        }

        $order = null;
        $isVerifiedPurchase = false;
        if ($orderNumber !== '') {
            $order = Order::query()
                ->where('order_number', strtoupper($orderNumber))
                ->orWhere('order_number', $orderNumber)
                ->first();

            if (! $order) {
                return response()->json(['message' => 'Order number not found. Leave it blank or enter a valid Order Number.'], 404);
            }

            if ($order->order_status === 'cancelled') {
                return response()->json(['message' => 'Cancelled orders cannot be reviewed'], 400);
            }

            $isVerifiedPurchase = true;
            $shipping = $order->shipping_address ?? [];
            if ($city === '' && ! empty($shipping['city'])) {
                $city = (string) $shipping['city'];
            }
            if ($customerEmail === '' && ! empty($shipping['email'])) {
                $customerEmail = (string) $shipping['email'];
            }

            $dupQuery = Review::query()->where('order_number', $order->order_number);
            if ($productCode !== '') {
                $dupQuery->where('product_code', $productCode);
            } else {
                $dupQuery->whereNull('product_code');
            }
            if ($dupQuery->exists()) {
                return response()->json(['message' => 'You have already submitted a review for this item in your order. Thank you!'], 409);
            }
        }

        $product = null;
        if ($productCode !== '') {
            $product = Product::query()
                ->where('code', $productCode)
                ->orWhere('slug', $productCode)
                ->first();
            if ($product) {
                $productCode = $product->code;
                if ($productName === '') {
                    $productName = $product->name;
                }
            }
        }

        $review = Review::create([
            'order_id' => $order?->id,
            'order_number' => $order?->order_number,
            'product_id' => $product?->id,
            'product_code' => $productCode !== '' ? $productCode : null,
            'product_name' => $productName !== '' ? $productName : null,
            'customer_name' => $customerName,
            'customer_email' => $customerEmail !== '' ? $customerEmail : null,
            'city' => $city !== '' ? $city : null,
            'rating' => $rating,
            'title' => $title !== '' ? $title : null,
            'comment' => $comment,
            'is_verified_purchase' => $isVerifiedPurchase,
            'is_approved' => true,
        ]);

        if ($product) {
            $this->syncProductRating($product);
        }

        $this->fcm->notifyAdminsNewReview($review);

        $recipient = (string) (config('mail.from.address') ?: 'info@pure-desi.com');
        try {
            $adminUrl = rtrim((string) config('app.url', 'https://pure-desi.com'), '/') . '/admin/reviews';
            Mail::to($recipient)->send(new AdminAlertMail(
                mailSubject: "[Pure Desi Review] {$review->rating}★ from {$review->customer_name}",
                headline: "New {$review->rating}★ Customer Review",
                details: array_filter([
                    'Customer' => $review->customer_name,
                    'City' => $review->city ?: null,
                    'Product' => $review->product_name ?: 'General Store',
                    'Order #' => $review->order_number ?: null,
                    'Rating' => "{$review->rating} / 5",
                    'Headline' => $review->title ?: null,
                ]),
                bodyText: (string) $review->comment,
                actionUrl: $adminUrl,
            ));
        } catch (\Throwable $e) {
            Log::error('Failed to send admin review alert email: ' . $e->getMessage());
        }

        StoreCache::forgetReviews();

        return response()->json([
            'review' => $review,
            'message' => 'Thank you! Your review is now live on Pure देसी.',
        ], 201);
    }

    public function adminIndex(): JsonResponse
    {
        if (! Schema::hasTable('reviews')) {
            return response()->json([]);
        }

        return response()->json(
            Review::query()->orderByDesc('created_at')->orderByDesc('id')->get()
        );
    }

    public function updateApproval(Request $request, string $id): JsonResponse
    {
        $review = Review::query()->find($id);
        if (! $review) {
            return response()->json(['message' => 'Review not found'], 404);
        }

        $review->is_approved = (bool) $request->input('isApproved', true);
        $review->save();
        StoreCache::forgetReviews();

        if ($review->product_id) {
            $product = Product::query()->find($review->product_id);
            if ($product) {
                $this->syncProductRating($product);
            }
        }

        return response()->json($review);
    }

    public function destroy(string $id): JsonResponse
    {
        $review = Review::query()->find($id);
        if (! $review) {
            return response()->json(['message' => 'Review not found'], 404);
        }

        $productId = $review->product_id;
        $review->delete();
        StoreCache::forgetReviews();

        if ($productId) {
            $product = Product::query()->find($productId);
            if ($product) {
                $this->syncProductRating($product);
            }
        }

        return response()->json(['message' => 'Review deleted']);
    }

    private function syncProductRating(Product $product): void
    {
        $approved = Review::query()
            ->where('product_id', $product->id)
            ->where('is_approved', true);

        $count = $approved->count();
        if ($count > 0) {
            $avg = round((float) $approved->avg('rating'), 2);
            $product->rating = $avg;
            $product->reviews = $count;
            $product->save();
            StoreCache::forgetProducts();
        }
    }
}
