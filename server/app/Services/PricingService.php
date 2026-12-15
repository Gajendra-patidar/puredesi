<?php

namespace App\Services;

use App\Models\SiteSettings;

class PricingService
{
    /**
     * Compute subtotal, dynamic shippingFee from SiteSettings, and totalAmount.
     *
     * @param  array<int, array<string, mixed>>  $items
     * @return array{subtotal: float, shippingFee: float, totalAmount: float}
     */
    public function computeOrderTotals(array $items = []): array
    {
        $settings = SiteSettings::getOrCreateDefault();
        $threshold = (float) ($settings->free_shipping_threshold ?? 999);
        $fee = (float) ($settings->shipping_fee ?? 79);

        $subtotal = 0.0;
        foreach ($items as $item) {
            $subtotal += (float) ($item['price'] ?? 0) * (int) ($item['qty'] ?? 0);
        }

        $shippingFee = ($subtotal >= $threshold || $subtotal == 0.0) ? 0.0 : $fee;
        $totalAmount = $subtotal + $shippingFee;

        return [
            'subtotal' => $subtotal,
            'shippingFee' => $shippingFee,
            'totalAmount' => $totalAmount,
        ];
    }
}
