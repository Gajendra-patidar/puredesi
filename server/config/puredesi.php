<?php

return [
    'jwt_secret' => env('JWT_SECRET', env('APP_KEY', 'puredesi_super_secret_jwt_key_change_in_prod')),
    'jwt_ttl_seconds' => (int) env('JWT_TTL_SECONDS', 60 * 60 * 24 * 7),
    'client_url' => env('CLIENT_URL', 'http://localhost:5173'),

    'admin' => [
        'email' => env('ADMIN_EMAIL', 'admin@puredesi.in'),
        'password' => env('ADMIN_PASSWORD', 'PureDesi@2026'),
    ],

    'razorpay' => [
        'key_id' => env('RAZORPAY_KEY_ID', 'rzp_test_placeholder'),
        'key_secret' => env('RAZORPAY_KEY_SECRET', 'rzp_secret_placeholder'),
    ],

    'shiprocket' => [
        'email' => env('SHIPROCKET_EMAIL', ''),
        'password' => env('SHIPROCKET_PASSWORD', ''),
        'pickup_location' => env('SHIPROCKET_PICKUP_LOCATION', 'Primary'),
    ],

    'firebase' => [
        'project_id' => env('FIREBASE_PROJECT_ID', 'puredesi-19946'),
        'credentials_path' => env('FIREBASE_CREDENTIALS_PATH', storage_path('app/firebase-service-account.json')),
        'service_account_json' => env('FIREBASE_SERVICE_ACCOUNT_JSON', ''),
        'vapid_key' => env('FIREBASE_VAPID_KEY', ''),
    ],
];
