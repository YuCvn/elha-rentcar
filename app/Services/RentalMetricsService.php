<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Car;
use App\Models\Driver;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use stdClass;

class RentalMetricsService
{
    /**
     * Format pagination metadata consistently for Inertia and API JSON responses.
     *
     * @template TKey of array-key
     * @template TValue
     *
     * @param  LengthAwarePaginator<TKey, TValue>  $paginator
     * @return array{
     *     current_page: int,
     *     last_page: int,
     *     per_page: int,
     *     total: int,
     *     from: int|null,
     *     to: int|null,
     *     prev_page_url: string|null,
     *     next_page_url: string|null
     * }
     */
    public function formatPagination(LengthAwarePaginator $paginator): array
    {
        return [
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'per_page' => $paginator->perPage(),
            'total' => $paginator->total(),
            'from' => $paginator->firstItem(),
            'to' => $paginator->lastItem(),
            'prev_page_url' => $paginator->previousPageUrl(),
            'next_page_url' => $paginator->nextPageUrl(),
        ];
    }

    /**
     * Public-safe fleet counters (never exposes internal booking or operational metrics).
     *
     * @return array{total_cars: int, available_cars: int, total_trips: int, avg_rating: float}
     */
    public function getPublicFleetSummary(): array
    {
        /** @var stdClass|null $row */
        $row = Car::query()
            ->selectRaw(
                'COUNT(*) as total_cars, '
                .'COALESCE(SUM(CASE WHEN status = ? THEN 1 ELSE 0 END), 0) as available_cars, '
                .'COALESCE(SUM(total_trips), 0) as total_trips, '
                .'AVG(rating) as avg_rating',
                ['available'],
            )
            ->toBase()
            ->first();

        return [
            'total_cars' => (int) ($row->total_cars ?? 0),
            'available_cars' => (int) ($row->available_cars ?? 0),
            'total_trips' => (int) ($row->total_trips ?? 0),
            'avg_rating' => round((float) ($row->avg_rating ?? 4.95), 2),
        ];
    }

    /**
     * Fleet readiness counters computed via a single SQL query.
     *
     * @return array{total_cars: int, available_cars: int, rented_cars: int, maintenance_cars: int}
     */
    public function getCarStats(): array
    {
        /** @var stdClass|null $row */
        $row = Car::query()
            ->selectRaw(
                'COUNT(*) as total_cars, '
                .'COALESCE(SUM(CASE WHEN status = ? THEN 1 ELSE 0 END), 0) as available_cars, '
                .'COALESCE(SUM(CASE WHEN status = ? THEN 1 ELSE 0 END), 0) as rented_cars, '
                .'COALESCE(SUM(CASE WHEN status = ? THEN 1 ELSE 0 END), 0) as maintenance_cars',
                ['available', 'rented', 'maintenance'],
            )
            ->toBase()
            ->first();

        return [
            'total_cars' => (int) ($row->total_cars ?? 0),
            'available_cars' => (int) ($row->available_cars ?? 0),
            'rented_cars' => (int) ($row->rented_cars ?? 0),
            'maintenance_cars' => (int) ($row->maintenance_cars ?? 0),
        ];
    }

