<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * @property int $id
 * @property string $booking_code
 * @property int|null $user_id
 * @property int $car_id
 * @property int|null $driver_id
 * @property string $customer_name
 * @property string $customer_phone
 * @property string|null $customer_email
 * @property string|null $customer_address
 * @property string|null $customer_identity_number
 * @property string|null $customer_ktp_number
 * @property string|null $customer_sim_number
 * @property string|null $customer_kk_number
 * @property string|null $ktp_photo_url
 * @property string|null $sim_photo_url
 * @property string|null $kk_photo_url
 * @property string|null $payment_proof_url
 * @property Carbon $start_date
 * @property Carbon $end_date
 * @property string $pickup_time
 * @property string $return_time
 * @property int $total_days
 * @property bool $with_driver
 * @property string $pickup_location
 * @property string $return_location
 * @property int $car_price_per_day
 * @property int $driver_fee_total
 * @property int $driver_commission_amount
 * @property string $driver_commission_status
 * @property Carbon|null $driver_commission_paid_at
 * @property int $overtime_fee
 * @property int $penalty_fee
 * @property int $total_price
 * @property int|null $dp_amount
 * @property int $paid_amount
 * @property int $security_deposit
 * @property string $deposit_status
 * @property int|null $initial_odometer
 * @property int|null $final_odometer
 * @property string|null $initial_fuel_level
 * @property string|null $final_fuel_level
 * @property string|null $handover_photo_url
 * @property string|null $return_photo_url
 * @property string|null $handover_notes
 * @property string|null $damage_notes
 * @property string $status
 * @property string $payment_status
 * @property string $payment_method
 * @property string|null $payment_gateway
 * @property string|null $payment_reference
 * @property string|null $payment_checkout_url
 * @property Carbon|null $payment_expires_at
 * @property string|null $payment_gateway_status
 * @property Carbon|null $payment_paid_at
 * @property string|null $notes
 * @property string|null $marketing_notes
 * @property Carbon|null $verified_by_marketing_at
 * @property Carbon|null $confirmed_by_admin_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read bool $is_locked
 * @property-read Car|null $car
 * @property-read Driver|null $driver
 * @property-read User|null $user
 */
