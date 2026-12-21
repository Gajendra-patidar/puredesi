<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    use SerializesApiAttributes;

    protected $fillable = [
        'code',
        'slug',
        'name',
        'hindi_tag',
        'category',
        'badge',
        'rating',
        'reviews',
        'short_desc',
        'description',
        'image',
        'images',
        'variants',
        'highlights',
        'batch_no',
        'smoke_point',
        'nutrition',
        'is_active',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'rating' => 'float',
            'reviews' => 'integer',
            'images' => 'array',
            'variants' => 'array',
            'highlights' => 'array',
            'nutrition' => 'array',
            'is_active' => 'boolean',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        $nutrition = $this->nutrition;

        $gallery = [];
        if (is_array($this->images)) {
            foreach ($this->images as $img) {
                $url = is_string($img) ? trim($img) : '';
                if ($url !== '' && ! in_array($url, $gallery, true)) {
                    $gallery[] = $url;
                }
            }
        }
        $primaryImage = trim((string) ($this->image ?? ''));
        if ($primaryImage !== '' && ! in_array($primaryImage, $gallery, true)) {
            array_unshift($gallery, $primaryImage);
        }

        return array_merge($this->apiBaseAttributes(), [
            'id' => $this->code,
            'slug' => $this->slug,
            'name' => $this->name,
            'hindiTag' => $this->hindi_tag ?? '',
            'category' => $this->category,
            'badge' => $this->badge ?? 'Pure Bilona',
            'rating' => (float) ($this->rating ?? 4.9),
            'reviews' => (int) ($this->reviews ?? 0),
            'shortDesc' => $this->short_desc,
            'description' => $this->description,
            'image' => $this->image,
            'images' => $gallery,
            'variants' => $this->variants ?? [],
            'highlights' => $this->highlights ?? [],
            'batchNo' => $this->batch_no ?? 'PD-2612',
            'smokePoint' => $this->smoke_point ?? '250°C',
            'nutrition' => empty($nutrition) ? new \stdClass() : $nutrition,
            'isActive' => (bool) $this->is_active,
        ]);
    }
}
