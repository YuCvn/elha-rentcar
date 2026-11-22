<?php

namespace App\Http\Controllers;

use App\Http\Requests\Rental\StorePublicBookingRequest;
use App\Http\Resources\PublicBookingResource;
use App\Models\Booking;
use App\Models\Car;
use App\Models\User;
use App\Services\BookingService;
use App\Services\RentalMetricsService;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class GuestController extends Controller
{
    public function __construct(
        private readonly BookingService $bookingService,
        private readonly RentalMetricsService $metrics,
    ) {}

    /**
     * Memastikan data armada terisi jika database masih kosong.
     */
    public function ensureFleetSeeded(): void
    {
        if (app()->isProduction()) {
            return;
        }

        if (Car::query()->count() === 0) {
            app(DatabaseSeeder::class)->run();
        }
    }

    /**
     * Halaman Utama Publik untuk Calon Pembeli (Guest).
     */
    public function welcome(Request $request): Response
    {
        $this->ensureFleetSeeded();

        $cars = Car::query()
            ->orderByRaw("CASE status WHEN 'available' THEN 1 WHEN 'rented' THEN 2 ELSE 3 END")
            ->orderBy('price_per_day')
            ->get();

        $lookupCode = trim((string) $request->query('code', ''));
        $lookedUpBooking = null;

        if ($lookupCode !== '') {
            $rateLimitKey = 'public-booking-lookup:'.$request->ip();
            if (RateLimiter::tooManyAttempts($rateLimitKey, 20)) {
                abort(429, 'Terlalu banyak percobaan pencarian kode pesanan. Silakan coba lagi dalam 1 menit.');
            }
            RateLimiter::hit($rateLimitKey, 60);

            $booking = Booking::query()
                ->with(['car', 'driver'])
                ->where('booking_code', strtoupper($lookupCode))
                ->first();

            if ($booking !== null) {
                $lookedUpBooking = PublicBookingResource::make($booking)->resolve($request);
            }
        }

        return Inertia::render('welcome', [
            'cars' => $cars,
            'lookupCode' => $lookupCode,
            'lookedUpBooking' => $lookedUpBooking,
            'stats' => $this->metrics->getPublicFleetSummary(),
        ]);
    }

    /**
     * Calon Pembeli membuat pesanan baru dari halaman Guest.
     * Pesanan otomatis berstatus 'pending' dan langsung masuk ke notifikasi Marketing.
     */
    public function storeBooking(StorePublicBookingRequest $request): RedirectResponse
    {
        $this->ensureFleetSeeded();

        $booking = $this->bookingService->createBooking(
            $request->validated(),
            null,
            true,
            true,
            'Kantor Elha Rent Car Subang',
            'transfer_bank',
        );

        return redirect()->route('public.bookings.payment', ['bookingCode' => $booking->booking_code])->with('toast', [
            'type' => 'success',
            'message' => "Pesanan {$booking->booking_code} berhasil dibuat! Silakan selesaikan pembayaran melalui Transfer Bank / QRIS resmi di halaman ini.",
        ]);
    }

    /**
     * Beralih peran untuk keperluan simulasi alur kerja (Guest, Marketing, Admin, Owner).
     */
    public function switchRole(Request $request): RedirectResponse
    {
        $this->ensureFleetSeeded();

        /** @var array{role: string} $validated */
        $validated = $request->validate([
            'role' => ['required', 'string', Rule::in(['admin', 'owner', 'marketing', 'guest'])],
        ]);

        $targetRole = $validated['role'];

        if ($targetRole === 'guest') {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return redirect()->route('home')->with('toast', [
                'type' => 'info',
                'message' => 'Anda sekarang berada di Halaman Guest (Calon Pembeli). Silakan pilih & pesan mobil.',
            ]);
        }

        $emailMap = [
            'admin' => 'admin@elha.co.id',
            'owner' => 'owner@elha.co.id',
            'marketing' => 'marketing@elha.co.id',
        ];

        $email = $emailMap[$targetRole] ?? 'admin@elha.co.id';
        $user = User::query()->where('email', $email)->first();

        if ($user !== null) {
            Auth::login($user);
            $request->session()->regenerate();
            $roleLabel = match ($user->role) {
                'owner' => 'Owner / Direktur',
                'marketing' => 'Marketing & Sales',
                default => 'Admin Operasional',
            };

            return redirect()->route('dashboard')->with('toast', [
                'type' => 'success',
                'message' => "Berhasil beralih akun ke {$roleLabel} ({$user->name}).",
            ]);
        }

        return back();
    }
}
