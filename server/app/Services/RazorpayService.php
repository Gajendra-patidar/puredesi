<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class RazorpayService
{
    public function isConfigured(): bool
    {
        $key = (string) config('puredesi.razorpay.key_id', '');
        $secret = (string) config('puredesi.razorpay.key_secret', '');

        return $key !== ''
            && $secret !== ''
            && ! str_contains($key, 'placeholder')
            && ! str_contains($secret, 'placeholder');
    }

    /**
     * @return array{configured: bool, keyId: string, mode: string}
     */
    public function getPublicConfig(): array
    {
        $configured = $this->isConfigured();

        return [
            'configured' => $configured,
            'keyId' => $configured
                ? (string) config('puredesi.razorpay.key_id')
                : 'rzp_test_puredesi_sandbox',
            'mode' => $configured ? 'live' : 'sandbox',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function createOrder(float $amountInRupees, string $receiptId): array
    {
        $amountPaise = (int) round($amountInRupees * 100);

        if (! $this->isConfigured()) {
            return [
                'id' => 'order_sandbox_' . (int) (microtime(true) * 1000),
                'amount' => $amountPaise,
                'currency' => 'INR',
                'receipt' => $receiptId,
                'mode' => 'sandbox',
            ];
        }

        $response = Http::withBasicAuth(
            (string) config('puredesi.razorpay.key_id'),
            (string) config('puredesi.razorpay.key_secret')
        )->post('https://api.razorpay.com/v1/orders', [
            'amount' => $amountPaise,
            'currency' => 'INR',
            'receipt' => $receiptId,
            'payment_capture' => 1,
        ]);

        if ($response->failed()) {
            $message = $response->json('error.description') ?? $response->body();
            throw new RuntimeException('Razorpay order creation failed: ' . $message);
        }

        return array_merge($response->json() ?? [], ['mode' => 'live']);
    }

    public function verifySignature(?string $orderId, ?string $paymentId, ?string $signature): bool
    {
        if (! $this->isConfigured()) {
            return ! empty($orderId) && ! empty($paymentId);
        }

        if (empty($orderId) || empty($paymentId) || empty($signature)) {
            return false;
        }

        $expected = hash_hmac(
            'sha256',
            "{$orderId}|{$paymentId}",
            (string) config('puredesi.razorpay.key_secret')
        );

        return hash_equals($expected, $signature);
    }
}
