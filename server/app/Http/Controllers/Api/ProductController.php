<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ProductController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Product::query()->orderBy('created_at', 'asc')->orderBy('id', 'asc');

        if ($request->query('all') !== 'true') {
            $query->where('is_active', true);
        }

        $category = $request->query('category');
        if (is_string($category) && $category !== '' && $category !== 'All') {
            $query->where('category', $category);
        }

        return response()
            ->json($query->get())
            ->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    }

    public function show(string $slug): JsonResponse
    {
        $product = Product::query()->where('slug', $slug)->first();

        if (! $product) {
            return response()->json(['message' => 'Product not found'], 404);
        }

        return response()
            ->json($product)
            ->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->all();

        if (empty($data['name']) || empty($data['category']) || empty($data['shortDesc']) || empty($data['description']) || empty($data['image']) || ! is_array($data['variants'] ?? null)) {
            return response()->json(['message' => 'Missing required product fields'], 400);
        }

        $code = trim((string) ($data['id'] ?? ''));
        if ($code === '') {
            $code = Str::slug((string) ($data['name'] ?? 'product')) ?: 'product';
        }
        $slug = trim((string) ($data['slug'] ?? '')) ?: $code;

        if (Product::query()->where('code', $code)->orWhere('slug', $slug)->exists()) {
            $suffix = '-' . substr((string) time(), -4);
            $code .= $suffix;
            $slug .= $suffix;
        }

        $product = Product::create([
            'code' => $code,
            'slug' => $slug,
            'name' => trim((string) $data['name']),
            'hindi_tag' => (string) ($data['hindiTag'] ?? ''),
            'category' => (string) $data['category'],
            'badge' => (string) ($data['badge'] ?? 'Pure Bilona'),
            'rating' => isset($data['rating']) ? (float) $data['rating'] : 4.9,
            'reviews' => isset($data['reviews']) ? (int) $data['reviews'] : 0,
            'short_desc' => (string) $data['shortDesc'],
            'description' => (string) $data['description'],
            'image' => (string) $data['image'],
            'variants' => $data['variants'],
            'highlights' => $data['highlights'] ?? [],
            'batch_no' => (string) ($data['batchNo'] ?? 'PD-2612'),
            'smoke_point' => (string) ($data['smokePoint'] ?? '250°C'),
            'nutrition' => $data['nutrition'] ?? [],
            'is_active' => array_key_exists('isActive', $data) ? (bool) $data['isActive'] : true,
        ]);

        return response()->json($product, 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $product = Product::query()->find($id);

        if (! $product) {
            return response()->json(['message' => 'Product not found'], 404);
        }

        $map = [
            'id' => 'code',
            'slug' => 'slug',
            'name' => 'name',
            'hindiTag' => 'hindi_tag',
            'category' => 'category',
            'badge' => 'badge',
            'rating' => 'rating',
            'reviews' => 'reviews',
            'shortDesc' => 'short_desc',
            'description' => 'description',
            'image' => 'image',
            'variants' => 'variants',
            'highlights' => 'highlights',
            'batchNo' => 'batch_no',
            'smokePoint' => 'smoke_point',
            'nutrition' => 'nutrition',
            'isActive' => 'is_active',
        ];

        foreach ($map as $inputKey => $column) {
            if ($request->has($inputKey)) {
                $product->{$column} = $request->input($inputKey);
            }
        }

        $product->save();

        return response()->json($product);
    }

    public function destroy(string $id): JsonResponse
    {
        $product = Product::query()->find($id);

        if (! $product) {
            return response()->json(['message' => 'Product not found'], 404);
        }

        $product->delete();

        return response()->json(['message' => 'Product deleted']);
    }
}
