<?php

namespace App\Services;

use App\Models\CustomerOtpToken;
use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class CustomerResolverService
{
    public function __construct(
        private readonly PhoneNumberService $phoneService,
        private readonly JwtService $jwt,
    ) {}

    public function resolveOrCreateFromOrder(Order $order): ?User
    {
        if ($order->user_id) {
            $existing = User::query()->find($order->user_id);
            if ($existing) {
                return $existing;
            }
        }

        $addr = $order->shipping_address ?? [];
        $email = strtolower(trim((string) ($addr['email'] ?? '')));
        $rawPhone = trim((string) ($addr['phone'] ?? ''));
        $normalizedPhone = $this->phoneService->normalize($rawPhone);
        $name = trim((string) ($addr['fullName'] ?? 'Pure Desi Customer')) ?: 'Pure Desi Customer';

        $user = null;
        if ($email !== '') {
            $user = User::query()->whereRaw('LOWER(email) = ?', [$email])->first();
        }

        if (! $user && $normalizedPhone !== '') {
            $user = User::query()->where('normalized_phone', $normalizedPhone)->first();
        }

        if (! $user) {
            $fallbackEmail = $email !== ''
                ? $email
                : ($normalizedPhone !== '' ? "wa-{$normalizedPhone}@customers.pure-desi.com" : 'guest-' . Str::random(10) . '@customers.pure-desi.com');

            $user = User::create([
                'name' => $name,
                'email' => $fallbackEmail,
                'phone' => $rawPhone !== '' ? $rawPhone : null,
                'normalized_phone' => $normalizedPhone !== '' ? $normalizedPhone : null,
                'password' => Str::random(32),
                'role' => 'customer',
            ]);
        } else {
            $dirty = false;
            if ($user->name === 'Pure Desi Customer' && $name !== 'Pure Desi Customer') {
                $user->name = $name;
                $dirty = true;
            }
            if ($normalizedPhone !== '' && empty($user->normalized_phone)) {
                $user->phone = $rawPhone ?: $normalizedPhone;
                $user->normalized_phone = $normalizedPhone;
                $dirty = true;
            }
            if ($dirty) {
                $user->save();
            }
        }

        return $user;
    }

    public function verifyByOrder(string $orderNumber, string $contact): ?User
    {
        $orderNo = strtoupper(trim($orderNumber));
        $contactTrim = trim($contact);
        if ($orderNo === '' || $contactTrim === '') {
            return null;
        }

        $order = Order::query()
            ->whereRaw('UPPER(order_number) = ?', [$orderNo])
            ->first();

        if (! $order) {
            return null;
        }

        $addr = $order->shipping_address ?? [];
        $orderEmail = strtolower(trim((string) ($addr['email'] ?? '')));
        $orderPhoneDigits = $this->phoneService->lastTenDigits((string) ($addr['phone'] ?? ''));

        $contactEmail = strtolower($contactTrim);
        $contactDigits = $this->phoneService->lastTenDigits($contactTrim);

        $matchesEmail = $orderEmail !== '' && $contactEmail === $orderEmail;
        $matchesPhone = $orderPhoneDigits !== '' && strlen($contactDigits) >= 8 && $contactDigits === $orderPhoneDigits;

        if (! $matchesEmail && ! $matchesPhone) {
            return null;
        }

        $user = $this->resolveOrCreateFromOrder($order);
        if ($user && ! $order->user_id) {
            $order->user_id = $user->id;
            $order->saveQuietly();
        }

        return $user;
    }

    /**
     * @return array{sent: bool, message: string}
     */
    public function requestOtp(string $identifier): array
    {
        $trimmed = trim($identifier);
        if ($trimmed === '') {
            return ['sent' => false, 'message' => 'Email address or mobile number is required.'];
        }

        $user = $this->findUserByIdentifier($trimmed);
        if (! $user) {
            // Backfill from existing orders if user hasn't been linked yet
            $user = $this->backfillUserFromOrderContact($trimmed);
        }

        if (! $user) {
            return ['sent' => false, 'message' => 'No Pure Desi orders found for that email or mobile number.'];
        }

        $code = (string) random_int(100000, 999999);

        CustomerOtpToken::query()
            ->where('user_id', $user->id)
            ->whereNull('verified_at')
            ->delete();

        CustomerOtpToken::create([
            'user_id' => $user->id,
            'identifier' => strtolower($trimmed),
            'code_hash' => Hash::make($code),
            'expires_at' => now()->addMinutes(10),
        ]);

        if (filter_var($user->email, FILTER_VALIDATE_EMAIL) && ! str_ends_with($user->email, '@customers.pure-desi.com')) {
            try {
                Mail::raw(
                    "Namaste {$user->name},\n\nYour Pure Desi My Rewards verification OTP is: {$code}\n\nThis code is valid for 10 minutes. Never share this code with anyone.\n\nPure Desi",
                    function ($mail) use ($user): void {
                        $mail->to($user->email)->subject('Your Pure Desi Loyalty Rewards OTP');
                    }
                );
            } catch (\Throwable $e) {
                Log::warning('Failed to send customer OTP email', ['error' => $e->getMessage()]);
            }
        }

        return [
            'sent' => true,
            'message' => 'Verification OTP sent to your registered email address.',
        ];
    }

    public function verifyOtp(string $identifier, string $otpCode): ?User
    {
        $trimmed = trim($identifier);
        $code = trim($otpCode);
        if ($trimmed === '' || $code === '') {
            return null;
        }

        $user = $this->findUserByIdentifier($trimmed);
        if (! $user) {
            return null;
        }

        /** @var CustomerOtpToken|null $token */
        $token = CustomerOtpToken::query()
            ->where('user_id', $user->id)
            ->whereNull('verified_at')
            ->orderByDesc('id')
            ->first();

        if (! $token || $token->expires_at->isPast() || $token->attempts >= 5) {
            return null;
        }

        $token->increment('attempts');

        if (! Hash::check($code, $token->code_hash)) {
            return null;
        }

        $token->verified_at = now();
        $token->save();

        return $user;
    }

    public function signCustomerToken(User $user): string
    {
        return $this->jwt->sign($user);
    }

    public function findUserByIdentifier(string $identifier): ?User
    {
        $lower = strtolower(trim($identifier));
        if (str_contains($lower, '@')) {
            return User::query()->whereRaw('LOWER(email) = ?', [$lower])->first();
        }

        $normalized = $this->phoneService->normalize($identifier);
        if ($normalized === '') {
            return null;
        }

        return User::query()
            ->where('normalized_phone', $normalized)
            ->orWhere('phone', $identifier)
            ->first();
    }

    private function backfillUserFromOrderContact(string $contact): ?User
    {
        $lower = strtolower(trim($contact));
        $digits = $this->phoneService->lastTenDigits($contact);

        $orders = Order::query()->orderByDesc('id')->limit(300)->get();
        foreach ($orders as $order) {
            $addr = $order->shipping_address ?? [];
            $email = strtolower(trim((string) ($addr['email'] ?? '')));
            $phoneDigits = $this->phoneService->lastTenDigits((string) ($addr['phone'] ?? ''));

            if (($email !== '' && $email === $lower) || ($digits !== '' && strlen($digits) >= 8 && $phoneDigits === $digits)) {
                $user = $this->resolveOrCreateFromOrder($order);
                if ($user && ! $order->user_id) {
                    $order->user_id = $user->id;
                    $order->saveQuietly();
                }

                return $user;
            }
        }

        return null;
    }
}
