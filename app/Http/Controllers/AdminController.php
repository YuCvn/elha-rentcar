<?php

namespace App\Http\Controllers;

use App\Http\Requests\Rental\SaveBastRequest;
use App\Http\Requests\Rental\SaveCarRequest;
use App\Http\Requests\Rental\StoreInternalBookingRequest;
use App\Models\Booking;
use App\Models\Car;
use App\Models\Driver;
use App\Models\User;
use App\Services\BookingService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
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
        $driver = $booking->driver;
        $updateData = [];

        if (! empty($validated['status'])) {
            $previousStatus = $booking->status;
            $updateData['status'] = $newStatus;

            if ($newStatus === 'ongoing') {
                if ($car !== null) {
                    $car->update(['status' => 'rented']);
                }
                if ($driver !== null) {
                    $driver->update(['status' => 'on_duty']);
                }
            } elseif ($newStatus === 'completed' && $previousStatus === 'ongoing') {
                if ($car !== null) {
                    $car->update([
                        'status' => 'available',
                        'total_trips' => $car->total_trips + 1,
                    ]);
                }
                if ($driver !== null && $driver->status === 'on_duty') {
                    $hasOtherOngoing = Booking::query()
                        ->where('driver_id', $driver->id)
                        ->where('status', 'ongoing')
                        ->where('id', '!=', $booking->id)
                        ->exists();
                    if (! $hasOtherOngoing) {
                        $driver->update(['status' => 'available']);
                    }
                }
            } elseif ($newStatus === 'cancelled') {
                if ($car !== null && $car->status === 'rented') {
                    $car->update(['status' => 'available']);
                }
                if ($driver !== null && $driver->status === 'on_duty') {
                    $hasOtherOngoing = Booking::query()
                        ->where('driver_id', $driver->id)
                        ->where('status', 'ongoing')
                        ->where('id', '!=', $booking->id)
                        ->exists();
                    if (! $hasOtherOngoing) {
                        $driver->update(['status' => 'available']);
                    }
                }
                if ($booking->driver_commission_status !== 'paid') {
                    $updateData['driver_commission_amount'] = 0;
                }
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
        $driver = $booking->driver;
        if ($targetStatus === 'ongoing') {
            if ($car !== null) {
                $car->update(['status' => 'rented']);
            }
            if ($driver !== null) {
                $driver->update(['status' => 'on_duty']);
            }
        } elseif ($targetStatus === 'completed' && $previousStatus === 'ongoing') {
            if ($car !== null) {
                $car->update([
                    'status' => 'available',
                    'total_trips' => $car->total_trips + 1,
                ]);
            }
            if ($driver !== null && $driver->status === 'on_duty') {
                $hasOtherOngoing = Booking::query()
                    ->where('driver_id', $driver->id)
                    ->where('status', 'ongoing')
                    ->where('id', '!=', $booking->id)
                    ->exists();
                if (! $hasOtherOngoing) {
                    $driver->update(['status' => 'available']);
                }
            }
        }

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Checklist BAST untuk pesanan {$booking->booking_code} berhasil disimpan!",
        ]);
    }

    /**
     * Assign or unassign a driver to a with-driver booking with schedule conflict prevention.
     */
    public function assignDriver(Request $request, Booking $booking): RedirectResponse
    {
        Gate::authorize('assign', Driver::class);

        if (! $booking->with_driver) {
            abort(422, 'Pesanan ini adalah paket Lepas Kunci sehingga tidak memerlukan penugasan sopir.');
        }

        if (in_array($booking->status, ['completed', 'cancelled'], true)) {
            abort(422, 'Penugasan sopir tidak dapat diubah pada pesanan yang sudah selesai atau dibatalkan.');
        }

        /** @var array{driver_id?: int|null, driver_commission_amount?: int|null} $validated */
        $validated = $request->validate([
            'driver_id' => ['nullable', 'integer', 'exists:drivers,id'],
            'driver_commission_amount' => ['nullable', 'integer', 'min:0', 'max:50000000'],
        ], [
            'driver_id.exists' => 'Data sopir yang dipilih tidak ditemukan.',
            'driver_commission_amount.min' => 'Nominal komisi sopir tidak boleh negatif.',
        ]);

        $message = '';

        DB::transaction(function () use ($booking, $validated, &$message): void {
            /** @var Booking $lockedBooking */
            $lockedBooking = Booking::query()
                ->with('driver')
                ->whereKey($booking->id)
                ->lockForUpdate()
                ->firstOrFail();

            $previousDriver = $lockedBooking->driver;
            $driverId = isset($validated['driver_id']) && (int) $validated['driver_id'] > 0
                ? (int) $validated['driver_id']
                : null;

            if ($driverId === null) {
                $lockedBooking->update([
                    'driver_id' => null,
                    'driver_commission_amount' => 0,
                    'driver_commission_status' => 'pending',
                    'driver_commission_paid_at' => null,
                ]);

                if ($previousDriver !== null && $previousDriver->status === 'on_duty') {
                    $hasOtherOngoing = Booking::query()
                        ->where('driver_id', $previousDriver->id)
                        ->where('status', 'ongoing')
                        ->where('id', '!=', $lockedBooking->id)
                        ->exists();
                    if (! $hasOtherOngoing) {
                        $previousDriver->update(['status' => 'available']);
                    }
                }

                $message = "Penugasan sopir untuk pesanan {$lockedBooking->booking_code} berhasil dilepas.";

                return;
            }

            /** @var Driver $driver */
            $driver = Driver::query()
                ->whereKey($driverId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($driver->status === 'off_duty') {
                throw ValidationException::withMessages([
                    'driver_id' => "Sopir {$driver->name} sedang berstatus Off / Cuti sehingga tidak dapat ditugaskan.",
                ]);
            }

            if ($driver->hasScheduleConflict(
                $lockedBooking->start_date->toDateString(),
                $lockedBooking->end_date->toDateString(),
                $lockedBooking->id,
                $lockedBooking->pickup_time,
                $lockedBooking->return_time,
            )) {
                throw ValidationException::withMessages([
                    'driver_id' => "Sopir {$driver->name} sudah memiliki jadwal tugas lain yang bentrok pada tanggal {$lockedBooking->start_date->format('d/m/Y')} s/d {$lockedBooking->end_date->format('d/m/Y')}.",
                ]);
            }

            $commissionAmount = array_key_exists('driver_commission_amount', $validated) && $validated['driver_commission_amount'] !== null
                ? (int) $validated['driver_commission_amount']
                : ($driver->daily_commission_rate * max(1, $lockedBooking->total_days));

            $isSameDriver = $lockedBooking->driver_id === $driver->id;

            $lockedBooking->update([
                'driver_id' => $driver->id,
                'driver_commission_amount' => $commissionAmount,
                'driver_commission_status' => $isSameDriver ? $lockedBooking->driver_commission_status : 'pending',
                'driver_commission_paid_at' => $isSameDriver ? $lockedBooking->driver_commission_paid_at : null,
            ]);

            if ($lockedBooking->status === 'ongoing') {
                $driver->update(['status' => 'on_duty']);
            }

            if ($previousDriver !== null && $previousDriver->id !== $driver->id && $previousDriver->status === 'on_duty') {
                $hasOtherOngoing = Booking::query()
                    ->where('driver_id', $previousDriver->id)
                    ->where('status', 'ongoing')
                    ->where('id', '!=', $lockedBooking->id)
                    ->exists();
                if (! $hasOtherOngoing) {
                    $previousDriver->update(['status' => 'available']);
                }
            }

            $message = "Sopir {$driver->name} berhasil ditugaskan untuk pesanan {$lockedBooking->booking_code}.";
        });

        return back()->with('toast', [
            'type' => 'success',
            'message' => $message,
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
            'booking' => $booking->load(['car', 'user', 'driver']),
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
     * Save uploaded vehicle photo onto public disk and remove replaced unshared uploads.
     */
    private function saveUploadedCarImage(?UploadedFile $file, ?Car $existingCar = null): ?string
    {
        if ($file === null) {
            return null;
        }

        if ($existingCar !== null) {
            Car::deleteStoredImageFile($existingCar->image_url, $existingCar->id);
        }

        $detectedExt = strtolower((string) $file->extension());
        $allowedExtensions = ['jpg', 'jpeg', 'png', 'webp'];
        $ext = in_array($detectedExt, $allowedExtensions, true) ? $detectedExt : 'jpg';
        $filename = 'car_'.now()->format('YmdHis').'_'.Str::random(10).'.'.$ext;

        Storage::disk('public')->putFileAs('cars', $file, $filename);

        return '/storage/cars/'.$filename;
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

        $uploadedImageUrl = $this->saveUploadedCarImage($request->file('image_file'));
        $imageUrl = $uploadedImageUrl
            ?? (! empty($validated['image_url']) ? trim($validated['image_url']) : Car::DEFAULT_IMAGE_URL);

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
            'image_url' => $imageUrl,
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
         *   remove_image?: bool|null,
         *   image_url?: string|null,
         *   description?: string|null,
         *   features_text?: string|null
         * } $validated
         */
        $validated = $request->validated();

        $nextImageUrl = $car->image_url ?? Car::DEFAULT_IMAGE_URL;
        $uploadedImageUrl = $this->saveUploadedCarImage($request->file('image_file'), $car);

        if ($uploadedImageUrl !== null) {
            $nextImageUrl = $uploadedImageUrl;
        } elseif ($request->boolean('remove_image')) {
            Car::deleteStoredImageFile($car->image_url, $car->id);
            $nextImageUrl = Car::DEFAULT_IMAGE_URL;
        } elseif (! empty($validated['image_url'])) {
            $incomingUrl = trim($validated['image_url']);
            if ($incomingUrl !== $car->image_url) {
                Car::deleteStoredImageFile($car->image_url, $car->id);
            }
            $nextImageUrl = $incomingUrl;
        }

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
            'image_url' => $nextImageUrl,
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
