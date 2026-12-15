<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;

class Inquiry extends Model
{
    use SerializesApiAttributes;

    protected $fillable = [
        'name',
        'email',
        'topic',
        'message',
        'status',
    ];

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return array_merge($this->apiBaseAttributes(), [
            'name' => $this->name,
            'email' => $this->email,
            'topic' => $this->topic ?? 'Customer Support',
            'message' => $this->message,
            'status' => $this->status ?? 'new',
        ]);
    }
}
