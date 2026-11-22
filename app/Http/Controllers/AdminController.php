<?php

namespace App\Http\Controllers;

use App\Http\Requests\Rental\SaveBastRequest;
use App\Http\Requests\Rental\SaveCarRequest;
use App\Http\Requests\Rental\StoreInternalBookingRequest;
use App\Models\Booking;
use App\Models\Car;
use App\Models\User;
use App\Services\BookingService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminController extends Controller
{
    public function __construct(
        private readonly BookingService $bookingService,
    ) {}

    /**
     * Save BAST handover/return inspection photos to private local disk and remove stale files.
     */
    private function savePrivateBastPhoto(?UploadedFile $file, string $prefix, ?string $oldPath = null): ?string
    {
        if ($file === null) {
            return null;
        }

        if ($oldPath !== null) {
            Booking::deleteStoredDocumentFile($oldPath);
        }

        $detectedExt = strtolower((string) $file->extension());
        $allowedExtensions = ['jpg', 'jpeg', 'png', 'webp', 'pdf'];
        $ext = in_array($detectedExt, $allowedExtensions, true) ? $detectedExt : 'jpg';
        $filename = $prefix.'_'.now()->format('YmdHis').'_'.Str::random(10).'.'.$ext;

        Storage::disk('local')->putFileAs('bookings', $file, $filename);

        return 'bookings/'.$filename;
    }

    /**
     * Parse comma-separated vehicle features string into a clean array.
     *
     * @param  array<int, string>  $fallback
     * @return array<int, string>
     */
    private function parseCarFeatures(?string $featuresText, array $fallback): array
    {
        if ($featuresText !== null && trim($featuresText) !== '') {
            $parsed = array_values(array_filter(array_map('trim', explode(',', $featuresText))));
            if (count($parsed) > 0) {
                return $parsed;
            }
        }

        return $fallback;
    }

    /**
     * Admin approves verified booking documents and payment to mark booking as confirmed.
     */
    public function confirmBooking(Booking $booking): RedirectResponse
    {
        Gate::authorize('confirm', $booking);

        if ($booking->checkIsLocked()) {
            abort(403, 'Transaksi ini sudah dikonfirmasi Admin dan lunas, tidak dapat diubah lagi.');
        }

        if ($booking->status !== 'waiting_admin') {
            abort(422, 'Hanya pesanan berstatus Menunggu Konfirmasi Admin (waiting_admin) yang dapat dikonfirmasi.');
        }

        if (empty($booking->customer_ktp_number) || empty($booking->customer_sim_number) || empty($booking->customer_kk_number)) {
            abort(422, 'Kelengkapan nomor identitas (NIK KTP, Nomor SIM A, dan Nomor KK) wajib diverifikasi Marketing terlebih dahulu.');
        }

        if (! in_array($booking->payment_status, ['dp', 'paid'], true)) {
            abort(422, 'Pesanan harus berstatus pembayaran DP atau Lunas sebelum dikonfirmasi.');
        }

        $booking->update([
            'status' => 'confirmed',
            'confirmed_by_admin_at' => now(),
        ]);

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Pesanan {$booking->booking_code} ({$booking->customer_name}) berhasil dikonfirmasi oleh Admin!",
        ]);
    }

    /**
     * Admin manages operational transitions (`ongoing`, `completed`, `cancelled`) and payment status.
     */
    public function updateBookingStatus(Request $request, Booking $booking): RedirectResponse
    {
        Gate::authorize('updateStatus', $booking);

        if (in_array($request->input('status'), ['pending', 'waiting_admin'], true)) {
            abort(422, 'Admin tidak dapat mengembalikan status ke Pesanan Baru atau Menunggu Konfirmasi Admin.');
        }

        /** @var array{status?: string|null, payment_status?: string|null} $validated */
        $validated = $request->validate([
            'status' => ['nullable', 'string', Rule::in(['ongoing', 'completed', 'cancelled'])],
            'payment_status' => ['nullable', 'string', Rule::in(['unpaid', 'dp', 'paid', 'refunded'])],
        ]);

        $newStatus = $validated['status'] ?? $booking->status;
        $targetPaymentStatus = $validated['payment_status'] ?? $booking->payment_status;

        if ($newStatus === 'ongoing' && $targetPaymentStatus !== 'paid') {
            abort(422, 'Mobil tidak dapat dijalankan / diserahterimakan karena belum Lunas (status pembayaran masih DP / Belum Bayar). Pembayaran harus dilunasi terlebih dahulu sebelum serah terima unit.');
        }

        if (! empty($validated['status']) && $newStatus === 'ongoing' && ! in_array($booking->status, ['confirmed', 'ongoing'], true)) {
            abort(422, 'Unit mobil hanya dapat dijalankan (ongoing) setelah pesanan berstatus Terkonfirmasi Admin (confirmed).');
        }

        if (! empty($validated['status']) && $newStatus === 'completed' && $booking->status !== 'ongoing') {
            abort(422, 'Pesanan hanya dapat diselesaikan (completed) setelah unit melewati tahap serah terima jalan (ongoing).');
        }

        if ($targetPaymentStatus === 'refunded' && $newStatus !== 'cancelled') {
            abort(422, 'Status pembayaran Refund hanya berlaku untuk pesanan yang dibatalkan (cancelled).');
        }

        if ($booking->checkIsLocked()) {
            if (isset($validated['payment_status']) && $validated['payment_status'] !== 'paid') {
                abort(403, 'Transaksi ini sudah lunas dan dikonfirmasi, status pembayaran tidak dapat diubah.');
            }

            if ($newStatus === 'cancelled') {
                abort(403, 'Transaksi yang sudah dikonfirmasi dan lunas tidak dapat dibatalkan.');
            }

            if ($booking->status === 'completed' && $newStatus !== 'completed') {
                abort(403, 'Transaksi ini sudah selesai (completed) dan tidak dapat diubah statusnya lagi.');
            }
        }

        $car = $booking->car;
        $updateData = [];

        if (! empty($validated['status'])) {
            $previousStatus = $booking->status;
            $updateData['status'] = $newStatus;

            if ($newStatus === 'ongoing' && $car !== null) {
                $car->update(['status' => 'rented']);
            } elseif ($newStatus === 'completed' && $previousStatus === 'ongoing' && $car !== null) {
                $car->update([
                    'status' => 'available',
                    'total_trips' => $car->total_trips + 1,
                ]);
            } elseif ($newStatus === 'cancelled' && $car !== null && $car->status === 'rented') {
                $car->update(['status' => 'available']);
            }
        }

        if (! empty($validated['payment_status'])) {
            $updateData['payment_status'] = $validated['payment_status'];
            if ($validated['payment_status'] === 'paid') {
                $updateData['paid_amount'] = $booking->total_price;
            } elseif ($validated['payment_status'] === 'refunded' || $validated['payment_status'] === 'unpaid') {
                $updateData['paid_amount'] = 0;
            }
        }

        if ($updateData !== []) {
            $booking->update($updateData);
        }

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Pesanan {$booking->booking_code} berhasil diperbarui (Status: {$newStatus}, Pembayaran: {$targetPaymentStatus}).",
        ]);
    }

    /**
     * Save BAST handover/return checklist, deposit, penalties, and optional status transition.
     */
    public function saveBast(SaveBastRequest $request, Booking $booking): RedirectResponse
    {
        if (in_array($booking->status, ['cancelled', 'completed'], true)) {
            abort(422, 'Checklist BAST tidak dapat diubah pada pesanan yang sudah selesai (completed) atau dibatalkan (cancelled).');
        }

        /** @var array{
         *   initial_odometer?: int|null,
         *   final_odometer?: int|null,
         *   initial_fuel_level?: string|null,
         *   final_fuel_level?: string|null,
         *   security_deposit?: int|null,
         *   deposit_status?: string|null,
         *   penalty_fee?: int|null,
         *   penalty_paid?: bool|null,
         *   overtime_hours?: int|null,
         *   handover_notes?: string|null,
         *   damage_notes?: string|null,
         *   target_status?: string|null
         * } $validated
         */
        $validated = $request->validated();

        $initialOdo = array_key_exists('initial_odometer', $validated) && $validated['initial_odometer'] !== null
            ? (int) $validated['initial_odometer']
            : $booking->initial_odometer;

        $finalOdo = array_key_exists('final_odometer', $validated) && $validated['final_odometer'] !== null
            ? (int) $validated['final_odometer']
            : $booking->final_odometer;

        $targetStatus = $validated['target_status'] ?? null;

        if ($targetStatus === 'ongoing') {
            if (! in_array($booking->status, ['confirmed', 'ongoing'], true)) {
                abort(422, 'Serah terima unit (ongoing) hanya dapat dilakukan setelah pesanan berstatus Terkonfirmasi Admin.');
            }
            if ($booking->payment_status !== 'paid') {
                abort(422, 'Unit tidak dapat diserahterimakan sebelum pembayaran Lunas.');
            }
        }

        if ($targetStatus === 'completed' && $booking->status !== 'ongoing') {
            abort(422, 'Pengembalian unit (completed) hanya dapat dilakukan pada pesanan yang sedang berjalan (ongoing).');
        }

        $overtimeHours = isset($validated['overtime_hours']) ? (int) $validated['overtime_hours'] : 0;
        $computedOvertimePenalty = $overtimeHours > 0
            ? $overtimeHours * (int) round($booking->car_price_per_day * 0.10)
            : 0;

        $penaltyFee = array_key_exists('penalty_fee', $validated) && $validated['penalty_fee'] !== null
            ? (int) $validated['penalty_fee']
            : ($computedOvertimePenalty > 0 ? $computedOvertimePenalty : (int) $booking->penalty_fee);

        $newTotalPrice = ($booking->car_price_per_day * $booking->total_days)
            + $booking->driver_fee_total
            + $booking->overtime_fee
            + $penaltyFee;

        $handoverPhotoUrl = $this->savePrivateBastPhoto(
            $request->file('handover_photo'),
            'bast_out',
            $booking->handover_photo_url
        ) ?? $booking->handover_photo_url;

        $returnPhotoUrl = $this->savePrivateBastPhoto(
            $request->file('return_photo'),
            'bast_in',
            $booking->return_photo_url
        ) ?? $booking->return_photo_url;

        $previousStatus = $booking->status;
        $nextStatus = $targetStatus ?? $booking->status;

        $existingPaid = $booking->paid_amount > 0
            ? (int) $booking->paid_amount
            : ($booking->payment_status === 'paid'
                ? (int) $booking->total_price
                : ($booking->payment_status === 'dp' ? $booking->getEffectiveDpAmount() : 0));

        $penaltyPaid = filter_var($validated['penalty_paid'] ?? false, FILTER_VALIDATE_BOOLEAN);

        if ($penaltyPaid) {
            $nextPaidAmount = $newTotalPrice;
            $nextPaymentStatus = 'paid';
        } else {
            $nextPaidAmount = min($newTotalPrice, $existingPaid);
            if ($nextPaidAmount >= $newTotalPrice && $newTotalPrice > 0) {
                $nextPaymentStatus = 'paid';
            } elseif ($newTotalPrice > $nextPaidAmount && $booking->payment_status === 'paid') {
                $nextPaymentStatus = 'dp';
            } else {
                $nextPaymentStatus = $booking->payment_status;
            }
        }

        $booking->update([
            'initial_odometer' => $initialOdo,
            'final_odometer' => $finalOdo,
            'initial_fuel_level' => $validated['initial_fuel_level'] ?? $booking->initial_fuel_level,
            'final_fuel_level' => $validated['final_fuel_level'] ?? $booking->final_fuel_level,
            'security_deposit' => array_key_exists('security_deposit', $validated) && $validated['security_deposit'] !== null
                ? (int) $validated['security_deposit']
                : (int) $booking->security_deposit,
            'deposit_status' => $validated['deposit_status'] ?? $booking->deposit_status,
            'penalty_fee' => $penaltyFee,
            'total_price' => $newTotalPrice,
            'paid_amount' => $nextPaidAmount,
            'payment_status' => $nextPaymentStatus,
            'handover_photo_url' => $handoverPhotoUrl,
            'return_photo_url' => $returnPhotoUrl,
            'handover_notes' => array_key_exists('handover_notes', $validated) ? $validated['handover_notes'] : $booking->handover_notes,
            'damage_notes' => array_key_exists('damage_notes', $validated) ? $validated['damage_notes'] : $booking->damage_notes,
            'status' => $nextStatus,
        ]);

        $car = $booking->car;
        if ($targetStatus === 'ongoing' && $car !== null) {
            $car->update(['status' => 'rented']);
        } elseif ($targetStatus === 'completed' && $previousStatus === 'ongoing' && $car !== null) {
            $car->update([
                'status' => 'available',
                'total_trips' => $car->total_trips + 1,
            ]);
        }

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Checklist BAST untuk pesanan {$booking->booking_code} berhasil disimpan!",
        ]);
    }

    /**
     * Render printable A4 Invoice, Kwitansi, or SPK + BAST document.
     */
    public function printDocument(Booking $booking, string $docType): Response
    {
        Gate::authorize('viewDocument', $booking);

        $allowedDocs = ['invoice', 'receipt', 'agreement', 'bast'];
        if (! in_array($docType, $allowedDocs, true)) {
            abort(404, 'Tipe dokumen cetak tidak ditemukan.');
        }

        $normalizedType = $docType === 'bast' ? 'agreement' : $docType;

        return Inertia::render('bookings/print-document', [
            'booking' => $booking->load(['car', 'user']),
            'docType' => $normalizedType,
            'serialNumber' => $booking->getSerialNumber($normalizedType),
            'invoiceNumber' => $booking->getSerialNumber('invoice'),
            'receiptNumber' => $booking->getSerialNumber('receipt'),
            'agreementNumber' => $booking->getSerialNumber('agreement'),
        ]);
    }

    /**
     * Create a manual booking from internal Admin or Marketing panel.
     */
    public function storeBooking(StoreInternalBookingRequest $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        $booking = $this->bookingService->createBooking(
            $request->validated(),
            $user,
            false,
            false,
            'Kantor Elha Rent Car Subang',
            'transfer_bank',
            true,
        );

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Pesanan {$booking->booking_code} untuk {$booking->customer_name} berhasil dicatat!",
        ]);
    }

    /**
     * Delete a booking when permitted by policy (unconfirmed/unpaid only).
     */
    public function destroyBooking(Booking $booking): RedirectResponse
    {
        Gate::authorize('delete', $booking);

        $code = $booking->booking_code;
        $booking->delete();

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Pesanan {$code} berhasil dihapus.",
        ]);
    }

    /**
     * Add a new vehicle unit to the fleet.
     */
    public function storeCar(SaveCarRequest $request): RedirectResponse
    {
        /** @var array{
         *   name: string,
         *   brand: string,
         *   category: string,
         *   license_plate: string,
         *   year: int,
         *   transmission: string,
         *   fuel_type: string,
         *   seats: int,
         *   price_per_day: int,
         *   with_driver_price: int,
         *   status: string,
         *   image_url?: string|null,
         *   description?: string|null,
         *   features_text?: string|null
         * } $validated
         */
        $validated = $request->validated();

        Car::query()->create([
            'name' => $validated['name'],
            'brand' => $validated['brand'],
            'category' => $validated['category'],
            'license_plate' => strtoupper($validated['license_plate']),
            'year' => (int) $validated['year'],
            'transmission' => $validated['transmission'],
            'fuel_type' => $validated['fuel_type'],
            'seats' => (int) $validated['seats'],
            'price_per_day' => (int) $validated['price_per_day'],
            'with_driver_price' => (int) $validated['with_driver_price'],
            'status' => $validated['status'],
            'image_url' => ! empty($validated['image_url'])
                ? $validated['image_url']
                : 'https://www.elha.co.id/img/listmobil/mobil-avanza-all-new-cvt.jpeg',
            'description' => $validated['description'] ?? 'Armada terawat resmi Elha Subang siap jalan dalam & luar kota.',
            'features' => $this->parseCarFeatures($validated['features_text'] ?? null, ['AC Dingin', 'Bluetooth Audio', 'Sensor Parkir']),
            'rating' => 5.0,
            'total_trips' => 0,
        ]);

        return back()->with('toast', [
            'type' => 'success',
            'message' => 'Armada mobil baru berhasil ditambahkan!',
        ]);
    }

    /**
     * Update fleet vehicle attributes.
     */
    public function updateCar(SaveCarRequest $request, Car $car): RedirectResponse
    {
        /** @var array{
         *   name: string,
         *   brand: string,
         *   category: string,
         *   license_plate: string,
         *   year: int,
         *   transmission: string,
         *   fuel_type: string,
         *   seats: int,
         *   price_per_day: int,
         *   with_driver_price: int,
         *   status: string,
         *   image_url?: string|null,
         *   description?: string|null,
         *   features_text?: string|null
         * } $validated
         */
        $validated = $request->validated();

        $car->update([
            'name' => $validated['name'],
            'brand' => $validated['brand'],
            'category' => $validated['category'],
            'license_plate' => strtoupper($validated['license_plate']),
            'year' => (int) $validated['year'],
            'transmission' => $validated['transmission'],
            'fuel_type' => $validated['fuel_type'],
            'seats' => (int) $validated['seats'],
            'price_per_day' => (int) $validated['price_per_day'],
            'with_driver_price' => (int) $validated['with_driver_price'],
            'status' => $validated['status'],
            'image_url' => ! empty($validated['image_url']) ? $validated['image_url'] : $car->image_url,
            'description' => $validated['description'] ?? $car->description,
            'features' => $this->parseCarFeatures($validated['features_text'] ?? null, $car->features ?? ['AC Dingin', 'Bluetooth Audio']),
        ]);

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Data mobil {$car->name} ({$car->license_plate}) berhasil diperbarui!",
        ]);
    }

    /**
     * Quickly update vehicle readiness status (`available`, `rented`, `maintenance`).
     */
    public function updateCarStatus(Request $request, Car $car): RedirectResponse
    {
        Gate::authorize('updateStatus', $car);

        /** @var array{status: string} $validated */
        $validated = $request->validate([
            'status' => ['required', 'string', Rule::in(['available', 'rented', 'maintenance'])],
        ]);

        $car->update(['status' => $validated['status']]);

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Status mobil {$car->name} berhasil diubah menjadi {$validated['status']}.",
        ]);
    }

    /**
     * Soft-delete a vehicle from active fleet while preserving booking history.
     */
    public function destroyCar(Car $car): RedirectResponse
    {
        Gate::authorize('delete', $car);

        if ($car->bookings()->whereIn('status', ['confirmed', 'ongoing'])->exists()) {
            abort(422, "Unit {$car->name} ({$car->license_plate}) tidak dapat dihapus karena masih memiliki pesanan berstatus Terkonfirmasi atau Sedang Berjalan.");
        }

        $name = $car->name;
        $car->delete();

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Mobil {$name} berhasil dihapus dan diarsipkan dari armada.",
        ]);
    }

    /**
     * Restore a soft-deleted vehicle back into the active fleet catalog.
     */
    public function restoreCar(int $carId): RedirectResponse
    {
        /** @var Car $car */
        $car = Car::onlyTrashed()->findOrFail($carId);
        Gate::authorize('update', $car);

        if (Car::query()->where('license_plate', $car->license_plate)->exists()) {
            abort(422, "Plat nomor {$car->license_plate} sudah digunakan oleh unit armada aktif lain.");
        }

        $car->restore();

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Unit {$car->name} ({$car->license_plate}) berhasil dipulihkan ke armada aktif.",
        ]);
    }

    /**
     * Android & Mobile API v1 integration guide (Admin & Owner only).
     */
    public function androidGuide(Request $request): Response
    {
        /** @var User|null $user */
        $user = $request->user();

        if ($user === null || (! $user->isAdmin() && ! $user->isOwner())) {
            abort(403, 'Hanya Admin dan Owner yang memiliki izin mengakses panduan integrasi sistem.');
        }

        return Inertia::render('android-guide', [
            'apiEndpoints' => [
                [
                    'method' => 'GET',
                    'path' => '/api/v1/stats',
                    'description' => 'Ringkasan total armada dan pesanan aktif untuk dashboard Android.',
                ],
                [
                    'method' => 'GET',
                    'path' => '/api/v1/cars',
                    'description' => 'Daftar seluruh unit armada mobil (mendukung filter category, status, transmission).',
                ],
                [
                    'method' => 'GET',
                    'path' => '/api/v1/cars/{id}',
                    'description' => 'Detail spesifikasi dan tarif satu unit armada berdasarkan ID.',
                ],
                [
                    'method' => 'POST',
                    'path' => '/api/v1/bookings',
                    'description' => 'Membuat pesanan sewa mobil baru langsung dari aplikasi Android.',
                ],
                [
                    'method' => 'GET',
                    'path' => '/api/v1/bookings/lookup/{booking_code}',
                    'description' => 'Melacak status pesanan berdasarkan kode booking (ELH-YYYYMM-XXXX).',
                ],
            ],
        ]);
    }
}
