<?php

namespace App\Http\Controllers;

use App\Http\Requests\Rental\VerifyBookingRequest;
use App\Models\Booking;
use App\Models\Car;
use App\Models\Driver;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MarketingController extends Controller
{
    /**
     * Save uploaded sensitive documents (KTP, SIM, KK, payment proof) to private local disk
     * and delete the previous file when replaced.
     */
    private function saveUploadedDocument(?UploadedFile $file, string $prefix, ?string $oldPath = null): ?string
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
     * Serve customer identity documents and payment proofs from private storage with policy authorization.
     */
    public function showDocument(Booking $booking, string $type): StreamedResponse
    {
        Gate::authorize('viewDocument', $booking);

        $allowedTypes = ['ktp', 'sim', 'kk', 'payment_proof', 'payment-proof', 'bukti', 'handover_photo', 'handover', 'return_photo', 'return'];
        if (! in_array($type, $allowedTypes, true)) {
            abort(404, 'Tipe dokumen tidak valid.');
        }

        $path = $booking->getDocumentPathByType($type);
        if ($path === null || trim($path) === '') {
            abort(404, 'Dokumen belum tersedia pada transaksi ini.');
        }

        $normalized = ltrim(trim($path), '/');

        if (! Storage::disk('local')->exists($normalized)) {
            abort(404, 'File dokumen tidak ditemukan di penyimpanan privat.');
        }

        return Storage::disk('local')->response(
            $normalized,
            basename($normalized),
            [
                'Cache-Control' => 'private, no-store, no-cache, must-revalidate',
                'X-Content-Type-Options' => 'nosniff',
            ]
        );
    }

    /**
     * Marketing verifies customer identity, uploads documents, sets schedule & DP/paid amount,
     * and forwards the order to Admin for final confirmation.
     */
    public function verifyBooking(VerifyBookingRequest $request, Booking $booking): RedirectResponse
    {
        /** @var User $currentUser */
        $currentUser = $request->user();

        /** @var array{
         *   car_id?: int|null,
         *   customer_ktp_number: string,
         *   customer_sim_number: string,
         *   customer_kk_number: string,
         *   customer_address?: string|null,
         *   start_date: string,
         *   end_date: string,
         *   pickup_time?: string|null,
         *   return_time?: string|null,
         *   with_driver?: bool,
         *   pickup_location?: string|null,
         *   return_location?: string|null,
         *   payment_method: string,
         *   payment_status: string,
         *   dp_amount?: int|null,
         *   marketing_notes?: string|null
         * } $validated
         */
        $validated = $request->validated();

        $startDate = Carbon::parse($validated['start_date'])->startOfDay();
        $endDate = Carbon::parse($validated['end_date'])->startOfDay();

        DB::transaction(function () use ($request, $booking, $currentUser, $validated, $startDate, $endDate): void {
            /** @var Booking $lockedBooking */
            $lockedBooking = Booking::query()
                ->with('car')
                ->whereKey($booking->id)
                ->lockForUpdate()
                ->firstOrFail();

            Gate::authorize('verify', $lockedBooking);

            $targetCarId = ! empty($validated['car_id']) ? (int) $validated['car_id'] : $lockedBooking->car_id;

            /** @var Car $car */
            $car = Car::query()
                ->whereKey($targetCarId)
                ->lockForUpdate()
                ->firstOrFail();

            $startStr = $startDate->toDateString();
            $endStr = $endDate->toDateString();

            if ($car->status === 'maintenance') {
                throw ValidationException::withMessages([
                    'car_id' => "Unit dengan plat {$car->license_plate} sedang dalam masa perawatan di bengkel.",
                ]);
            }

            $pickupTime = $validated['pickup_time'] ?? $lockedBooking->pickup_time;
            $returnTime = $validated['return_time'] ?? $lockedBooking->return_time;

            if ($car->hasScheduleConflict($startStr, $endStr, $lockedBooking->id, $pickupTime, $returnTime)) {
                throw ValidationException::withMessages([
                    'car_id' => "Unit dengan plat {$car->license_plate} bentrok dengan jadwal pesanan lain pada tanggal {$startDate->format('d/m/Y')} s/d {$endDate->format('d/m/Y')}.",
                ]);
            }

            $carChangeNote = '';
            if ($targetCarId !== $lockedBooking->car_id) {
                $oldPlate = $lockedBooking->car !== null ? $lockedBooking->car->license_plate : 'Lama';
                $carChangeNote = " [Unit dipindah oleh Marketing dari plat {$oldPlate} ke {$car->license_plate}]";
            }

            $withDriver = (bool) ($validated['with_driver'] ?? $lockedBooking->with_driver);
            $carPricePerDay = $car->price_per_day;
            $driverRate = $car->with_driver_price;

            if ($withDriver && $lockedBooking->driver_id !== null) {
                $assignedDriver = Driver::query()->whereKey($lockedBooking->driver_id)->lockForUpdate()->first();
                if ($assignedDriver !== null && $assignedDriver->hasScheduleConflict($startStr, $endStr, $lockedBooking->id, $pickupTime, $returnTime)) {
                    throw ValidationException::withMessages([
                        'start_date' => "Sopir {$assignedDriver->name} yang sudah ditugaskan bentrok jadwalnya pada tanggal tersebut.",
                    ]);
                }
            }

            $schedule = Booking::calculateRentalSchedule(
                $startDate,
                $endDate,
                $validated['pickup_time'] ?? $lockedBooking->pickup_time,
                $validated['return_time'] ?? $lockedBooking->return_time,
                $carPricePerDay
            );

            $totalDays = $schedule['total_days'];
            $overtimeFee = $schedule['overtime_fee'];
            $driverFeeTotal = $withDriver ? ($driverRate * $totalDays) : 0;
            $totalPrice = ($carPricePerDay * $totalDays) + $driverFeeTotal + $overtimeFee;

            $resolvedDpAmount = isset($validated['dp_amount']) && (int) $validated['dp_amount'] > 0
                ? min($totalPrice, (int) $validated['dp_amount'])
                : ($lockedBooking->dp_amount !== null && $lockedBooking->dp_amount > 0
                    ? min($totalPrice, (int) $lockedBooking->dp_amount)
                    : (int) round($totalPrice * 0.5));

            $paidAmount = $validated['payment_status'] === 'paid'
                ? $totalPrice
                : $resolvedDpAmount;

            $ktpPhotoUrl = $this->saveUploadedDocument($request->file('ktp_photo'), 'ktp', $lockedBooking->ktp_photo_url) ?? $lockedBooking->ktp_photo_url;
            $simPhotoUrl = $this->saveUploadedDocument($request->file('sim_photo'), 'sim', $lockedBooking->sim_photo_url) ?? $lockedBooking->sim_photo_url;
            $kkPhotoUrl = $this->saveUploadedDocument($request->file('kk_photo'), 'kk', $lockedBooking->kk_photo_url) ?? $lockedBooking->kk_photo_url;
            $paymentProofUrl = $this->saveUploadedDocument($request->file('payment_proof'), 'bukti', $lockedBooking->payment_proof_url) ?? $lockedBooking->payment_proof_url;

            $lockedBooking->update([
                'user_id' => $currentUser->id,
                'car_id' => $car->id,
                'customer_identity_number' => $validated['customer_ktp_number'],
                'customer_ktp_number' => $validated['customer_ktp_number'],
                'customer_sim_number' => $validated['customer_sim_number'],
                'customer_kk_number' => $validated['customer_kk_number'],
                'customer_address' => ! empty($validated['customer_address']) ? $validated['customer_address'] : $lockedBooking->customer_address,
                'ktp_photo_url' => $ktpPhotoUrl,
                'sim_photo_url' => $simPhotoUrl,
                'kk_photo_url' => $kkPhotoUrl,
                'payment_proof_url' => $paymentProofUrl,
                'start_date' => $startStr,
                'end_date' => $endStr,
                'pickup_time' => $schedule['pickup_time'],
                'return_time' => $schedule['return_time'],
                'total_days' => $totalDays,
                'with_driver' => $withDriver,
                'pickup_location' => ! empty($validated['pickup_location']) ? $validated['pickup_location'] : $lockedBooking->pickup_location,
                'return_location' => ! empty($validated['return_location']) ? $validated['return_location'] : $lockedBooking->return_location,
                'car_price_per_day' => $carPricePerDay,
                'driver_fee_total' => $driverFeeTotal,
                'overtime_fee' => $overtimeFee,
                'total_price' => $totalPrice,
                'dp_amount' => $validated['payment_status'] === 'dp' ? $resolvedDpAmount : $lockedBooking->dp_amount,
                'paid_amount' => $paidAmount,
                'status' => 'waiting_admin',
                'payment_status' => $validated['payment_status'],
                'payment_method' => $validated['payment_method'],
                'driver_id' => $withDriver ? $lockedBooking->driver_id : null,
                'driver_commission_amount' => $withDriver ? $lockedBooking->driver_commission_amount : 0,
                'driver_commission_status' => $withDriver ? $lockedBooking->driver_commission_status : 'pending',
                'driver_commission_paid_at' => $withDriver ? $lockedBooking->driver_commission_paid_at : null,
                'marketing_notes' => trim(($validated['marketing_notes'] ?? ($lockedBooking->marketing_notes ?? '')).$carChangeNote),
                'verified_by_marketing_at' => now(),
            ]);
        });

        $paymentLabel = $validated['payment_status'] === 'paid' ? 'LUNAS' : 'SUDAH DP';

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Laporan pesanan {$booking->booking_code} ({$paymentLabel}) berhasil disimpan dan diteruskan ke Admin untuk dikonfirmasi!",
        ]);
    }
}
