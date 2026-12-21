<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SiteSettings;
use App\Services\StoreCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class SettingsController extends Controller
{
    public function show(): JsonResponse
    {
        $payload = StoreCache::remember('puredesi_site_settings_v1', 1800, function (): array {
            return SiteSettings::getOrCreateDefault()->toArray();
        });

        return response()
            ->json($payload)
            ->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    }

    public function update(Request $request): JsonResponse
    {
        $settings = SiteSettings::getOrCreateDefault();

        $map = [
            'brandName' => 'brand_name',
            'announcementText' => 'announcement_text',
            'freeShippingThreshold' => 'free_shipping_threshold',
            'shippingFee' => 'shipping_fee',
            'categories' => 'categories',
            'hero' => 'hero',
            'marqueeItems' => 'marquee_items',
            'heritageBanner' => 'heritage_banner',
            'bilonaSteps' => 'bilona_steps',
            'labMetrics' => 'lab_metrics',
            'contact' => 'contact',
            'footer' => 'footer',
        ];

        if (Schema::hasColumn('site_settings', 'media')) {
            $map['media'] = 'media';
        }

        foreach ($map as $inputKey => $column) {
            if ($request->has($inputKey)) {
                $settings->{$column} = $request->input($inputKey);
            }
        }

        $settings->save();
        StoreCache::forgetSettings();

        return response()->json($settings->fresh());
    }
}
