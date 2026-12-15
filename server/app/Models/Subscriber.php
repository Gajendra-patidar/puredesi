<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;

class Subscriber extends Model
{
    use SerializesApiAttributes;

    protected $fillable = [
        'email',
        'source',
    ];

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return array_merge($this->apiBaseAttributes(), [
            'email' => $this->email,
            'source' => $this->source ?? 'footer',
        ]);
    }
}
