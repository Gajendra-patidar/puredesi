<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Recipe;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class RecipeController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Recipe::query()->orderBy('created_at', 'asc')->orderBy('id', 'asc');

        if ($request->query('all') !== 'true') {
            $query->where('is_active', true);
        }

        return response()->json($query->get());
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->all();

        if (empty($data['title']) || empty($data['benefit'])) {
            return response()->json(['message' => 'Title and benefit are required'], 400);
        }

        $code = trim((string) ($data['id'] ?? ''));
        if ($code === '') {
            $code = Str::slug((string) ($data['title'] ?? 'recipe')) ?: 'recipe';
        }

        if (Recipe::query()->where('code', $code)->exists()) {
            $code .= '-' . substr((string) time(), -4);
        }

        $recipe = Recipe::create([
            'code' => $code,
            'title' => trim((string) $data['title']),
            'time' => (string) ($data['time'] ?? '5 mins'),
            'dosha' => (string) ($data['dosha'] ?? 'Balances Vata & Pitta'),
            'image' => (string) ($data['image'] ?? '/images/a2-gir-ghee.jpg'),
            'benefit' => (string) $data['benefit'],
            'steps' => $data['steps'] ?? [],
            'is_active' => array_key_exists('isActive', $data) ? (bool) $data['isActive'] : true,
        ]);

        return response()->json($recipe, 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $recipe = Recipe::query()->find($id);

        if (! $recipe) {
            return response()->json(['message' => 'Recipe not found'], 404);
        }

        $map = [
            'id' => 'code',
            'title' => 'title',
            'time' => 'time',
            'dosha' => 'dosha',
            'image' => 'image',
            'benefit' => 'benefit',
            'steps' => 'steps',
            'isActive' => 'is_active',
        ];

        foreach ($map as $inputKey => $column) {
            if ($request->has($inputKey)) {
                $recipe->{$column} = $request->input($inputKey);
            }
        }

        $recipe->save();

        return response()->json($recipe);
    }

    public function destroy(string $id): JsonResponse
    {
        $recipe = Recipe::query()->find($id);

        if (! $recipe) {
            return response()->json(['message' => 'Recipe not found'], 404);
        }

        $recipe->delete();

        return response()->json(['message' => 'Recipe deleted']);
    }
}
