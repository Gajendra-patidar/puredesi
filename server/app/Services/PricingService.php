<?php

namespace App\Services;

use App\Models\SiteSettings;

class PricingService
{
    /**
     * Compute subtotal, dynamic shippingFee from SiteSettings (free for Indore), optional discount, and totalAmount.
     *
     * @param  array<int, array<string, mixed>>  $items
     * @param  array<string, mixed>  $shippingAddress
     * @return array{subtotal: float, shippingFee: float, discountAmount: float, totalAmount: float, isFreeIndore: bool}
     */
    public function computeOrderTotals(array $items = [], array $shippingAddress = [], float $discountAmount = 0.0): array
    {
        $settings = SiteSettings::getOrCreateDefault();
        $fee = (float) ($settings->shipping_fee ?? 79);

        $subtotal = 0.0;
        foreach ($items as $item) {
            $subtotal += (float) ($item['price'] ?? 0) * (int) ($item['qty'] ?? 0);
        }

        $city = strtolower(trim((string) ($shippingAddress['city'] ?? '')));
        $addressLine = strtolower(trim((string) ($shippingAddress['addressLine'] ?? ($shippingAddress['address'] ?? ''))));
        $isIndore = str_contains($city, 'indore') || ($city === '' && str_contains($addressLine, 'indore'));

        $shippingFee = ($subtotal == 0.0 || $isIndore) ? 0.0 : $fee;
        $appliedDiscount = max(0.0, min($subtotal, $discountAmount));
        $totalAmount = max(0.0, round($subtotal + $shippingFee - $appliedDiscount, 2));

        return [
            'subtotal' => $subtotal,
            'shippingFee' => $shippingFee,
            'discountAmount' => $appliedDiscount,
            'totalAmount' => $totalAmount,
            'isFreeIndore' => $isIndore,
        ];
    }
}
