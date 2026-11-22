<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DriverController;
use App\Http\Controllers\GuestController;
use App\Http\Controllers\MarketingController;
use App\Http\Controllers\OwnerController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\ScheduleController;
use App\Http\Middleware\PreventAuthenticatedCaching;
use Illuminate\Support\Facades\Route;

// =========================================================================
// 1. GUEST CONTROLLER & PUBLIC PAYMENT INSTRUCTIONS
// =========================================================================
Route::get('/', [GuestController::class, 'welcome'])->name('home');
Route::post('/bookings/public', [GuestController::class, 'storeBooking'])->middleware('throttle:15,1')->name('public.bookings.store');
Route::get('/bookings/payment/{bookingCode}', [PaymentController::class, 'showInstructions'])
    ->middleware('throttle:30,1')
    ->name('public.bookings.payment');
Route::post('/bookings/payment/{bookingCode}/proof', [PaymentController::class, 'uploadProof'])
    ->middleware('throttle:10,1')
    ->name('public.bookings.payment.proof');
Route::post('/bookings/payment/{bookingCode}/gateway-checkout', [PaymentController::class, 'createGatewayCheckout'])
    ->middleware('throttle:10,1')
    ->name('public.bookings.payment.checkout');
Route::post('/switch-role', [GuestController::class, 'switchRole'])->name('switch.role');

Route::middleware(['auth', 'verified', PreventAuthenticatedCaching::class])->group(function () {
    // Hub Utama Dashboard, Kalender Armada, Sopir & Pesanan (Didelegasikan sesuai Role Pengguna)
    Route::middleware('role:owner,admin,marketing')->group(function () {
        Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');
        Route::get('bookings', [DashboardController::class, 'bookings'])->name('bookings.index');
        Route::get('fleet', [DashboardController::class, 'fleet'])->name('fleet.index');
        Route::get('schedule', [ScheduleController::class, 'index'])->name('schedule.index');
        Route::get('drivers', [DriverController::class, 'index'])->name('drivers.index');
        Route::get('bookings/{booking}/documents/{type}', [MarketingController::class, 'showDocument'])->name('bookings.documents.show');
        Route::get('bookings/{booking}/print/{docType}', [AdminController::class, 'printDocument'])->name('bookings.print.document');
    });

    // =====================================================================
    // 2. MARKETING & ADMIN WORKFLOW (Verifikasi Dokumen & Input Manual)
    // =====================================================================
    Route::middleware('role:marketing,admin')->group(function () {
        Route::post('bookings/{booking}/marketing-verify', [MarketingController::class, 'verifyBooking'])->name('bookings.marketing.verify');
        Route::post('bookings', [AdminController::class, 'storeBooking'])->name('bookings.store');
    });

    // =====================================================================
    // 3. ADMIN CONTROLLER (Konfirmasi Pesanan, BAST, Sopir, Status & Armada)
    // =====================================================================
    Route::middleware('role:admin')->group(function () {
        Route::patch('bookings/{booking}/admin-confirm', [AdminController::class, 'confirmBooking'])->name('bookings.admin.confirm');
        Route::patch('bookings/{booking}/status', [AdminController::class, 'updateBookingStatus'])->name('bookings.status');
        Route::post('bookings/{booking}/bast', [AdminController::class, 'saveBast'])->name('bookings.admin.bast');
        Route::patch('bookings/{booking}/assign-driver', [AdminController::class, 'assignDriver'])->name('bookings.admin.assign-driver');
        Route::patch('bookings/{booking}/driver-commission-paid', [DriverController::class, 'markCommissionPaid'])->name('bookings.admin.driver-commission-paid');
        Route::delete('bookings/{booking}', [AdminController::class, 'destroyBooking'])->name('bookings.destroy');

        Route::post('drivers', [DriverController::class, 'store'])->name('drivers.store');
        Route::put('drivers/{driver}', [DriverController::class, 'update'])->name('drivers.update');
        Route::delete('drivers/{driver}', [DriverController::class, 'destroy'])->name('drivers.destroy');
        Route::post('drivers/{driverId}/restore', [DriverController::class, 'restore'])
            ->whereNumber('driverId')
            ->name('drivers.restore');

        Route::post('fleet', [AdminController::class, 'storeCar'])->name('fleet.store');
        Route::put('fleet/{car}', [AdminController::class, 'updateCar'])->name('fleet.update');
        Route::patch('fleet/{car}/status', [AdminController::class, 'updateCarStatus'])->name('fleet.status');
        Route::delete('fleet/{car}', [AdminController::class, 'destroyCar'])->name('fleet.destroy');
        Route::post('fleet/{carId}/restore', [AdminController::class, 'restoreCar'])
            ->whereNumber('carId')
            ->name('fleet.restore');
    });

    Route::get('android-guide', [AdminController::class, 'androidGuide'])
        ->middleware('role:admin,owner')
        ->name('android.guide');

    // =====================================================================
    // 4. OWNER CONTROLLER (Khusus Owner: Kelola Akun & Download Rekap Bulanan)
    // =====================================================================
    Route::middleware('role:owner')->group(function () {
        Route::get('users', [OwnerController::class, 'users'])->name('users.index');
        Route::post('users', [OwnerController::class, 'storeUser'])->name('users.store');
        Route::patch('users/{user}/role', [OwnerController::class, 'updateUserRole'])->name('users.role');
        Route::delete('users/{user}', [OwnerController::class, 'destroyUser'])->name('users.destroy');
        Route::get('reports/monthly-export', [OwnerController::class, 'exportMonthlyReport'])->name('reports.monthly.export');
    });
});

require __DIR__.'/settings.php';
