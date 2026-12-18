<?php

namespace App\Services;

use App\Models\Product;
use App\Models\SiteSettings;
use Illuminate\Support\Facades\Schema;

class PricingService
{
    /**
     * Compute authoritative cart subtotal using Product catalog prices when available.
     *
     * @param  array<int, array<string, mixed>>  $items
     */
    public function computeCartSubtotal(array $items = []): float
    {
        $subtotal = 0.0;
        $hasProductsTable = false;

        try {
            $hasProductsTable = Schema::hasTable('products');
        } catch (\Throwable) {
            $hasProductsTable = false;
        }

        $productCache = [];

        foreach ($items as $item) {
            $qty = max(0, (int) ($item['qty'] ?? 0));
            if ($qty === 0) {
                continue;
            }

            $unitPrice = (float) ($item['price'] ?? 0);
            $productId = trim((string) ($item['productId'] ?? ''));
            $size = trim((string) ($item['size'] ?? ''));

            if ($hasProductsTable && $productId !== '') {
                if (! array_key_exists($productId, $productCache)) {
                    $productCache[$productId] = Product::query()
                        ->where('code', $productId)
                        ->orWhere('slug', $productId)
                        ->first();
                }

                /** @var Product|null $product */
                $product = $productCache[$productId];
                if ($product && is_array($product->variants)) {
                    foreach ($product->variants as $variant) {
                        if (strcasecmp(trim((string) ($variant['size'] ?? '')), $size) === 0 && isset($variant['price'])) {
                            $unitPrice = (float) $variant['price'];
                            break;
                        }
                    }
                }
            }

            $subtotal += max(0.0, $unitPrice) * $qty;
        }

        return round($subtotal, 2);
    }

    /**
     * Compute subtotal, discountAmount, dynamic shippingFee from SiteSettings (free for Indore), and totalAmount.
     * Discount is applied to item subtotal only and does not distort shipping calculations.
     *
     * @param  array<int, array<string, mixed>>  $items
     * @param  array<string, mixed>  $shippingAddress
     * @return array{subtotal: float, discountAmount: float, shippingFee: float, totalAmount: float, isFreeIndore: bool}
     */
    public function computeOrderTotals(array $items = [], array $shippingAddress = [], float $discountAmount = 0.0): array
    {
        $settings = SiteSettings::getOrCreateDefault();
        $fee = (float) ($settings->shipping_fee ?? 79);

        $subtotal = $this->computeCartSubtotal($items);
        $appliedDiscount = min(max(0.0, round($discountAmount, 2)), $subtotal);

        $city = strtolower(trim((string) ($shippingAddress['city'] ?? '')));
        $addressLine = strtolower(trim((string) ($shippingAddress['addressLine'] ?? ($shippingAddress['address'] ?? ''))));
        $isIndore = str_contains($city, 'indore') || ($city === '' && str_contains($addressLine, 'indore'));

        $shippingFee = ($subtotal == 0.0 || $isIndore) ? 0.0 : $fee;
        $totalAmount = max(0.0, round($subtotal - $appliedDiscount + $shippingFee, 2));

        return [
            'subtotal' => $subtotal,
            'discountAmount' => $appliedDiscount,
            'shippingFee' => $shippingFee,
            'totalAmount' => $totalAmount,
            'isFreeIndore' => $isIndore,
        ];
    }
}
