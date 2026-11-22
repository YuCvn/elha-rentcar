<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * @property int $id
 * @property string $name
 * @property string $phone
 * @property string $license_number
 * @property string $license_type
 * @property string $status
 * @property int $daily_commission_rate
 * @property string|null $address
 * @property string|null $notes
 * @property \Illuminate\Support\Carbon|null $created_at
 * @property \Illuminate\Support\Carbon|null $updated_at
 * @property \Illuminate\Support\Carbon|null $deleted_at
 */
#[Fillable([
    'name',
    'phone',
    'license_number',
    'license_type',
    'status',
    'daily_commission_rate',
    'address',
    'notes',
])]
class Driver extends Model
{
    use SoftDeletes;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'daily_commission_rate' => 'integer',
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
     * Prevent double-dispatching the same driver on overlapping schedules (including 2-hour turnaround buffer).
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

        [$reqStart, $reqEnd] = Car::resolveScheduleWindow($startDate, $endDate, $pickupTime, $returnTime);
        $reqBufferedEnd = $reqEnd->copy()->addMinutes(120);

        foreach ($candidates as $existing) {
            [$existingStart, $existingEnd] = Car::resolveScheduleWindow(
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
}
