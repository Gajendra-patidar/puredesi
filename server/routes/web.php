<?php

use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;
use Illuminate\View\Middleware\ShareErrorsFromSession;

// Serve Vite production assets (from ../dist or ../public) and SPA fallback without DB session overhead
Route::get('/{any?}', function (?string $any = null) {
    $serveStaticFrom = static function (string $rootDir, ?string $relativePath) {
        if ($relativePath === null || $relativePath === '') {
            return null;
        }
        $root = realpath($rootDir);
        if ($root === false || ! is_dir($root)) {
            return null;
        }
        $candidate = realpath($root . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $relativePath));
        if ($candidate === false || ! str_starts_with($candidate, $root . DIRECTORY_SEPARATOR) || ! is_file($candidate)) {
            return null;
        }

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
    };

    if ($fileResponse = $serveStaticFrom(base_path('../dist'), $any)) {
        return $fileResponse;
    }

    if ($fileResponse = $serveStaticFrom(base_path('../public'), $any)) {
        return $fileResponse;
    }

    $publicIndex = public_path('index.html');
    if (is_file($publicIndex)) {
        return response()->file($publicIndex, ['Content-Type' => 'text/html; charset=utf-8']);
    }

    $distIndex = base_path('../dist/index.html');
    if (is_file($distIndex)) {
        return response()->file($distIndex, ['Content-Type' => 'text/html; charset=utf-8']);
    }

    return response()->json([
        'ok' => true,
        'service' => 'Pure Desi Laravel API',
        'message' => 'API is running. Start the Vite dev server in the project root or run npm run build.',
    ]);
})
    ->withoutMiddleware([
        EncryptCookies::class,
        AddQueuedCookiesToResponse::class,
        StartSession::class,
        ShareErrorsFromSession::class,
        PreventRequestForgery::class,
    ])
    ->where('any', '^(?!api(?:/|$)|uploads(?:/|$)|up(?:/|$)).*$');
