<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Blog;
use App\Services\StoreCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class BlogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        if (! Schema::hasTable('blogs')) {
            return response()->json([])->header('Cache-Control', 'no-store, no-cache, must-revalidate');
        }

        if ($request->query('all') === 'true') {
            $blogs = Blog::query()
                ->orderByDesc('published_at')
                ->orderByDesc('id')
                ->get();

            return response()->json($blogs)->header('Cache-Control', 'no-store, no-cache, must-revalidate');
        }

        $blogs = StoreCache::rememberBlogKey('puredesi_blogs_active_v1', 1800, function (): array {
            return Blog::query()
                ->where('is_active', true)
                ->orderByDesc('published_at')
                ->orderByDesc('id')
                ->get()
                ->toArray();
        });

        return response()->json($blogs)->header('Cache-Control', 'no-store, no-cache, must-revalidate');
    }

    public function show(string $slug): JsonResponse
    {
        if (! Schema::hasTable('blogs')) {
            return response()->json(['message' => 'Blog post not found'], 404);
        }

        $cleanSlug = trim($slug);
        $blog = StoreCache::rememberBlogKey("puredesi_blog_slug_{$cleanSlug}_v1", 1800, function () use ($cleanSlug): ?array {
            $row = Blog::query()
                ->where('slug', $cleanSlug)
                ->where('is_active', true)
                ->first();

            return $row ? $row->toArray() : null;
        });

        if (! $blog) {
            return response()->json(['message' => 'Blog post not found'], 404);
        }

        return response()->json($blog)->header('Cache-Control', 'no-store, no-cache, must-revalidate');
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->all();

        $title = trim((string) ($data['title'] ?? ''));
        $excerpt = trim((string) ($data['excerpt'] ?? ''));
        $content = trim((string) ($data['content'] ?? ''));

        if ($title === '' || $excerpt === '' || $content === '') {
            return response()->json(['message' => 'Title, excerpt, and article content are required'], 400);
        }

        $slug = trim((string) ($data['slug'] ?? ''));
        $slug = Str::slug($slug !== '' ? $slug : $title) ?: ('blog-' . time());

        if (Blog::query()->where('slug', $slug)->exists()) {
            $slug .= '-' . substr((string) time(), -4);
        }

        $tags = $data['tags'] ?? [];
        if (is_string($tags)) {
            $tags = array_values(array_filter(array_map('trim', explode(',', $tags))));
        }

        $blog = Blog::create([
            'slug' => $slug,
            'title' => $title,
            'category' => trim((string) ($data['category'] ?? '')) ?: 'Ayurveda & Wellness',
            'author' => trim((string) ($data['author'] ?? '')) ?: 'Pure Desi Editorial',
            'read_time' => trim((string) ($data['readTime'] ?? '')) ?: '4 min read',
            'image' => trim((string) ($data['image'] ?? '')) ?: '/images/a2-gir-ghee.jpg',
            'excerpt' => $excerpt,
            'content' => $content,
            'tags' => is_array($tags) ? $tags : [],
            'is_active' => array_key_exists('isActive', $data) ? (bool) $data['isActive'] : true,
            'published_at' => ! empty($data['publishedAt']) ? $data['publishedAt'] : now(),
        ]);

        StoreCache::forgetBlogs();

        return response()->json($blog, 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $blog = Blog::query()->find($id);
        if (! $blog) {
            return response()->json(['message' => 'Blog post not found'], 404);
        }

        $map = [
            'title' => 'title',
            'category' => 'category',
            'author' => 'author',
            'readTime' => 'read_time',
            'image' => 'image',
            'excerpt' => 'excerpt',
            'content' => 'content',
            'isActive' => 'is_active',
        ];

        foreach ($map as $inputKey => $column) {
            if ($request->has($inputKey)) {
                $blog->{$column} = $request->input($inputKey);
            }
        }

        if ($request->has('slug')) {
            $newSlug = Str::slug((string) $request->input('slug'));
            if ($newSlug !== '' && $newSlug !== $blog->slug) {
                $exists = Blog::query()->where('slug', $newSlug)->where('id', '!=', $blog->id)->exists();
                $blog->slug = $exists ? ($newSlug . '-' . $blog->id) : $newSlug;
            }
        }

        if ($request->has('tags')) {
            $tags = $request->input('tags');
            if (is_string($tags)) {
                $tags = array_values(array_filter(array_map('trim', explode(',', $tags))));
            }
            $blog->tags = is_array($tags) ? $tags : [];
        }

        $blog->save();
        StoreCache::forgetBlogs();

        return response()->json($blog);
    }

    public function destroy(string $id): JsonResponse
    {
        $blog = Blog::query()->find($id);
        if (! $blog) {
            return response()->json(['message' => 'Blog post not found'], 404);
        }

        $blog->delete();
        StoreCache::forgetBlogs();

        return response()->json(['message' => 'Blog post deleted']);
    }
}
