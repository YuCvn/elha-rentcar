<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const LEGACY_TO_LOCAL_MAP = [
        'https://www.elha.co.id/img/listmobil/mobil-pajero-dakar-black.jpeg' => '/images/cars/pajero-dakar-black.svg',
        'https://www.elha.co.id/img/listmobil/mobil-fortuner-gr.jpeg' => '/images/cars/fortuner-gr.svg',
        'https://www.elha.co.id/img/listmobil/mobil-innova-reborn-cvt.jpeg' => '/images/cars/innova-reborn-cvt.svg',
        'https://www.elha.co.id/img/listmobil/mobil-all-new-veloz-cvt.jpeg' => '/images/cars/all-new-veloz-cvt.svg',
        'https://www.elha.co.id/img/listmobil/mobil-avanza-all-new-cvt.jpeg' => '/images/cars/avanza-all-new-cvt.svg',
        'https://www.elha.co.id/img/listmobil/mobil-xpander-ultimate-cvt.jpeg' => '/images/cars/xpander-ultimate-cvt.svg',
        'https://www.elha.co.id/img/listmobil/mobil-rush-black-gr-cvt.jpeg' => '/images/cars/rush-black-gr-cvt.svg',
        'https://www.elha.co.id/img/listmobil/mobil-terios-white-cvt.jpeg' => '/images/cars/terios-white-cvt.svg',
        'https://www.elha.co.id/img/listmobil/mobil-yaris-citrus-gr-cvt.jpeg' => '/images/cars/yaris-citrus-gr-cvt.svg',
        'https://www.elha.co.id/img/listmobil/mobil-raize-cvt-red.jpeg' => '/images/cars/raize-cvt-red.svg',
        'https://www.elha.co.id/img/listmobil/mobil-brio-yellow-cvt.jpeg' => '/images/cars/brio-yellow-cvt.svg',
        'https://www.elha.co.id/img/listmobil/mobil-mobilio-grey-mt.jpeg' => '/images/cars/mobilio-grey-mt.svg',
        'https://www.elha.co.id/img/listmobil/mobil-sigra-orange-mt.jpeg' => '/images/cars/sigra-orange-mt.svg',
        'https://www.elha.co.id/img/listmobil/mobil-calya-mt.jpeg' => '/images/cars/calya-mt.svg',
        'https://www.elha.co.id/img/listmobil/mobil--honda-city-cvt.jpeg' => '/images/cars/honda-city-cvt.svg',
    ];

    public function up(): void
    {
        foreach (self::LEGACY_TO_LOCAL_MAP as $legacyUrl => $localPath) {
            DB::table('cars')
                ->where('image_url', $legacyUrl)
                ->update(['image_url' => $localPath]);
        }

        DB::table('cars')
            ->where('image_url', 'like', 'https://www.elha.co.id/img/listmobil/%')
            ->update(['image_url' => '/images/cars/default-car.svg']);
    }

    public function down(): void
    {
        foreach (self::LEGACY_TO_LOCAL_MAP as $legacyUrl => $localPath) {
            DB::table('cars')
                ->where('image_url', $localPath)
                ->update(['image_url' => $legacyUrl]);
        }
    }
};
