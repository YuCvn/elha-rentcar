<?php

namespace App\Http\Controllers;

use App\Http\Requests\Rental\SaveDriverRequest;
use App\Models\Booking;
use App\Models\Driver;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use stdClass;

class DriverController extends Controller
{
    /**
     * Render master driver directory, dispatch queue, and monthly commission recap.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Driver::class);

        /** @var User $user */
        $user = $request->user();
        $search = trim((string) $request->query('search', ''));
        $statusFilter = trim((string) $request->query('status', 'all'));
        $monthParam = trim((string) $request->query('month', 'all'));
        $yearParam = trim((string) $request->query('year', (string) now('Asia/Jakarta')->year));

        $driverQuery = Driver::query()->orderBy('name');

        if ($statusFilter === 'archived' && $user->isAdmin()) {
            $driverQuery->onlyTrashed();
        } elseif (in_array($statusFilter, ['available', 'on_duty', 'off_duty'], true)) {
            $driverQuery->where('status', $statusFilter);
        } else {
            $statusFilter = 'all';
        }

        if ($search !== '') {
            $like = '%'.strtolower($search).'%';
            $driverQuery->where(function ($sub) use ($like): void {
                $sub->whereRaw('LOWER(name) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(phone) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(license_number) LIKE ?', [$like]);
            });
        }

        $drivers = $driverQuery->get();

        // Period scoping for commission & trip aggregation (non-cancelled bookings with an assigned driver)
        $periodBase = Booking::query()
            ->whereNotNull('driver_id')
            ->where('status', '!=', 'cancelled');

        $resolvedMonth = ($monthParam !== 'all' && ctype_digit($monthParam) && (int) $monthParam >= 1 && (int) $monthParam <= 12)
            ? (int) $monthParam
            : null;
        $resolvedYear = ($yearParam !== 'all' && ctype_digit($yearParam))
            ? (int) $yearParam
            : null;

        if ($resolvedYear !== null) {
            $periodBase->whereYear('start_date', $resolvedYear);
        }
        if ($resolvedMonth !== null) {
            $periodBase->whereMonth('start_date', $resolvedMonth);
        }

        /** @var Collection<int, stdClass> $aggregates */
        $aggregates = (clone $periodBase)
            ->toBase()
            ->selectRaw(
                'driver_id, '
                .'COUNT(*) as trips_count, '
                ."COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) as completed_trips_count, "
                ."COALESCE(SUM(CASE WHEN status IN ('waiting_admin', 'confirmed', 'ongoing') THEN 1 ELSE 0 END), 0) as active_trips_count, "
                .'COALESCE(SUM(driver_commission_amount), 0) as total_commission, '
                ."COALESCE(SUM(CASE WHEN driver_commission_status = 'paid' THEN driver_commission_amount ELSE 0 END), 0) as paid_commission, "
                ."COALESCE(SUM(CASE WHEN driver_commission_status != 'paid' THEN driver_commission_amount ELSE 0 END), 0) as pending_commission",
            )
            ->groupBy('driver_id')
            ->get()
            ->keyBy('driver_id');

        $enrichedDrivers = $drivers->map(function (Driver $driver) use ($aggregates): array {
            /** @var stdClass|null $agg */
            $agg = $aggregates->get($driver->id);

            return array_merge($driver->toArray(), [
                'trips_count' => (int) ($agg->trips_count ?? 0),
                'completed_trips_count' => (int) ($agg->completed_trips_count ?? 0),
                'active_trips_count' => (int) ($agg->active_trips_count ?? 0),
                'total_commission' => (int) ($agg->total_commission ?? 0),
                'paid_commission' => (int) ($agg->paid_commission ?? 0),
                'pending_commission' => (int) ($agg->pending_commission ?? 0),
            ]);
        })->values();

        /** @var stdClass|null $summaryRow */
        $summaryRow = (clone $periodBase)
            ->toBase()
            ->selectRaw(
                'COALESCE(SUM(driver_commission_amount), 0) as total_commission, '
                ."COALESCE(SUM(CASE WHEN driver_commission_status = 'paid' THEN driver_commission_amount ELSE 0 END), 0) as paid_commission, "
                ."COALESCE(SUM(CASE WHEN driver_commission_status != 'paid' THEN driver_commission_amount ELSE 0 END), 0) as pending_commission",
            )
            ->first();

        /** @var stdClass|null $driverCounts */
        $driverCounts = Driver::query()
            ->toBase()
            ->selectRaw(
                'COUNT(*) as total_drivers, '
                ."COALESCE(SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END), 0) as available_drivers, "
                ."COALESCE(SUM(CASE WHEN status = 'on_duty' THEN 1 ELSE 0 END), 0) as on_duty_drivers",
            )
            ->first();

