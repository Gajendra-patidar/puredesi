<?php

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;

// Serve Vite production assets (either copied into public/ or built at ../dist/) and SPA fallback
Route::get('/{any?}', function (?string $any = null) {
    $publicIndex = public_path('index.html');
    if (is_file($publicIndex)) {
        return response()->file($publicIndex, ['Content-Type' => 'text/html; charset=utf-8']);
    }

    $distRoot = realpath(base_path('../dist'));

    if ($distRoot !== false && is_dir($distRoot)) {
        if ($any !== null && $any !== '') {
            $candidate = realpath($distRoot . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $any));
            if ($candidate !== false && str_starts_with($candidate, $distRoot . DIRECTORY_SEPARATOR) && is_file($candidate)) {
                $mime = match (strtolower(pathinfo($candidate, PATHINFO_EXTENSION))) {
                    'js', 'mjs' => 'application/javascript; charset=utf-8',
                    'css' => 'text/css; charset=utf-8',
                    'svg' => 'image/svg+xml',
                    'png' => 'image/png',
                    'jpg', 'jpeg' => 'image/jpeg',
                    'webp' => 'image/webp',
                    'gif' => 'image/gif',
                    'json' => 'application/json',
                    'woff2' => 'font/woff2',
                    'woff' => 'font/woff',
                    default => File::mimeType($candidate) ?: 'application/octet-stream',
                };

                return response()->file($candidate, ['Content-Type' => $mime]);
            }
        }

        $indexFile = $distRoot . DIRECTORY_SEPARATOR . 'index.html';
        if (is_file($indexFile)) {
            return response()->file($indexFile, ['Content-Type' => 'text/html; charset=utf-8']);
        }
    }

    return response()->json([
        'ok' => true,
        'service' => 'Pure Desi Laravel API',
        'message' => 'API is running. Start the Vite dev server in the project root or run npm run build.',
    ]);
})->where('any', '^(?!api(?:/|$)|uploads(?:/|$)|up(?:/|$)).*$');
