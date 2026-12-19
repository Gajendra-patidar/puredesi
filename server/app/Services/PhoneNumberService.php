<?php

namespace App\Services;

class PhoneNumberService
{
    /**
     * Normalize a phone number to E.164 digits without leading '+' (e.g., 919876543210).
     */
    public function normalize(?string $rawPhone, string $defaultCountryCode = '91'): string
    {
        $digits = preg_replace('/\D+/', '', (string) $rawPhone) ?: '';
        if ($digits === '') {
            return '';
        }

        $cc = preg_replace('/\D+/', '', $defaultCountryCode) ?: '91';

        if (str_starts_with($digits, '00') && strlen($digits) > 10) {
            $digits = substr($digits, 2);
        }

        if (strlen($digits) === 11 && str_starts_with($digits, '0')) {
            $digits = substr($digits, 1);
        }

        if (strlen($digits) === 10) {
            return $cc . $digits;
        }

        return $digits;
    }

    public function isValid(?string $rawPhone, string $defaultCountryCode = '91'): bool
    {
        $normalized = $this->normalize($rawPhone, $defaultCountryCode);

        return strlen($normalized) >= 10 && strlen($normalized) <= 15;
    }

    public function lastTenDigits(?string $rawPhone): string
    {
        $digits = preg_replace('/\D+/', '', (string) $rawPhone) ?: '';
        if (strlen($digits) <= 10) {
            return $digits;
        }

        return substr($digits, -10);
    }
}
