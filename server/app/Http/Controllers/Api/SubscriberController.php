<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Subscriber;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SubscriberController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $email = strtolower(trim((string) $request->input('email', '')));
        if ($email === '' || ! str_contains($email, '@')) {
            return response()->json(['message' => 'Valid email address is required'], 400);
        }

        $existing = Subscriber::query()->where('email', $email)->first();
        if ($existing) {
            return response()->json([
                'subscriber' => $existing,
                'alreadySubscribed' => true,
            ]);
        }

        $subscriber = Subscriber::create([
            'email' => $email,
            'source' => (string) ($request->input('source') ?: 'footer'),
        ]);

        return response()->json([
            'subscriber' => $subscriber,
            'alreadySubscribed' => false,
        ], 201);
    }

    public function index(): JsonResponse
    {
        return response()->json(
            Subscriber::query()->orderByDesc('created_at')->orderByDesc('id')->get()
        );
    }

    public function destroy(string $id): JsonResponse
    {
        $subscriber = Subscriber::query()->find($id);
        if (! $subscriber) {
            return response()->json(['message' => 'Subscriber not found'], 404);
        }

        $subscriber->delete();

        return response()->json(['message' => 'Subscriber deleted']);
    }
}
