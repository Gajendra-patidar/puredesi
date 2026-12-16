<?php

use App\Models\Blog;
use App\Models\Product;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;
use Illuminate\View\Middleware\ShareErrorsFromSession;

// Dynamic XML Sitemap for SEO (includes active product and blog slugs from DB)
Route::get('/sitemap.xml', function () {
    $baseUrl = rtrim((string) config('app.url', 'https://pure-desi.com'), '/');
    $staticPaths = [
        ['loc' => '/', 'changefreq' => 'daily', 'priority' => '1.0'],
        ['loc' => '/shop', 'changefreq' => 'daily', 'priority' => '0.9'],
        ['loc' => '/our-story', 'changefreq' => 'monthly', 'priority' => '0.8'],
        ['loc' => '/recipes', 'changefreq' => 'weekly', 'priority' => '0.8'],
        ['loc' => '/blog', 'changefreq' => 'daily', 'priority' => '0.9'],
        ['loc' => '/lab-reports', 'changefreq' => 'monthly', 'priority' => '0.8'],
        ['loc' => '/reviews', 'changefreq' => 'daily', 'priority' => '0.8'],
        ['loc' => '/track-order', 'changefreq' => 'monthly', 'priority' => '0.6'],
        ['loc' => '/contact', 'changefreq' => 'monthly', 'priority' => '0.7'],
    ];

    $productUrls = [];
    try {
        $products = Product::query()->where('is_active', true)->get(['slug', 'updated_at']);
        foreach ($products as $product) {
            $productUrls[] = [
                'loc' => '/product/' . $product->slug,
                'lastmod' => $product->updated_at?->toAtomString(),
                'changefreq' => 'weekly',
                'priority' => '0.9',
            ];
        }
    } catch (\Throwable) {
        foreach (['a2-gir-cow-bilona-ghee', 'lakadong-haldi-a2-ghee', 'brahmi-ashwagandha-a2-ghee'] as $slug) {
            $productUrls[] = ['loc' => '/product/' . $slug, 'changefreq' => 'weekly', 'priority' => '0.9'];
        }
    }

    $blogUrls = [];
    try {
        $blogs = Blog::query()->where('is_active', true)->get(['slug', 'updated_at']);
        foreach ($blogs as $blog) {
            $blogUrls[] = [
                'loc' => '/blog/' . $blog->slug,
                'lastmod' => $blog->updated_at?->toAtomString(),
                'changefreq' => 'weekly',
                'priority' => '0.8',
            ];
        }
    } catch (\Throwable) {
        // Blogs table not migrated yet
    }

    $urls = array_merge($staticPaths, $productUrls, $blogUrls);
    $xml = '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
    $xml .= '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
    foreach ($urls as $u) {
        $loc = htmlspecialchars($baseUrl . $u['loc'], ENT_XML1);
        $xml .= "  <url>\n";
        $xml .= "    <loc>{$loc}</loc>\n";
        if (! empty($u['lastmod'])) {
            $xml .= "    <lastmod>{$u['lastmod']}</lastmod>\n";
        }
        $xml .= "    <changefreq>{$u['changefreq']}</changefreq>\n";
        $xml .= "    <priority>{$u['priority']}</priority>\n";
        $xml .= "  </url>\n";
    }
    $xml .= '</urlset>';

    return response($xml, 200, ['Content-Type' => 'application/xml; charset=utf-8']);
})->withoutMiddleware([
    EncryptCookies::class,
    AddQueuedCookiesToResponse::class,
    StartSession::class,
    ShareErrorsFromSession::class,
    PreventRequestForgery::class,
]);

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

        $headers = ['Content-Type' => $mime];
        if (str_starts_with((string) $relativePath, 'assets/')) {
            $headers['Cache-Control'] = 'public, max-age=31536000, immutable';
        }

        return response()->file($candidate, $headers);
    };

    if ($fileResponse = $serveStaticFrom(base_path('../dist'), $any)) {
        return $fileResponse;
    }

    if ($fileResponse = $serveStaticFrom(base_path('../public'), $any)) {
        return $fileResponse;
    }

    // Never return index.html for missing JS/CSS/asset requests (avoids strict MIME errors)
    if ($any !== null && (str_starts_with($any, 'assets/') || preg_match('/\.(?:js|mjs|css|map|woff2?|png|jpg|jpeg|webp|svg|ico)$/i', $any))) {
        return response('Asset not found', 404);
    }

    $noCacheHeaders = [
        'Content-Type' => 'text/html; charset=utf-8',
        'Cache-Control' => 'no-store, no-cache, must-revalidate, max-age=0',
        'Pragma' => 'no-cache',
        'Expires' => '0',
        'Surrogate-Control' => 'no-store',
        'X-LiteSpeed-Cache-Control' => 'no-cache',
    ];

    $distIndex = base_path('../dist/index.html');
    if (is_file($distIndex)) {
        return response()->file($distIndex, $noCacheHeaders);
    }

    $publicIndex = public_path('index.html');
    if (is_file($publicIndex)) {
        return response()->file($publicIndex, $noCacheHeaders);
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