    /**
     * Booking & revenue metrics aggregated directly in SQL.
     *
     * @return array{
     *     total_bookings: int,
     *     active_bookings: int,
     *     waiting_admin_count: int,
     *     new_leads_count: int,
     *     paid_revenue: int,
     *     dp_revenue: int,
     *     potential_revenue: int,
     *     driver_revenue: int,
     *     car_only_revenue: int
     * }
     */
    public function getBookingStats(?int $marketingUserId = null): array
    {
        $query = Booking::query()->toBase();

        if ($marketingUserId !== null) {
            $query->where('user_id', $marketingUserId);
        }

        /** @var stdClass|null $row */
        $row = $query
            ->selectRaw(
                'COUNT(*) as total_bookings, '
                ."COALESCE(SUM(CASE WHEN status IN ('pending', 'waiting_admin', 'confirmed', 'ongoing') THEN 1 ELSE 0 END), 0) as active_bookings, "
                ."COALESCE(SUM(CASE WHEN status = 'waiting_admin' THEN 1 ELSE 0 END), 0) as waiting_admin_count, "
                ."COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) as new_leads_count, "
                ."COALESCE(SUM(CASE WHEN payment_status = 'paid' AND status != 'cancelled' THEN COALESCE(NULLIF(paid_amount, 0), total_price) ELSE 0 END), 0) as paid_revenue, "
                ."COALESCE(SUM(CASE WHEN payment_status = 'dp' AND status != 'cancelled' THEN COALESCE(NULLIF(paid_amount, 0), NULLIF(dp_amount, 0), ROUND(total_price * 0.5, 0)) ELSE 0 END), 0) as dp_revenue, "
                ."COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_price ELSE 0 END), 0) as potential_revenue, "
                ."COALESCE(SUM(CASE WHEN status != 'cancelled' AND with_driver = 1 THEN driver_fee_total ELSE 0 END), 0) as driver_revenue",
            )
            ->first();

        $potentialRevenue = (int) ($row->potential_revenue ?? 0);
        $driverRevenue = (int) ($row->driver_revenue ?? 0);

        $newLeadsCount = (int) ($row->new_leads_count ?? 0);
        if ($marketingUserId !== null) {
            $newLeadsCount = Booking::query()
                ->where('status', 'pending')
                ->where(function ($sub) use ($marketingUserId): void {
                    $sub->whereNull('user_id')
                        ->orWhere('user_id', $marketingUserId);
                })
                ->count();
        }

        return [
            'total_bookings' => (int) ($row->total_bookings ?? 0),
            'active_bookings' => (int) ($row->active_bookings ?? 0),
            'waiting_admin_count' => (int) ($row->waiting_admin_count ?? 0),
            'new_leads_count' => $newLeadsCount,
            'paid_revenue' => (int) ($row->paid_revenue ?? 0),
            'dp_revenue' => (int) round((float) ($row->dp_revenue ?? 0)),
            'potential_revenue' => $potentialRevenue,
            'driver_revenue' => $driverRevenue,
            'car_only_revenue' => max(0, $potentialRevenue - $driverRevenue),
        ];
    }

    /**
     * Booking status tab counters for `/bookings` computed in a single SQL query.
     *
     * @return array{
     *     total: int,
     *     pending: int,
     *     waiting_admin: int,
     *     confirmed: int,
     *     ongoing: int,
     *     completed: int,
     *     cancelled: int
     * }
     */
    public function getBookingStatusCounts(?int $marketingUserId = null): array
    {
        $query = Booking::query()->toBase();

        if ($marketingUserId !== null) {
            $query->where(function ($sub) use ($marketingUserId): void {
                $sub->where('user_id', $marketingUserId)
                    ->orWhere(function ($leadSub): void {
                        $leadSub->whereNull('user_id')->where('status', 'pending');
                    });
            });
        }

        /** @var stdClass|null $row */
        $row = $query
            ->selectRaw(
                'COUNT(*) as total, '
                ."COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) as pending_count, "
                ."COALESCE(SUM(CASE WHEN status = 'waiting_admin' THEN 1 ELSE 0 END), 0) as waiting_admin_count, "
                ."COALESCE(SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END), 0) as confirmed_count, "
                ."COALESCE(SUM(CASE WHEN status = 'ongoing' THEN 1 ELSE 0 END), 0) as ongoing_count, "
                ."COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) as completed_count, "
                ."COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) as cancelled_count",
            )
            ->first();

        return [
            'total' => (int) ($row->total ?? 0),
            'pending' => (int) ($row->pending_count ?? 0),
            'waiting_admin' => (int) ($row->waiting_admin_count ?? 0),
            'confirmed' => (int) ($row->confirmed_count ?? 0),
            'ongoing' => (int) ($row->ongoing_count ?? 0),
            'completed' => (int) ($row->completed_count ?? 0),
            'cancelled' => (int) ($row->cancelled_count ?? 0),
        ];
    }

    /**
     * User role breakdown counts aggregated via SQL.
     *
     * @return array{total: int, owner: int, admin: int, marketing: int}
     */
    public function getUserRoleCounts(): array
    {
        /** @var stdClass|null $row */
        $row = User::query()
            ->whereIn('role', ['owner', 'admin', 'marketing'])
            ->selectRaw(
                'COUNT(*) as total, '
                ."COALESCE(SUM(CASE WHEN role = 'owner' THEN 1 ELSE 0 END), 0) as owner_count, "
                ."COALESCE(SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END), 0) as admin_count, "
                ."COALESCE(SUM(CASE WHEN role = 'marketing' THEN 1 ELSE 0 END), 0) as marketing_count",
            )
            ->toBase()
            ->first();

        return [
            'total' => (int) ($row->total ?? 0),
            'owner' => (int) ($row->owner_count ?? 0),
            'admin' => (int) ($row->admin_count ?? 0),
            'marketing' => (int) ($row->marketing_count ?? 0),
        ];
    }

