<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'shadowfax' => [
        'env' => env('SHADOWFAX_ENV', 'staging'),
        'base_url' => env('SHADOWFAX_BASE_URL', 'https://dale.staging.shadowfax.in/api'),
        'api_token' => env('SHADOWFAX_API_TOKEN', ''),
        'webhook_token' => env('SHADOWFAX_WEBHOOK_TOKEN', ''),
        'timeout' => (int) env('SHADOWFAX_TIMEOUT', 15),
        'pickup' => [
            'type' => env('SHADOWFAX_PICKUP_TYPE', 'seller'),
            'name' => env('SHADOWFAX_PICKUP_NAME', 'Pure Desi'),
            'contact' => env('SHADOWFAX_PICKUP_CONTACT', '9825014321'),
            'address_line_1' => env('SHADOWFAX_PICKUP_ADDRESS', '104 MG Road'),
            'city' => env('SHADOWFAX_PICKUP_CITY', 'Indore'),
            'state' => env('SHADOWFAX_PICKUP_STATE', 'Madhya Pradesh'),
            'pincode' => env('SHADOWFAX_PICKUP_PINCODE', '452001'),
        ],
    ],

];
