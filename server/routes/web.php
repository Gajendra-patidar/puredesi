<?php

use App\Models\Blog;
use App\Models\Product;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Session\Middleware\StartSession;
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

// Serve React SPA via Laravel Vite without DB session overhead
Route::get('/{any?}', function (?string $any = null) {
    // Never return the SPA HTML for missing JS/CSS/asset requests (avoids strict MIME errors)
    if ($any !== null && (str_starts_with($any, 'build/') || str_starts_with($any, 'assets/') || preg_match('/\.(?:js|mjs|css|map|woff2?|png|jpg|jpeg|webp|gif|svg|ico|webmanifest|json)$/i', $any))) {
        return response('Asset not found', 404);
    }

    return response()
        ->view('app')
        ->withHeaders([
            'Content-Type' => 'text/html; charset=utf-8',
            'Cache-Control' => 'no-store, no-cache, must-revalidate, max-age=0',
            'Pragma' => 'no-cache',
            'Expires' => '0',
            'Surrogate-Control' => 'no-store',
            'X-LiteSpeed-Cache-Control' => 'no-cache',
        ]);
})
    ->withoutMiddleware([
        EncryptCookies::class,
        AddQueuedCookiesToResponse::class,
        StartSession::class,
        ShareErrorsFromSession::class,
        PreventRequestForgery::class,
    ])
    ->where('any', '^(?!api(?:/|$)|uploads(?:/|$)|up(?:/|$)|build(?:/|$)).*$');