        $unassignedBookings = Booking::query()
            ->with(['car'])
            ->where('with_driver', true)
            ->whereNull('driver_id')
            ->whereIn('status', ['pending', 'waiting_admin', 'confirmed', 'ongoing'])
            ->orderBy('start_date')
            ->limit(25)
            ->get();

        $commissionBookings = (clone $periodBase)
            ->with(['car', 'driver'])
            ->where('driver_commission_amount', '>', 0)
            ->latest('start_date')
            ->latest('id')
            ->limit(40)
            ->get();

        $archivedCount = $user->isAdmin() ? Driver::onlyTrashed()->count() : 0;

        return Inertia::render('drivers/index', [
            'userRole' => $user->role,
            'isReadOnly' => ! $user->isAdmin(),
            'drivers' => $enrichedDrivers,
            'allActiveDrivers' => Driver::query()
                ->where('status', '!=', 'off_duty')
                ->orderBy('name')
                ->get(['id', 'name', 'phone', 'license_number', 'license_type', 'status', 'daily_commission_rate']),
            'unassignedBookings' => $unassignedBookings,
            'commissionBookings' => $commissionBookings,
            'archivedCount' => $archivedCount,
            'stats' => [
                'total_drivers' => (int) ($driverCounts->total_drivers ?? 0),
                'available_drivers' => (int) ($driverCounts->available_drivers ?? 0),
                'on_duty_drivers' => (int) ($driverCounts->on_duty_drivers ?? 0),
                'unassigned_count' => Booking::query()
                    ->where('with_driver', true)
                    ->whereNull('driver_id')
                    ->whereIn('status', ['pending', 'waiting_admin', 'confirmed', 'ongoing'])
                    ->count(),
                'total_commission' => (int) ($summaryRow->total_commission ?? 0),
                'paid_commission' => (int) ($summaryRow->paid_commission ?? 0),
                'pending_commission' => (int) ($summaryRow->pending_commission ?? 0),
            ],
            'filters' => [
                'search' => $search,
                'status' => $statusFilter,
                'month' => $resolvedMonth !== null ? (string) $resolvedMonth : 'all',
                'year' => $resolvedYear !== null ? (string) $resolvedYear : 'all',
            ],
        ]);
    }

    /**
     * Create a new driver profile.
     */
    public function store(SaveDriverRequest $request): RedirectResponse
    {
        Gate::authorize('create', Driver::class);

        $driver = Driver::query()->create($request->validated());

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Data sopir {$driver->name} berhasil ditambahkan.",
        ]);
    }

    /**
     * Update an existing driver profile.
     */
    public function update(SaveDriverRequest $request, Driver $driver): RedirectResponse
    {
        Gate::authorize('update', $driver);

        $driver->update($request->validated());

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Profil sopir {$driver->name} berhasil diperbarui.",
        ]);
    }

    /**
     * Archive (soft-delete) a driver when no active trips exist.
     */
    public function destroy(Driver $driver): RedirectResponse
    {
        Gate::authorize('delete', $driver);

        $hasActiveAssignments = $driver->bookings()
            ->whereIn('status', ['waiting_admin', 'confirmed', 'ongoing'])
            ->exists();

        if ($hasActiveAssignments) {
            abort(422, "Sopir {$driver->name} masih memiliki jadwal tugas aktif (Menunggu Admin / Terkonfirmasi / Sedang Berjalan) dan tidak dapat diarsipkan.");
        }

        $name = $driver->name;
        $driver->delete();

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Sopir {$name} berhasil diarsipkan.",
        ]);
    }

    /**
     * Restore a soft-deleted driver back into active roster.
     */
    public function restore(int $driverId): RedirectResponse
    {
        $driver = Driver::onlyTrashed()->findOrFail($driverId);
        Gate::authorize('restore', $driver);

        $driver->restore();

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Sopir {$driver->name} berhasil dipulihkan ke daftar aktif.",
        ]);
    }

    /**
     * Mark driver commission for a specific booking as paid.
     */
    public function markCommissionPaid(Booking $booking): RedirectResponse
    {
        Gate::authorize('payCommission', Driver::class);

        if ($booking->driver_id === null) {
            abort(422, 'Pesanan ini belum memiliki sopir yang ditugaskan.');
        }

        if ($booking->status === 'cancelled') {
            abort(422, 'Komisi tidak dapat dibayarkan pada pesanan yang dibatalkan.');
        }

        $booking->update([
            'driver_commission_status' => 'paid',
            'driver_commission_paid_at' => now(),
        ]);

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Komisi sopir untuk pesanan {$booking->booking_code} ditandai sudah dibayar.",
        ]);
    }
}
