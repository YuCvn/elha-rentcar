<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Storage;

/**
 * @property int $id
 * @property string $name
 * @property string $brand
 * @property string $category
 * @property string $license_plate
 * @property int $year
 * @property string $transmission
 * @property string $fuel_type
 * @property int $seats
 * @property int $price_per_day
 * @property int $with_driver_price
 * @property string $status
 * @property string|null $image_url
 * @property string|null $description
 * @property array<int, string>|null $features
 * @property float $rating
 * @property int $total_trips
 * @property \Illuminate\Support\Carbon|null $created_at
 * @property \Illuminate\Support\Carbon|null $updated_at
 * @property \Illuminate\Support\Carbon|null $deleted_at
 */
#[Fillable([
    'name',
    'brand',
    'category',
    'license_plate',
    'year',
    'transmission',
    'fuel_type',
    'seats',
    'price_per_day',
    'with_driver_price',
    'status',
    'image_url',
    'description',
    'features',
    'rating',
    'total_trips',
])]
#[Hidden(['active_license_plate'])]
class Car extends Model
{
    use SoftDeletes;

    public const DEFAULT_IMAGE_URL = '/images/cars/default-car.svg';

    /**
     * Delete a locally uploaded fleet photo when no other unit (including archived rows) shares it.
     */
    public static function deleteStoredImageFile(?string $imageUrl, ?int $ignoreCarId = null): void
    {
        if ($imageUrl === null || ! str_starts_with($imageUrl, '/storage/cars/')) {
            return;
        }

        $isShared = self::withTrashed()
            ->when($ignoreCarId !== null, fn ($query) => $query->where('id', '!=', $ignoreCarId))
            ->where('image_url', $imageUrl)
            ->exists();

        if ($isShared) {
            return;
        }

        $relativePath = substr($imageUrl, strlen('/storage/'));
        if ($relativePath !== '' && Storage::disk('public')->exists($relativePath)) {
            Storage::disk('public')->delete($relativePath);
        }
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'year' => 'integer',
            'seats' => 'integer',
            'price_per_day' => 'integer',
            'with_driver_price' => 'integer',
            'features' => 'array',
            'rating' => 'float',
            'total_trips' => 'integer',
        ];
    }

    /**
     * @return HasMany<Booking, $this>
     */
    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    /**
     * Memeriksa apakah unit mobil ini memiliki jadwal sewa aktif yang bentrok
     * pada rentang tanggal [$startDate, $endDate] dengan mempertimbangkan jam ambil/kembali
     * (jeda persiapan unit 2 jam antar penyewa) serta masa berlaku hold pesanan pending (2 jam).
     */
    public function hasScheduleConflict(
        string $startDate,
        string $endDate,
        ?int $ignoreBookingId = null,
        ?string $pickupTime = null,
        ?string $returnTime = null,
    ): bool {
        $windowStart = Carbon::parse($startDate)->subDay()->toDateString();
        $windowEnd = Carbon::parse($endDate)->addDay()->toDateString();
        $pendingHoldCutoff = now()->subHours(2);

        $query = $this->bookings()
            ->where(function ($statusQuery) use ($pendingHoldCutoff): void {
                $statusQuery->whereIn('status', ['waiting_admin', 'confirmed', 'ongoing'])
                    ->orWhere(function ($pendingQuery) use ($pendingHoldCutoff): void {
                        $pendingQuery->where('status', 'pending')
                            ->where('created_at', '>=', $pendingHoldCutoff);
                    });
            })
            ->whereDate('start_date', '<=', $windowEnd)
            ->whereDate('end_date', '>=', $windowStart);

        if ($ignoreBookingId !== null) {
            $query->where('id', '!=', $ignoreBookingId);
        }

        $candidates = $query->get([
            'id',
            'start_date',
            'end_date',
            'pickup_time',
            'return_time',
        ]);

        if ($candidates->isEmpty()) {
            return false;
        }

        [$reqStart, $reqEnd] = self::resolveScheduleWindow($startDate, $endDate, $pickupTime, $returnTime);
        $reqBufferedEnd = $reqEnd->copy()->addMinutes(120);

        foreach ($candidates as $existing) {
            [$existingStart, $existingEnd] = self::resolveScheduleWindow(
                $existing->start_date->toDateString(),
                $existing->end_date->toDateString(),
                $existing->pickup_time,
                $existing->return_time,
            );
            $existingBufferedEnd = $existingEnd->copy()->addMinutes(120);

            if ($reqStart->lt($existingBufferedEnd) && $reqBufferedEnd->gt($existingStart)) {
                return true;
            }
        }

        return false;
    }

    /**
     * @return array{0: Carbon, 1: Carbon}
     */
    public static function resolveScheduleWindow(
        string $startDate,
        string $endDate,
        ?string $pickupTime,
        ?string $returnTime,
    ): array {
        $pickup = ($pickupTime !== null && preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $pickupTime) === 1)
            ? $pickupTime
            : '08:00';
        $return = ($returnTime !== null && preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $returnTime) === 1)
            ? $returnTime
            : '08:00';

        $start = Carbon::parse("{$startDate} {$pickup}");
        $end = ($startDate === $endDate && $return <= $pickup)
            ? Carbon::parse("{$endDate} 23:59:59")
            : Carbon::parse("{$endDate} {$return}");

        return [$start, $end];
    }
}