    /**
     * Build dashboard Inertia props for Owner, Marketing, or Admin using SQL aggregations and bounded lists.
     *
     * @return array<string, mixed>
     */
    public function buildDashboardProps(User $user): array
    {
        $isMarketing = $user->isMarketing();
        $carStats = $this->getCarStats();
        $bookingStats = $this->getBookingStats($isMarketing ? $user->id : null);

        if ($isMarketing) {
            $stats = array_merge([
                'total_cars' => $carStats['available_cars'],
                'available_cars' => $carStats['available_cars'],
                'rented_cars' => 0,
                'maintenance_cars' => 0,
            ], $bookingStats, [
                'utilization_rate' => 0,
            ]);
        } else {
            $totalCars = max(1, $carStats['total_cars']);
            $utilizationRate = round(($carStats['rented_cars'] / $totalCars) * 100, 1);

            $stats = array_merge($carStats, $bookingStats, [
                'utilization_rate' => $utilizationRate,
            ]);
        }

        $recentBookings = Booking::query()
            ->with(['car', 'user'])
            ->when($isMarketing, fn ($query) => $query->where('user_id', $user->id))
            ->latest()
            ->limit(15)
            ->get();

        $pendingLeads = Booking::query()
            ->with(['car', 'user'])
            ->where('status', 'pending')
            ->when($isMarketing, function ($query) use ($user): void {
                $query->where(function ($sub) use ($user): void {
                    $sub->whereNull('user_id')
                        ->orWhere('user_id', $user->id);
                });
            })
            ->latest()
            ->limit(15)
            ->get();

        $waitingAdminBookings = Booking::query()
            ->with(['car', 'user'])
            ->where('status', 'waiting_admin')
            ->when($isMarketing, fn ($query) => $query->where('user_id', $user->id))
            ->latest()
            ->limit(15)
            ->get();

        $cars = Car::query()
            ->when($isMarketing, fn ($query) => $query->where('status', 'available'))
            ->orderBy('name')
            ->limit(50)
            ->get();

        $topCars = Car::query()
            ->withCount('bookings')
            ->when($isMarketing, fn ($query) => $query->where('status', 'available'))
            ->orderByDesc('total_trips')
            ->orderByDesc('bookings_count')
            ->limit(5)
            ->get();

        $props = [
            'userRole' => $user->role,
            'stats' => $stats,
            'recentBookings' => $recentBookings,
            'pendingLeads' => $pendingLeads,
            'waitingAdminBookings' => $waitingAdminBookings,
            'topCars' => $topCars,
            'cars' => $cars,
        ];

        if ($isMarketing) {
            $props['confirmedBookings'] = Booking::query()
                ->with(['car', 'user'])
                ->where('user_id', $user->id)
                ->whereIn('status', ['confirmed', 'ongoing', 'completed'])
                ->latest()
                ->limit(15)
                ->get();
        }

        return $props;
    }

    /**
     * Build paginated & server-filtered bookings index props for Owner, Marketing, or Admin.
     *
     * @return array<string, mixed>
     */
    public function buildBookingsProps(User $user, Request $request): array
    {
        $isMarketing = $user->isMarketing();
        $perPage = max(5, min(50, (int) $request->integer('per_page', 20)));
        $search = trim((string) $request->query('search', ''));
        $statusFilter = trim((string) $request->query('status', 'all'));

        $query = Booking::query()
            ->with(['car', 'user', 'driver'])
            ->latest();

        if ($isMarketing) {
            $query->where(function ($sub) use ($user): void {
                $sub->where('user_id', $user->id)
                    ->orWhere(function ($leadSub): void {
                        $leadSub->whereNull('user_id')->where('status', 'pending');
                    });
            });
        }

        if ($search !== '') {
            $like = '%'.strtolower($search).'%';
            $query->where(function ($sub) use ($like): void {
                $sub->whereRaw('LOWER(booking_code) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(customer_name) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(customer_phone) LIKE ?', [$like])
                    ->orWhereRaw("LOWER(COALESCE(customer_address, '')) LIKE ?", [$like])
                    ->orWhereHas('car', function ($carSub) use ($like): void {
                        $carSub->withTrashed()
                            ->whereRaw('LOWER(name) LIKE ?', [$like])
                            ->orWhereRaw('LOWER(license_plate) LIKE ?', [$like]);
                    });
            });
        }

        $allowedStatuses = ['pending', 'waiting_admin', 'confirmed', 'ongoing', 'completed', 'cancelled'];
        if (in_array($statusFilter, $allowedStatuses, true)) {
            $query->where('status', $statusFilter);
        } else {
            $statusFilter = 'all';
        }

        $paginator = $query->paginate($perPage)->withQueryString();

        $cars = Car::query()
            ->when($isMarketing, fn ($carQuery) => $carQuery->where('status', 'available'))
            ->orderBy('name')
            ->get();

        $drivers = Driver::query()
            ->orderBy('name')
            ->get(['id', 'name', 'phone', 'license_number', 'license_type', 'status', 'daily_commission_rate']);

        return [
            'userRole' => $user->role,
            'isReadOnly' => $user->isOwner(),
            'currentUserId' => $user->id,
            'bookings' => $paginator->items(),
            'pagination' => $this->formatPagination($paginator),
            'cars' => $cars,
            'drivers' => $drivers,
            'stats' => $this->getBookingStatusCounts($isMarketing ? $user->id : null),
            'filters' => [
                'search' => $search,
                'status' => $statusFilter,
            ],
        ];
    }

