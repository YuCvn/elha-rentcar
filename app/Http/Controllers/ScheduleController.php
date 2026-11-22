<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\Car;
use App\Models\User;
use App\Services\Reports\MonthlyBookingCsvTemplate;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ScheduleController extends Controller
{
    private const DAY_SHORT_MAP = [
        0 => 'Min',
        1 => 'Sen',
        2 => 'Sel',
        3 => 'Rab',
        4 => 'Kam',
        5 => 'Jum',
        6 => 'Sab',
    ];

    /**
     * Render Monthly Fleet Availability Calendar (Timeline / Gantt View).
     */
    public function index(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();
        $monthParam = trim((string) $request->query('month', now('Asia/Jakarta')->format('Y-m')));
        $search = trim((string) $request->query('search', ''));
        $categoryFilter = trim((string) $request->query('category', 'all'));
        $statusFilter = trim((string) $request->query('status', 'all'));

        $targetMonth = preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $monthParam) === 1
            ? Carbon::createFromFormat('Y-m', $monthParam, 'Asia/Jakarta')->startOfMonth()
            : now('Asia/Jakarta')->startOfMonth();

        $monthStart = $targetMonth->copy()->startOfMonth();
        $monthEnd = $targetMonth->copy()->endOfMonth();
        $daysInMonth = $monthStart->daysInMonth;
        $todayIso = now('Asia/Jakarta')->toDateString();

        $days = [];
        for ($d = 1; $d <= $daysInMonth; $d++) {
            $date = $monthStart->copy()->day($d);
            $dayOfWeek = $date->dayOfWeek;
            $days[] = [
                'day' => $d,
                'date' => $date->toDateString(),
                'weekday' => self::DAY_SHORT_MAP[$dayOfWeek] ?? '',
                'is_weekend' => $dayOfWeek === 0 || $dayOfWeek === 6,
                'is_today' => $date->toDateString() === $todayIso,
            ];
        }

        $categories = Car::query()
            ->distinct()
            ->orderBy('category')
            ->pluck('category')
            ->values();

        $carQuery = Car::query()->orderBy('name')->orderBy('license_plate');

        if ($search !== '') {
            $like = '%'.strtolower($search).'%';
            $carQuery->where(function ($sub) use ($like): void {
                $sub->whereRaw('LOWER(name) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(brand) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(license_plate) LIKE ?', [$like]);
            });
        }

        if ($categoryFilter !== '' && $categoryFilter !== 'all') {
            $carQuery->where('category', $categoryFilter);
        } else {
            $categoryFilter = 'all';
        }

        if (in_array($statusFilter, ['available', 'rented', 'maintenance'], true)) {
            $carQuery->where('status', $statusFilter);
        } else {
            $statusFilter = 'all';
        }

        $cars = $carQuery->get();
        $carIds = $cars->pluck('id')->all();

        $bookings = $carIds === []
            ? collect()
            : Booking::query()
                ->with(['driver', 'user'])
                ->whereIn('car_id', $carIds)
                ->where('status', '!=', 'cancelled')
                ->whereDate('start_date', '<=', $monthEnd->toDateString())
                ->whereDate('end_date', '>=', $monthStart->toDateString())
                ->orderBy('start_date')
                ->orderBy('pickup_time')
                ->get();

        $bookingsByCar = $bookings->groupBy('car_id');
        $pendingHoldCutoff = now()->subHours(2);

        $totalEventsCount = 0;
        $ongoingEventsCount = 0;
        $scheduledCarsCount = 0;
        $totalBookedCarDays = 0;
        $conflictPairsCount = 0;

        $rows = $cars->map(function (Car $car) use (
            $bookingsByCar,
            $monthStart,
            $monthEnd,
            $daysInMonth,
            $pendingHoldCutoff,
            &$totalEventsCount,
            &$ongoingEventsCount,
            &$scheduledCarsCount,
            &$totalBookedCarDays,
            &$conflictPairsCount,
        ): array {
            $carBookings = $bookingsByCar->get($car->id, collect())->values();

            // Precompute exact time windows for active non-expired bookings to detect overlapping pairs
            $windows = [];
            $isActiveWindow = [];
            foreach ($carBookings as $idx => $bk) {
                $expiredHold = $bk->status === 'pending'
                    && $bk->created_at !== null
                    && $bk->created_at->lt($pendingHoldCutoff);
                $isActive = ! $expiredHold;
                $isActiveWindow[$idx] = $isActive;

                if ($isActive) {
                    [$wStart, $wEnd] = Car::resolveScheduleWindow(
                        $bk->start_date->toDateString(),
                        $bk->end_date->toDateString(),
                        $bk->pickup_time,
                        $bk->return_time,
                    );
                    $windows[$idx] = [$wStart, $wEnd->copy()->addMinutes(120)];
                }
            }

            $conflictingIndices = [];
            $bookingCount = $carBookings->count();
            for ($i = 0; $i < $bookingCount; $i++) {
                if (! $isActiveWindow[$i]) {
                    continue;
                }
                for ($j = $i + 1; $j < $bookingCount; $j++) {
                    if (! $isActiveWindow[$j]) {
                        continue;
                    }
                    if ($windows[$i][0]->lt($windows[$j][1]) && $windows[$i][1]->gt($windows[$j][0])) {
                        $conflictingIndices[$i] = true;
                        $conflictingIndices[$j] = true;
                        $conflictPairsCount++;
                    }
                }
            }

            $occupiedDaysMap = [];
            $rawEvents = [];

            foreach ($carBookings as $idx => $bk) {
                $bStart = $bk->start_date->copy()->startOfDay();
                $bEnd = $bk->end_date->copy()->startOfDay();

                $clampedStart = $bStart->lt($monthStart) ? $monthStart->copy() : $bStart;
                $clampedEnd = $bEnd->gt($monthEnd) ? $monthEnd->copy() : $bEnd;

                $clampedStartDay = max(1, min($daysInMonth, $clampedStart->day));
                $clampedEndDay = max($clampedStartDay, min($daysInMonth, $clampedEnd->day));

                for ($d = $clampedStartDay; $d <= $clampedEndDay; $d++) {
                    $occupiedDaysMap[$d] = true;
                }

                $totalEventsCount++;
                if ($bk->status === 'ongoing') {
                    $ongoingEventsCount++;
                }

                $rawEvents[] = [
                    'id' => $bk->id,
                    'booking_code' => $bk->booking_code,
                    'customer_name' => $bk->customer_name,
                    'customer_phone' => $bk->customer_phone,
                    'driver_name' => $bk->driver?->name,
                    'with_driver' => (bool) $bk->with_driver,
                    'status' => $bk->status,
                    'payment_status' => $bk->payment_status,
                    'start_date' => $bStart->toDateString(),
                    'end_date' => $bEnd->toDateString(),
                    'pickup_time' => $bk->pickup_time ?? '08:00',
                    'return_time' => $bk->return_time ?? '08:00',
                    'total_days' => $bk->total_days,
                    'total_price' => $bk->total_price,
                    'clamped_start_day' => $clampedStartDay,
                    'clamped_end_day' => $clampedEndDay,
                    'continues_before' => $bStart->lt($monthStart),
                    'continues_after' => $bEnd->gt($monthEnd),
                    'has_conflict' => isset($conflictingIndices[$idx]),
                    'is_expired_hold' => ! $isActiveWindow[$idx],
                ];
            }

            if ($rawEvents !== []) {
                $scheduledCarsCount++;
            }
            $totalBookedCarDays += count($occupiedDaysMap);

            // Stack overlapping/same-day-turnaround bars into clean non-overlapping visual lanes
            usort($rawEvents, function (array $a, array $b): int {
                if ($a['clamped_start_day'] !== $b['clamped_start_day']) {
                    return $a['clamped_start_day'] <=> $b['clamped_start_day'];
                }

                return $a['clamped_end_day'] <=> $b['clamped_end_day'];
            });

            /** @var array<int, int> $laneEndDays */
            $laneEndDays = [];
            $eventsWithLanes = [];

            foreach ($rawEvents as $ev) {
                $assignedLane = null;
                foreach ($laneEndDays as $laneIdx => $lastEndDay) {
                    if ($lastEndDay < $ev['clamped_start_day']) {
                        $assignedLane = $laneIdx;
                        $laneEndDays[$laneIdx] = $ev['clamped_end_day'];
                        break;
                    }
                }

                if ($assignedLane === null) {
                    $assignedLane = count($laneEndDays);
                    $laneEndDays[$assignedLane] = $ev['clamped_end_day'];
                }

                $ev['lane'] = $assignedLane;
                $eventsWithLanes[] = $ev;
            }

            return [
                'car' => [
                    'id' => $car->id,
                    'name' => $car->name,
                    'brand' => $car->brand,
                    'category' => $car->category,
                    'license_plate' => $car->license_plate,
                    'status' => $car->status,
                    'price_per_day' => $car->price_per_day,
                ],
                'events' => $eventsWithLanes,
                'lane_count' => max(1, count($laneEndDays)),
            ];
        })->values();

        $totalCarsCount = $cars->count();
        $totalCapacityCarDays = max(1, $totalCarsCount * $daysInMonth);
        $occupancyRate = $totalCarsCount > 0
            ? round(($totalBookedCarDays / $totalCapacityCarDays) * 100, 1)
            : 0.0;

        $monthLabel = MonthlyBookingCsvTemplate::indonesianMonthName($targetMonth->month).' '.$targetMonth->year;

        return Inertia::render('schedule/index', [
            'userRole' => $user->role,
            'isReadOnly' => $user->isOwner(),
            'month' => $targetMonth->format('Y-m'),
            'monthLabel' => $monthLabel,
            'prevMonth' => $targetMonth->copy()->subMonth()->format('Y-m'),
            'nextMonth' => $targetMonth->copy()->addMonth()->format('Y-m'),
            'daysInMonth' => $daysInMonth,
            'days' => $days,
            'rows' => $rows,
            'categories' => $categories,
            'stats' => [
                'total_cars' => $totalCarsCount,
                'scheduled_cars' => $scheduledCarsCount,
                'total_bookings' => $totalEventsCount,
                'ongoing_bookings' => $ongoingEventsCount,
                'conflict_count' => $conflictPairsCount,
                'occupancy_rate' => $occupancyRate,
            ],
            'filters' => [
                'search' => $search,
                'category' => $categoryFilter,
                'status' => $statusFilter,
            ],
        ]);
    }
}
