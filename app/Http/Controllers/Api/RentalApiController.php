<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Rental\StorePublicBookingRequest;
use App\Http\Resources\PublicBookingResource;
use App\Models\Booking;
use App\Models\Car;
use App\Services\BookingService;
use App\Services\RentalMetricsService;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RentalApiController extends Controller
{
    public function __construct(
        private readonly BookingService $bookingService,
        private readonly RentalMetricsService $metrics,
    ) {}

    private function ensureFleetSeeded(): void
    {
        if (app()->isProduction()) {
            return;
        }

        if (Car::query()->count() === 0) {
            app(DatabaseSeeder::class)->run();
        }
    }

    /**
     * Statistik katalog publik untuk aplikasi Mobile Android.
     * Metrik operasional internal (rented_cars, maintenance_cars, total_bookings, active_bookings)
     * tidak diekspos ke publik tanpa autentikasi staf internal.
     */
    public function stats(Request $request): JsonResponse
    {
        $this->ensureFleetSeeded();

        $publicData = $this->metrics->getPublicFleetSummary();
        $user = $request->user();

        if ($user !== null && ($user->isAdmin() || $user->isOwner() || $user->isMarketing())) {
            $carStats = $this->metrics->getCarStats();
            $bookingStats = $this->metrics->getBookingStats();

            $publicData['rented_cars'] = $carStats['rented_cars'];
            $publicData['maintenance_cars'] = $carStats['maintenance_cars'];
            $publicData['total_bookings'] = $bookingStats['total_bookings'];
            $publicData['active_bookings'] = $bookingStats['active_bookings'];
        }

        return response()->json([
            'status' => 'success',
            'app' => 'Elha RentCar Mobile API v1',
            'data' => $publicData,
        ]);
    }

    public function cars(Request $request): JsonResponse
    {
        $this->ensureFleetSeeded();

        $query = Car::query();

        $category = $request->query('category');
        if (is_string($category) && $category !== '' && $category !== 'all') {
            $query->where('category', $category);
        }

        $status = $request->query('status');
        if (is_string($status) && $status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        $transmission = $request->query('transmission');
        if (is_string($transmission) && $transmission !== '' && $transmission !== 'all') {
            $query->where('transmission', $transmission);
        }

        $perPage = max(1, min(50, (int) $request->integer('per_page', 20)));
        $paginator = $query->orderBy('price_per_day')->paginate($perPage);

        return response()->json([
            'status' => 'success',
            'count' => $paginator->count(),
            'total' => $paginator->total(),
            'data' => $paginator->items(),
            'pagination' => $this->metrics->formatPagination($paginator),
        ]);
    }

    public function showCar(Car $car): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => $car,
        ]);
    }

    public function storeBooking(StorePublicBookingRequest $request): JsonResponse
    {
        $this->ensureFleetSeeded();

        $booking = $this->bookingService->createBooking(
            $request->validated(),
            null,
            false,
            false,
            'Kantor Pusat Elha RentCar',
            'qris',
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Booking berhasil dibuat melalui Mobile API',
            'data' => PublicBookingResource::make($booking)->resolve($request),
        ], 201);
    }

    public function lookupBooking(Request $request, string $bookingCode): JsonResponse
    {
        $booking = Booking::query()
            ->with('car')
            ->where('booking_code', strtoupper(trim($bookingCode)))
            ->first();

        if ($booking === null) {
            return response()->json([
                'status' => 'error',
                'message' => 'Kode booking tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => PublicBookingResource::make($booking)->resolve($request),
        ]);
    }
}
