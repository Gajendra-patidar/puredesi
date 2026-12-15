<?php

return [
    'paths' => ['api/*', 'uploads/*'],
    'allowed_methods' => ['*'],
    'allowed_origins' => array_values(array_unique(array_filter([
        env('CLIENT_URL', 'https://pure-desi.com'),
        'https://pure-desi.com',
        'https://www.pure-desi.com',
        'http://localhost:5173',
        'http://127.0.0.1:5173',
    ]))),
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['*'],
    'exposed_headers' => [],
    'max_age' => 0,
    'supports_credentials' => true,
];
