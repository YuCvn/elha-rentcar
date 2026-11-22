<?php

use App\Http\Controllers\Api\RentalApiController;
use App\Http\Controllers\PaymentController;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->name('api.v1.')->middleware('throttle:60,1')->group(function () {
    Route::get('stats', [RentalApiController::class, 'stats'])
        ->middleware([EncryptCookies::class, StartSession::class])
        ->name('stats');
    Route::get('cars', [RentalApiController::class, 'cars'])->name('cars.index');
    Route::get('cars/{car}', [RentalApiController::class, 'showCar'])->name('cars.show');
    Route::post('bookings', [RentalApiController::class, 'storeBooking'])->middleware('throttle:15,1')->name('bookings.store');
    Route::get('bookings/lookup/{bookingCode}', [RentalApiController::class, 'lookupBooking'])->middleware('throttle:20,1')->name('bookings.lookup');

    Route::post('webhooks/midtrans', [PaymentController::class, 'midtransWebhook'])->name('webhooks.midtrans');
    Route::post('webhooks/xendit', [PaymentController::class, 'xenditWebhook'])->name('webhooks.xendit');
});
