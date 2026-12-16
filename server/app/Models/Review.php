<?php

namespace App\Models;

use App\Models\Concerns\SerializesApiAttributes;
use Illuminate\Database\Eloquent\Model;

class Review extends Model
{
    use SerializesApiAttributes;

    protected $fillable = [
        'order_id',
        'order_number',
        'product_id',
        'product_code',
        'product_name',
        'customer_name',
        'customer_email',
        'city',
        'rating',
        'title',
        'comment',
        'is_verified_purchase',
        'is_approved',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'order_id' => 'integer',
            'product_id' => 'integer',
            'rating' => 'integer',
            'is_verified_purchase' => 'boolean',
            'is_approved' => 'boolean',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return array_merge($this->apiBaseAttributes(), [
            'orderId' => $this->order_id,
            'orderNumber' => $this->order_number,
            'productId' => $this->product_id,
            'productCode' => $this->product_code,
            'productName' => $this->product_name,
            'customerName' => $this->customer_name,
            'city' => $this->city,
            'rating' => (int) $this->rating,
            'title' => $this->title,
            'comment' => $this->comment,
            'isVerifiedPurchase' => (bool) $this->is_verified_purchase,
            'isApproved' => (bool) $this->is_approved,
        ]);
    }
}
