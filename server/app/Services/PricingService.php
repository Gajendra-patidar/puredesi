<?php

namespace App\Services;

use App\Models\SiteSettings;

class PricingService
{
    /**
     * Compute subtotal, dynamic shippingFee from SiteSettings (free for Indore), and totalAmount.
     *
     * @param  array<int, array<string, mixed>>  $items
     * @param  array<string, mixed>  $shippingAddress
     * @return array{subtotal: float, shippingFee: float, totalAmount: float, isFreeIndore: bool}
     */
    public function computeOrderTotals(array $items = [], array $shippingAddress = []): array
    {
        $settings = SiteSettings::getOrCreateDefault();
        $threshold = (float) ($settings->free_shipping_threshold ?? 999);
        $fee = (float) ($settings->shipping_fee ?? 79);

        $subtotal = 0.0;
        foreach ($items as $item) {
            $subtotal += (float) ($item['price'] ?? 0) * (int) ($item['qty'] ?? 0);
        }

        $city = strtolower(trim((string) ($shippingAddress['city'] ?? '')));
        $addressLine = strtolower(trim((string) ($shippingAddress['addressLine'] ?? ($shippingAddress['address'] ?? ''))));
        $isIndore = str_contains($city, 'indore') || ($city === '' && str_contains($addressLine, 'indore'));

        $shippingFee = ($subtotal == 0.0 || $isIndore || ($threshold > 0 && $subtotal >= $threshold)) ? 0.0 : $fee;
        $totalAmount = $subtotal + $shippingFee;

        return [
            'subtotal' => $subtotal,
            'shippingFee' => $shippingFee,
            'totalAmount' => $totalAmount,
            'isFreeIndore' => $isIndore,
        ];
    }
}