#[Fillable([
    'booking_code',
    'user_id',
    'car_id',
    'driver_id',
    'customer_name',
    'customer_phone',
    'customer_email',
    'customer_address',
    'customer_identity_number',
    'customer_ktp_number',
    'customer_sim_number',
    'customer_kk_number',
    'ktp_photo_url',
    'sim_photo_url',
    'kk_photo_url',
    'payment_proof_url',
    'start_date',
    'end_date',
    'pickup_time',
    'return_time',
    'total_days',
    'with_driver',
    'pickup_location',
    'return_location',
    'car_price_per_day',
    'driver_fee_total',
    'driver_commission_amount',
    'driver_commission_status',
    'driver_commission_paid_at',
    'overtime_fee',
    'penalty_fee',
    'total_price',
    'dp_amount',
    'paid_amount',
    'security_deposit',
    'deposit_status',
    'initial_odometer',
    'final_odometer',
    'initial_fuel_level',
    'final_fuel_level',
    'handover_photo_url',
    'return_photo_url',
    'handover_notes',
    'damage_notes',
    'status',
    'payment_status',
    'payment_method',
    'payment_gateway',
    'payment_reference',
    'payment_checkout_url',
    'payment_expires_at',
    'payment_gateway_status',
    'payment_paid_at',
    'notes',
    'marketing_notes',
    'verified_by_marketing_at',
    'confirmed_by_admin_at',
])]
class Booking extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'driver_id' => 'integer',
            'start_date' => 'date:Y-m-d',
            'end_date' => 'date:Y-m-d',
            'total_days' => 'integer',
            'with_driver' => 'boolean',
            'car_price_per_day' => 'integer',
            'driver_fee_total' => 'integer',
            'driver_commission_amount' => 'integer',
            'driver_commission_paid_at' => 'datetime',
            'overtime_fee' => 'integer',
            'penalty_fee' => 'integer',
            'total_price' => 'integer',
            'dp_amount' => 'integer',
            'paid_amount' => 'integer',
            'security_deposit' => 'integer',
            'initial_odometer' => 'integer',
            'final_odometer' => 'integer',
            'payment_expires_at' => 'datetime',
            'payment_paid_at' => 'datetime',
            'verified_by_marketing_at' => 'datetime',
            'confirmed_by_admin_at' => 'datetime',
        ];
    }

    /**
     * Relasi ke unit mobil (termasuk unit yang sudah di-soft-delete agar riwayat transaksi & omzet tetap utuh).
     *
     * @return BelongsTo<Car, $this>
     */
    public function car(): BelongsTo
    {
        return $this->belongsTo(Car::class)->withTrashed();
    }

    /**
     * Relasi ke sopir yang ditugaskan (termasuk arsip agar histori komisi & perjalanan tetap terjaga).
     *
     * @return BelongsTo<Driver, $this>
     */
    public function driver(): BelongsTo
    {
        return $this->belongsTo(Driver::class)->withTrashed();
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Memeriksa apakah transaksi sudah dikonfirmasi Admin dan sudah Lunas (Paid).
     * Jika ya, transaksi dikunci dan tidak dapat diubah lagi.
     */
    public function checkIsLocked(): bool
    {
        return ! in_array($this->status, ['pending', 'waiting_admin', 'cancelled'], true)
            && $this->confirmed_by_admin_at !== null
            && $this->payment_status === 'paid';
    }

    /**
     * @var list<string>
     */
    protected $appends = ['is_locked'];

    /**
     * @return Attribute<bool, never>
     */
    protected function isLocked(): Attribute
    {
        return Attribute::make(
            get: fn (): bool => $this->checkIsLocked(),
        );
    }

    /**
     * Otomatis menghapus seluruh dokumen identitas & bukti transfer dari storage saat transaksi dihapus.
     */
    protected static function booted(): void
    {
        static::deleting(function (Booking $booking): void {
            $booking->deleteStoredDocuments();
        });
    }

    /**
     * Mengambil path penyimpanan dokumen berdasarkan tipe dokumen.
     */
    public function getDocumentPathByType(string $type): ?string
    {
        return match ($type) {
            'ktp' => $this->ktp_photo_url,
            'sim' => $this->sim_photo_url,
            'kk' => $this->kk_photo_url,
            'payment_proof', 'payment-proof', 'bukti' => $this->payment_proof_url,
            'handover_photo', 'handover' => $this->handover_photo_url,
            'return_photo', 'return' => $this->return_photo_url,
            default => null,
        };
    }

    /**
     * Menghapus satu file dokumen dari disk privat (storage/app/private) maupun path legacy publik.
     */
    public static function deleteStoredDocumentFile(?string $path): void
    {
        if ($path === null || trim($path) === '') {
            return;
        }

        $normalized = ltrim(trim($path), '/');

        // Jika masih berupa path legacy di folder public/uploads/bookings
        if (str_starts_with($normalized, 'uploads/bookings/')) {
            $legacyPublicPath = public_path($normalized);
            if (File::exists($legacyPublicPath)) {
                File::delete($legacyPublicPath);
            }

            return;
        }

        if (Storage::disk('local')->exists($normalized)) {
            Storage::disk('local')->delete($normalized);
        }
    }

    /**
     * Menghapus seluruh dokumen terkait booking ini dari storage.
     */
    public function deleteStoredDocuments(): void
    {
        self::deleteStoredDocumentFile($this->ktp_photo_url);
        self::deleteStoredDocumentFile($this->sim_photo_url);
        self::deleteStoredDocumentFile($this->kk_photo_url);
        self::deleteStoredDocumentFile($this->payment_proof_url);
        self::deleteStoredDocumentFile($this->handover_photo_url);
        self::deleteStoredDocumentFile($this->return_photo_url);
    }

    /**
     * Menghasilkan nomor seri dokumen resmi (Invoice, Kwitansi, atau Perjanjian Sewa & BAST).
     */
    public function getSerialNumber(string $docType): string
    {
        $prefix = match ($docType) {
            'receipt' => 'KWT/ELH/',
            'agreement', 'bast' => 'SPK/ELH/',
            default => 'INV/ELH/',
        };

        if (str_starts_with($this->booking_code, 'ELH-')) {
            return $prefix.str_replace('-', '/', substr($this->booking_code, 4));
        }

        return $prefix.$this->booking_code;
    }

    /**
     * Mengambil nominal uang muka (DP) aktual yang telah dibayarkan.
     * Jika dp_amount belum diisi secara spesifik, fallback ke paid_amount atau 50% total_price.
     */
    public function getEffectiveDpAmount(): int
    {
        if ($this->paid_amount > 0 && $this->payment_status === 'dp') {
            return (int) $this->paid_amount;
        }

        if ($this->dp_amount !== null && $this->dp_amount > 0) {
            return (int) $this->dp_amount;
        }

        return (int) round($this->total_price * 0.5);
    }

    /**
     * Menghasilkan kode booking unik dengan retry loop untuk mencegah collision UNIQUE constraint.
     */
    public static function generateUniqueBookingCode(): string
    {
        $prefix = 'ELH-'.now()->format('Ym').'-';

        for ($attempt = 0; $attempt < 15; $attempt++) {
            $code = $prefix.strtoupper(Str::random(4));
            if (! self::query()->where('booking_code', $code)->exists()) {
                return $code;
            }
        }

        return $prefix.strtoupper(Str::random(6));
    }

    /**
     * Menghitung durasi sewa (total_days) serta biaya keterlambatan/overtime
     * berdasarkan tanggal mulai/selesai dan jam ambil/kembali (paket 12/24 jam + overtime 10%/jam).
     *
     * @return array{pickup_time: string, return_time: string, total_days: int, overtime_fee: int}
     */
    public static function calculateRentalSchedule(
        CarbonInterface $startDate,
        CarbonInterface $endDate,
        ?string $pickupTime,
        ?string $returnTime,
        int $carPricePerDay
    ): array {
        $pickup = ($pickupTime !== null && preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $pickupTime)) ? $pickupTime : '08:00';
        $return = ($returnTime !== null && preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $returnTime)) ? $returnTime : '08:00';

        [$pHour, $pMin] = array_map('intval', explode(':', $pickup));
        [$rHour, $rMin] = array_map('intval', explode(':', $return));
        $pickupMinutes = ($pHour * 60) + $pMin;
        $returnMinutes = ($rHour * 60) + $rMin;

        $daysDiff = (int) $startDate->copy()->startOfDay()->diffInDays($endDate->copy()->startOfDay());

        if ($daysDiff <= 0) {
            return [
                'pickup_time' => $pickup,
                'return_time' => $return,
                'total_days' => 1,
                'overtime_fee' => 0,
            ];
        }

        $excessMinutes = max(0, $returnMinutes - $pickupMinutes);
        $excessHours = (int) ceil($excessMinutes / 60);

        if ($excessHours > 6) {
            return [
                'pickup_time' => $pickup,
                'return_time' => $return,
                'total_days' => $daysDiff + 1,
                'overtime_fee' => 0,
            ];
        }

        $overtimeFee = $excessHours > 0
            ? $excessHours * (int) round($carPricePerDay * 0.10)
            : 0;

        return [
            'pickup_time' => $pickup,
            'return_time' => $return,
            'total_days' => $daysDiff,
            'overtime_fee' => $overtimeFee,
        ];
    }
}
