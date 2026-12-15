<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;

class Recipe extends Model
{
    use SerializesApiAttributes;

    protected $fillable = [
        'code',
        'title',
        'time',
        'dosha',
        'image',
        'benefit',
        'steps',
        'is_active',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'steps' => 'array',
            'is_active' => 'boolean',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return array_merge($this->apiBaseAttributes(), [
            'id' => $this->code,
            'title' => $this->title,
            'time' => $this->time ?? '5 mins',
            'dosha' => $this->dosha ?? 'Balances Vata & Pitta',
            'image' => $this->image ?? '/images/a2-gir-ghee.jpg',
            'benefit' => $this->benefit,
            'steps' => $this->steps ?? [],
            'isActive' => (bool) $this->is_active,
        ]);
    }
}
