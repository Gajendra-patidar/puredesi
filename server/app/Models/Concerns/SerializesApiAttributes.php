<?php

namespace App\Models\Concerns;

trait SerializesApiAttributes
{
    /**
     * Format standard Mongo-compatible identifier and ISO-8601 timestamps.
     *
     * @return array<string, mixed>
     */
    protected function apiBaseAttributes(): array
    {
        return [
            '_id' => (string) $this->getKey(),
            'createdAt' => $this->created_at?->toISOString(),
            'updatedAt' => $this->updated_at?->toISOString(),
        ];
    }
}
