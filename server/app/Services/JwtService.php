<?php

namespace App\Services;

use App\Models\User;

class JwtService
{
    public function sign(User $user): string
    {
        $now = time();
        $ttl = (int) config('puredesi.jwt_ttl_seconds', 60 * 60 * 24 * 7);

        $header = $this->base64UrlEncode(json_encode([
            'alg' => 'HS256',
            'typ' => 'JWT',
        ], JSON_THROW_ON_ERROR));

        $payload = $this->base64UrlEncode(json_encode([
            'id' => (string) $user->id,
            'email' => $user->email,
            'role' => $user->role ?? 'customer',
            'name' => $user->name,
            'iat' => $now,
            'exp' => $now + $ttl,
        ], JSON_THROW_ON_ERROR));

        $signature = $this->base64UrlEncode(
            hash_hmac('sha256', "{$header}.{$payload}", $this->secret(), true)
        );

        return "{$header}.{$payload}.{$signature}";
    }

    public function signCustomer(string $email = '', string $phone = '', string $name = ''): string
    {
        $now = time();
        $ttl = (int) config('puredesi.jwt_ttl_seconds', 60 * 60 * 24 * 7);

        $header = $this->base64UrlEncode(json_encode([
            'alg' => 'HS256',
            'typ' => 'JWT',
        ], JSON_THROW_ON_ERROR));

        $payload = $this->base64UrlEncode(json_encode([
            'scope' => 'customer_rewards',
            'role' => 'customer',
            'email' => strtolower(trim($email)),
            'phone' => preg_replace('/\D+/', '', $phone) ?: '',
            'name' => trim($name),
            'iat' => $now,
            'exp' => $now + $ttl,
        ], JSON_THROW_ON_ERROR));

        $signature = $this->base64UrlEncode(
            hash_hmac('sha256', "{$header}.{$payload}", $this->secret(), true)
        );

        return "{$header}.{$payload}.{$signature}";
    }

    /**
     * @return array<string, mixed>|null
     */
    public function verify(string $token): ?array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return null;
        }

        [$headerB64, $payloadB64, $signatureB64] = $parts;

        $expectedSig = $this->base64UrlEncode(
            hash_hmac('sha256', "{$headerB64}.{$payloadB64}", $this->secret(), true)
        );

        if (! hash_equals($expectedSig, $signatureB64)) {
            return null;
        }

        $payloadJson = $this->base64UrlDecode($payloadB64);
        if ($payloadJson === false) {
            return null;
        }

        $payload = json_decode($payloadJson, true);
        if (! is_array($payload)) {
            return null;
        }

        if (isset($payload['exp']) && (int) $payload['exp'] < time()) {
            return null;
        }

        return $payload;
    }

    private function secret(): string
    {
        return (string) config('puredesi.jwt_secret', 'puredesi_super_secret_jwt_key');
    }

    private function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private function base64UrlDecode(string $data): string|false
    {
        $remainder = strlen($data) % 4;
        if ($remainder > 0) {
            $data .= str_repeat('=', 4 - $remainder);
        }

        return base64_decode(strtr($data, '-_', '+/'), true);
    }
}