    /**
     * Build paginated & server-filtered fleet management/catalog props based on user role.
     *
     * @return array<string, mixed>
     */
    public function buildFleetProps(User $user, Request $request): array
    {
        $perPage = max(6, min(48, (int) $request->integer('per_page', 24)));
        $search = trim((string) $request->query('search', ''));

        if ($user->isMarketing()) {
            $categoryFilter = trim((string) $request->query('category', 'all'));
            $categories = Car::query()
                ->where('status', 'available')
                ->distinct()
                ->orderBy('category')
                ->pluck('category')
                ->values()
                ->all();

            $query = Car::query()
                ->where('status', 'available')
                ->orderBy('price_per_day');

            if ($search !== '') {
                $like = '%'.strtolower($search).'%';
                $query->where(function ($sub) use ($like): void {
                    $sub->whereRaw('LOWER(name) LIKE ?', [$like])
                        ->orWhereRaw('LOWER(brand) LIKE ?', [$like])
                        ->orWhereRaw('LOWER(license_plate) LIKE ?', [$like]);
                });
            }

            if ($categoryFilter !== '' && $categoryFilter !== 'all') {
                $query->where('category', $categoryFilter);
            } else {
                $categoryFilter = 'all';
            }

            $paginator = $query->paginate($perPage)->withQueryString();

            return [
                'cars' => $paginator->items(),
                'pagination' => $this->formatPagination($paginator),
                'categories' => $categories,
                'filters' => [
                    'search' => $search,
                    'category' => $categoryFilter,
                ],
                'stats' => [
                    'total_ready' => Car::query()->where('status', 'available')->count(),
                ],
            ];
        }

        $statusFilter = trim((string) $request->query('status', 'all'));

        if ($statusFilter === 'archived') {
            $query = Car::onlyTrashed()
                ->withCount('bookings')
                ->orderByDesc('deleted_at');
        } else {
            $query = Car::query()
                ->withCount('bookings')
                ->orderBy('name');

            if (in_array($statusFilter, ['available', 'rented', 'maintenance'], true)) {
                $query->where('status', $statusFilter);
            } else {
                $statusFilter = 'all';
            }
        }

        if ($search !== '') {
            $like = '%'.strtolower($search).'%';
            $query->where(function ($sub) use ($like): void {
                $sub->whereRaw('LOWER(name) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(brand) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(license_plate) LIKE ?', [$like]);
            });
        }

        $paginator = $query->paginate($perPage)->withQueryString();
        $carStats = $this->getCarStats();

        $allCars = Car::query()
            ->orderBy('name')
            ->get();

        return [
            'userRole' => $user->role,
            'isReadOnly' => $user->isOwner(),
            'cars' => $paginator->items(),
            'allCars' => $allCars,
            'archivedCount' => Car::onlyTrashed()->count(),
            'pagination' => $this->formatPagination($paginator),
            'filters' => [
                'search' => $search,
                'status' => $statusFilter,
            ],
            'stats' => [
                'total' => $carStats['total_cars'],
                'available' => $carStats['available_cars'],
                'rented' => $carStats['rented_cars'],
                'maintenance' => $carStats['maintenance_cars'],
            ],
        ];
    }
}
