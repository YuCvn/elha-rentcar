<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Mode Gateway Pembayaran Aktif
    |--------------------------------------------------------------------------
    | Pilihan: "manual" (Transfer Bank / QRIS Resmi Elha + Verifikasi Bukti),
    |          "midtrans" (Midtrans Snap API), atau "xendit" (Xendit Invoice API).
    */
    'gateway' => env('PAYMENT_GATEWAY', 'manual'),

    /*
    |--------------------------------------------------------------------------
    | Batas Waktu Hold & DP Default
    |--------------------------------------------------------------------------
    */
    'hold_minutes' => (int) env('PAYMENT_HOLD_MINUTES', 120),
    'dp_percentage' => (int) env('PAYMENT_DP_PERCENTAGE', 50),
    'whatsapp_cs' => env('PAYMENT_WHATSAPP_CS', '6282115332233'),

    /*
    |--------------------------------------------------------------------------
    | Daftar Rekening Transfer Bank Resmi Elha Rent Car Subang
    |--------------------------------------------------------------------------
    */
    'bank_accounts' => [
        [
            'bank' => 'BCA',
            'account_number' => env('PAYMENT_BCA_NUMBER', '084-882-9100'),
            'account_holder' => env('PAYMENT_BCA_HOLDER', 'PT Elha Jasa Transportasi (H. Elha)'),
            'branch' => 'KCP Subang',
        ],
        [
            'bank' => 'BRI',
            'account_number' => env('PAYMENT_BRI_NUMBER', '0123-01-045821-50-7'),
            'account_holder' => env('PAYMENT_BRI_HOLDER', 'Elha Rent Car Subang'),
            'branch' => 'KC Subang',
        ],
        [
            'bank' => 'Mandiri',
            'account_number' => env('PAYMENT_MANDIRI_NUMBER', '132-00-1988421-4'),
            'account_holder' => env('PAYMENT_MANDIRI_HOLDER', 'Elha Rent Car Subang'),
            'branch' => 'KCP Subang Otista',
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Konfigurasi QRIS Resmi
    |--------------------------------------------------------------------------
    */
    'qris' => [
        'merchant_name' => env('PAYMENT_QRIS_MERCHANT', 'ELHA RENT CAR SUBANG'),
        'nmid' => env('PAYMENT_QRIS_NMID', 'ID1026118842901'),
        'image_url' => env('PAYMENT_QRIS_IMAGE_URL', ''),
    ],

    /*
    |--------------------------------------------------------------------------
    | Integrasi Midtrans Snap & Webhook
    |--------------------------------------------------------------------------
    */
    'midtrans' => [
        'server_key' => env('MIDTRANS_SERVER_KEY', ''),
        'client_key' => env('MIDTRANS_CLIENT_KEY', ''),
        'is_production' => (bool) env('MIDTRANS_IS_PRODUCTION', false),
    ],

    /*
    |--------------------------------------------------------------------------
    | Integrasi Xendit Invoices v2 & Webhook
    |--------------------------------------------------------------------------
    */
    'xendit' => [
        'secret_key' => env('XENDIT_SECRET_KEY', ''),
        'webhook_token' => env('XENDIT_WEBHOOK_TOKEN', ''),
    ],
];
