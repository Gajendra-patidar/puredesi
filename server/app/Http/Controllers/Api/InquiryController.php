<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Inquiry;
use App\Services\FcmService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InquiryController extends Controller
{
    public function __construct(private readonly FcmService $fcm) {}

    public function store(Request $request): JsonResponse
    {
        $name = trim((string) $request->input('name', ''));
        $email = trim((string) $request->input('email', ''));
        $message = trim((string) $request->input('message', ''));

        if ($name === '' || $email === '' || $message === '') {
            return response()->json(['message' => 'Name, email, and message are required'], 400);
        }

        $inquiry = Inquiry::create([
            'name' => $name,
            'email' => $email,
            'topic' => (string) ($request->input('topic') ?: 'Customer Support'),
            'message' => $message,
            'status' => 'new',
        ]);

        $this->fcm->notifyAdminsNewInquiry($inquiry);

        return response()->json($inquiry, 201);
    }

    public function index(): JsonResponse
    {
        return response()->json(
            Inquiry::query()->orderByDesc('created_at')->orderByDesc('id')->get()
        );
    }

    public function updateStatus(Request $request, string $id): JsonResponse
    {
        $inquiry = Inquiry::query()->find($id);
        if (! $inquiry) {
            return response()->json(['message' => 'Inquiry not found'], 404);
        }

        $status = (string) $request->input('status', '');
        if (! in_array($status, ['new', 'reviewed', 'resolved'], true)) {
            return response()->json(['message' => 'Invalid inquiry status'], 400);
        }

        $inquiry->status = $status;
        $inquiry->save();

        return response()->json($inquiry);
    }

    public function destroy(string $id): JsonResponse
    {
        $inquiry = Inquiry::query()->find($id);
        if (! $inquiry) {
            return response()->json(['message' => 'Inquiry not found'], 404);
        }

        $inquiry->delete();

        return response()->json(['message' => 'Inquiry deleted']);
    }
}
