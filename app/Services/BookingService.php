<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Car;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BookingService
{
    /**
     * Create a new rental booking inside an atomic database transaction with schedule conflict,
     * walk-in occupancy, same-day turnaround, and internal payment persistence logic.
     *
     * @param  array<string, mixed>  $data
     */
    public function createBooking(
        array $data,
        ?User $creator = null,
        bool $allowFreePlateFallback = false,
        bool $appendPlateNote = false,
        string $defaultLocation = 'Kantor Elha Rent Car Subang',
        string $defaultPaymentMethod = 'transfer_bank',
        bool $isInternal = false,
    ): Booking {
        $startDate = Carbon::parse((string) $data['start_date'])->startOfDay();
        $endDate = Carbon::parse((string) $data['end_date'])->startOfDay();
        $startStr = $startDate->toDateString();
        $endStr = $endDate->toDateString();
        $withDriver = filter_var($data['with_driver'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $plateOption = (string) ($data['plate_option'] ?? 'free');
        $pickupTime = isset($data['pickup_time']) && $data['pickup_time'] !== '' ? (string) $data['pickup_time'] : null;
        $returnTime = isset($data['return_time']) && $data['return_time'] !== '' ? (string) $data['return_time'] : null;
        $customerPhone = (string) $data['customer_phone'];

        if (! $isInternal) {
            $activePendingByPhone = Booking::query()
                ->where('customer_phone', $customerPhone)
                ->where('status', 'pending')
                ->where('created_at', '>=', now()->subHours(2))
                ->count();

            if ($activePendingByPhone >= 3) {
                throw ValidationException::withMessages([
                    'customer_phone' => 'Nomor WhatsApp ini sudah memiliki 3 pesanan aktif yang menunggu verifikasi. Harap konfirmasi pesanan sebelumnya terlebih dahulu.',
                ]);
            }
        }

        return DB::transaction(function () use (
            $data,
            $creator,
            $allowFreePlateFallback,
            $appendPlateNote,
            $defaultLocation,
            $defaultPaymentMethod,
            $isInternal,
            $startDate,
            $endDate,
            $startStr,
            $endStr,
            $withDriver,
            $plateOption,
            $pickupTime,
            $returnTime,
            $customerPhone,
        ): Booking {
            /** @var Car $requestedCar */
            $requestedCar = Car::query()
                ->whereKey((int) $data['car_id'])
                ->lockForUpdate()
                ->firstOrFail();

            $selectedCar = $requestedCar;
            $unavailableReason = $this->checkCarUnavailabilityReason(
                $selectedCar,
                $startDate,
                $startStr,
                $endStr,
                $pickupTime,
                $returnTime,
            );

            if ($unavailableReason !== null) {
                $replacementCar = null;

                if ($allowFreePlateFallback && $plateOption !== 'specific') {
                    $candidates = Car::query()
                        ->where('name', $requestedCar->name)
                        ->where('status', '!=', 'maintenance')
                        ->orderBy('id')
                        ->lockForUpdate()
                        ->get();

                    foreach ($candidates as $candidate) {
                        if ($this->checkCarUnavailabilityReason($candidate, $startDate, $startStr, $endStr, $pickupTime, $returnTime) === null) {
                            $replacementCar = $candidate;
                            break;
                        }
                    }
                }

                if ($replacementCar === null) {
                    throw ValidationException::withMessages([
                        'car_id' => "Unit dengan plat nomor {$selectedCar->license_plate} saat ini {$unavailableReason}. Silakan pilih tanggal, jam, atau unit lain yang tersedia.",
                    ]);
                }

                $selectedCar = $replacementCar;
            }

            $schedule = Booking::calculateRentalSchedule(
                $startDate,
                $endDate,
                $pickupTime,
                $returnTime,
                $selectedCar->price_per_day,
            );

            $totalDays = $schedule['total_days'];
            $overtimeFee = $schedule['overtime_fee'];
            $driverFeeTotal = $withDriver ? ($selectedCar->with_driver_price * $totalDays) : 0;
            $totalPrice = ($selectedCar->price_per_day * $totalDays) + $driverFeeTotal + $overtimeFee;
            $bookingCode = Booking::generateUniqueBookingCode();

            $rawNotes = ! empty($data['notes']) ? (string) $data['notes'] : '';
            if ($appendPlateNote) {
                $plateNote = $plateOption === 'specific'
                    ? "[Preferensi Plat: Spesifik ({$selectedCar->license_plate})]"
                    : '[Preferensi Plat: Bebas / Rekomendasi Marketing]';
                $rawNotes = trim($plateNote.' '.$rawNotes);
            }

            $paymentStatus = 'unpaid';
            $dpAmount = null;
            $paidAmount = 0;

            if ($isInternal) {
                $requestedPaymentStatus = ! empty($data['payment_status']) ? (string) $data['payment_status'] : 'unpaid';
                if (in_array($requestedPaymentStatus, ['unpaid', 'dp', 'paid'], true)) {
                    $paymentStatus = $requestedPaymentStatus;
                }

                if ($paymentStatus === 'paid') {
                    $paidAmount = $totalPrice;
                } elseif ($paymentStatus === 'dp') {
                    $rawDp = isset($data['dp_amount']) && (int) $data['dp_amount'] > 0
                        ? (int) $data['dp_amount']
                        : (int) round($totalPrice * 0.5);
                    $dpAmount = min($totalPrice, $rawDp);
                    $paidAmount = $dpAmount;
                }
            }

            $booking = Booking::query()->create([
                'booking_code' => $bookingCode,
                'user_id' => $creator?->id,
                'car_id' => $selectedCar->id,
                'customer_name' => (string) $data['customer_name'],
                'customer_phone' => $customerPhone,
                'customer_email' => ! empty($data['customer_email']) ? (string) $data['customer_email'] : null,
                'customer_address' => ! empty($data['customer_address']) ? (string) $data['customer_address'] : null,
                'customer_identity_number' => ! empty($data['customer_identity_number']) ? (string) $data['customer_identity_number'] : null,
                'start_date' => $startStr,
                'end_date' => $endStr,
                'pickup_time' => $schedule['pickup_time'],
                'return_time' => $schedule['return_time'],
                'total_days' => $totalDays,
                'with_driver' => $withDriver,
                'pickup_location' => ! empty($data['pickup_location']) ? (string) $data['pickup_location'] : $defaultLocation,
                'return_location' => ! empty($data['return_location']) ? (string) $data['return_location'] : $defaultLocation,
                'car_price_per_day' => $selectedCar->price_per_day,
                'driver_fee_total' => $driverFeeTotal,
                'overtime_fee' => $overtimeFee,
                'total_price' => $totalPrice,
                'dp_amount' => $dpAmount,
                'paid_amount' => $paidAmount,
                'status' => 'pending',
                'payment_status' => $paymentStatus,
                'payment_method' => ! empty($data['payment_method']) ? (string) $data['payment_method'] : $defaultPaymentMethod,
                'payment_gateway' => (string) config('payment.gateway', 'manual'),
                'payment_expires_at' => $paymentStatus === 'paid'
                    ? null
                    : now()->addMinutes((int) config('payment.hold_minutes', 120)),
                'notes' => $rawNotes !== '' ? $rawNotes : null,
            ]);

            return $booking->load('car');
        });
    }

    /**
     * Check maintenance status, walk-in rented status without a booking record, and date/time conflicts.
     */
    private function checkCarUnavailabilityReason(
        Car $car,
        Carbon $startDate,
        string $startStr,
        string $endStr,
        ?string $pickupTime,
        ?string $returnTime,
    ): ?string {
        if ($car->status === 'maintenance') {
            return 'sedang dalam masa perawatan di bengkel';
        }

        if ($car->status === 'rented' && $startDate->lessThanOrEqualTo(now()->startOfDay())) {
            $hasOngoingRecord = $car->bookings()
                ->where('status', 'ongoing')
                ->exists();

            if (! $hasOngoingRecord) {
                return 'sedang digunakan untuk sewa langsung (walk-in) hari ini';
            }
        }

        if ($car->hasScheduleConflict($startStr, $endStr, null, $pickupTime, $returnTime)) {
            $endFormatted = Carbon::parse($endStr)->format('d/m/Y');

            return "sudah memiliki jadwal sewa pada tanggal {$startDate->format('d/m/Y')} s/d {$endFormatted}";
        }

        return null;
    }
}
