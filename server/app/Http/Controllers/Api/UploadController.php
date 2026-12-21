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

    private const ALLOWED_FOLDERS = [
        'products',
        'site',
        'bilona',
        'recipes',
        'blogs',
        'branding',
    ];

    public function uploadProductImage(Request $request): JsonResponse
    {
        return $this->handleUpload($request, 'products');
    }

    public function uploadMedia(Request $request): JsonResponse
    {
        $folder = strtolower(trim((string) $request->input('folder', 'site')));
        if (! in_array($folder, self::ALLOWED_FOLDERS, true)) {
            $folder = 'site';
        }

        if ($request->hasFile('images')) {
            $files = $request->file('images');
            if (! is_array($files)) {
                $files = [$files];
            }

            $uploaded = [];
            foreach ($files as $file) {
                $error = $this->validateImageFile($file);
                if ($error !== null) {
                    return response()->json(['message' => $error], 400);
                }
                $uploaded[] = $this->storeImageFile($file, $folder);
            }

            return response()->json([
                'files' => $uploaded,
                'urls' => array_column($uploaded, 'url'),
            ], 201);
        }

        return $this->handleUpload($request, $folder);
    }

    private function handleUpload(Request $request, string $folder): JsonResponse
    {
        if (! $request->hasFile('image')) {
            return response()->json(['message' => 'No image file provided'], 400);
        }

        $file = $request->file('image');
        $error = $this->validateImageFile($file);
        if ($error !== null) {
            return response()->json(['message' => $error], 400);
        }

        return response()->json($this->storeImageFile($file, $folder), 201);
    }

    private function validateImageFile(mixed $file): ?string
    {
        if (! $file || ! $file->isValid()) {
            return 'Image upload failed';
        }

        $mime = (string) $file->getMimeType();
        if (! in_array($mime, self::ALLOWED_MIMES, true)) {
            return 'Only JPG, PNG, WebP, or GIF images are allowed';
        }

        if ($file->getSize() > 10 * 1024 * 1024) {
            return 'Image size must be 10MB or less';
        }

        return null;
    }

    /**
     * @return array{url: string, filename: string}
     */
    private function storeImageFile(mixed $file, string $folder): array
    {
        $ext = strtolower($file->getClientOriginalExtension() ?: 'jpg');
        if (! in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif'], true)) {
            $ext = 'jpg';
        }
        $rawBase = pathinfo($file->getClientOriginalName() ?: $folder, PATHINFO_FILENAME);
        $base = substr(Str::slug($rawBase) ?: $folder, 0, 40);
        $filename = $base . '-' . (int) (microtime(true) * 1000) . '-' . Str::lower(Str::random(4)) . '.' . $ext;

        $uploadDir = public_path("uploads/{$folder}");
        File::ensureDirectoryExists($uploadDir);
        $file->move($uploadDir, $filename);

        return [
            'url' => "/uploads/{$folder}/{$filename}",
            'filename' => $filename,
        ];
    }
}
