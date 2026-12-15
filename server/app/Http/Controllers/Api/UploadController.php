<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;

class UploadController extends Controller
{
    private const ALLOWED_MIMES = [
        'image/jpeg',
        'image/jpg',
        'image/png',
        'image/webp',
        'image/gif',
    ];

    public function uploadProductImage(Request $request): JsonResponse
    {
        if (! $request->hasFile('image')) {
            return response()->json(['message' => 'No image file provided'], 400);
        }

        $file = $request->file('image');
        if (! $file->isValid()) {
            return response()->json(['message' => 'Image upload failed'], 400);
        }

        $mime = (string) $file->getMimeType();
        if (! in_array($mime, self::ALLOWED_MIMES, true)) {
            return response()->json(['message' => 'Only JPG, PNG, WebP, or GIF images are allowed'], 400);
        }

        if ($file->getSize() > 5 * 1024 * 1024) {
            return response()->json(['message' => 'Image size must be 5MB or less'], 400);
        }

        $ext = strtolower($file->getClientOriginalExtension() ?: 'jpg');
        $rawBase = pathinfo($file->getClientOriginalName() ?: 'product', PATHINFO_FILENAME);
        $base = substr(Str::slug($rawBase) ?: 'product', 0, 40);
        $filename = $base . '-' . (int) (microtime(true) * 1000) . '.' . $ext;

        $uploadDir = public_path('uploads/products');
        File::ensureDirectoryExists($uploadDir);
        $file->move($uploadDir, $filename);

        return response()->json([
            'url' => "/uploads/products/{$filename}",
            'filename' => $filename,
        ], 201);
    }
}
