<?php

namespace App\Services;

use Closure;
use Illuminate\Contracts\Cache\Repository;
use Illuminate\Support\Facades\Cache;

/**
 * File-backed cache helper for read-only storefront data.
 *
 * Uses the local filesystem cache store explicitly so cached reads
 * serve zero MySQL connections even if CACHE_STORE=database in .env.
 */
class StoreCache
{
    private const PRODUCT_KEYS_INDEX = 'puredesi_cache_product_keys';
    private const REVIEW_KEYS_INDEX = 'puredesi_cache_review_keys';
    private const BLOG_KEYS_INDEX = 'puredesi_cache_blog_keys';

    public static function store(): Repository
    {
        return Cache::store('file');
    }

    public static function remember(string $key, int $ttlSeconds, Closure $callback): mixed
    {
        try {
            return self::store()->remember($key, now()->addSeconds($ttlSeconds), $callback);
        } catch (\Throwable) {
            return $callback();
        }
    }

    public static function rememberProductKey(string $key, int $ttlSeconds, Closure $callback): mixed
    {
        self::trackKey(self::PRODUCT_KEYS_INDEX, $key);

        return self::remember($key, $ttlSeconds, $callback);
    }

    public static function rememberReviewKey(string $key, int $ttlSeconds, Closure $callback): mixed
    {
        self::trackKey(self::REVIEW_KEYS_INDEX, $key);

        return self::remember($key, $ttlSeconds, $callback);
    }

    public static function rememberBlogKey(string $key, int $ttlSeconds, Closure $callback): mixed
    {
        self::trackKey(self::BLOG_KEYS_INDEX, $key);

        return self::remember($key, $ttlSeconds, $callback);
    }

    public static function forgetSettings(): void
    {
        try {
            self::store()->forget('puredesi_site_settings_v1');
        } catch (\Throwable) {
            // Ignore cache clear failures
        }
    }

    public static function forgetRecipes(): void
    {
        try {
            self::store()->forget('puredesi_recipes_active_v1');
        } catch (\Throwable) {
            // Ignore cache clear failures
        }
    }

    public static function forgetProducts(): void
    {
        self::forgetTrackedKeys(self::PRODUCT_KEYS_INDEX);
    }

    public static function forgetReviews(): void
    {
        self::forgetTrackedKeys(self::REVIEW_KEYS_INDEX);
    }

    public static function forgetBlogs(): void
    {
        self::forgetTrackedKeys(self::BLOG_KEYS_INDEX);
    }

    private static function trackKey(string $indexKey, string $key): void
    {
        try {
            $keys = self::store()->get($indexKey, []);
            if (! is_array($keys)) {
                $keys = [];
            }
            if (! in_array($key, $keys, true)) {
                $keys[] = $key;
                self::store()->put($indexKey, array_slice($keys, -100), now()->addDays(7));
            }
        } catch (\Throwable) {
            // Ignore tracking failures
        }
    }

    private static function forgetTrackedKeys(string $indexKey): void
    {
        try {
            $keys = self::store()->get($indexKey, []);
            if (is_array($keys)) {
                foreach ($keys as $key) {
                    self::store()->forget((string) $key);
                }
            }
            self::store()->forget($indexKey);
        } catch (\Throwable) {
            // Ignore cache clear failures
        }
    }
}
