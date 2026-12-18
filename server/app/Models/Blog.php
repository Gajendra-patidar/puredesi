<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;

class Blog extends Model
{
    use SerializesApiAttributes;

    protected $fillable = [
        'slug',
        'title',
        'category',
        'author',
        'read_time',
        'image',
        'excerpt',
        'content',
        'tags',
        'is_active',
        'published_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'tags' => 'array',
            'is_active' => 'boolean',
            'published_at' => 'datetime',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return array_merge($this->apiBaseAttributes(), [
            'id' => $this->slug,
            'slug' => $this->slug,
            'title' => $this->title,
            'category' => $this->category ?? 'Ayurveda & Wellness',
            'author' => $this->author ?? 'Pure Desi Editorial',
            'readTime' => $this->read_time ?? '4 min read',
            'image' => $this->image ?? '/images/a2-gir-ghee.jpg',
            'excerpt' => $this->excerpt,
            'content' => $this->content,
            'tags' => $this->tags ?? [],
            'isActive' => (bool) $this->is_active,
            'publishedAt' => ($this->published_at ?? $this->created_at)?->toISOString(),
        ]);
    }
}
