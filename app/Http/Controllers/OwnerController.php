<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\User;
use App\Services\RentalMetricsService;
use App\Services\Reports\MonthlyBookingCsvTemplate;
use App\Services\Reports\MonthlyBookingXlsxTemplate;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class OwnerController extends Controller
{
    public function __construct(
        private readonly RentalMetricsService $metrics,
        private readonly MonthlyBookingCsvTemplate $csvTemplate,
        private readonly MonthlyBookingXlsxTemplate $xlsxTemplate,
    ) {}

    /**
     * Memastikan hanya Owner yang dapat mengakses fitur ini.
     */
    private function ensureIsOwner(Request $request): void
    {
        /** @var User|null $user */
        $user = $request->user();

        if ($user === null || ! $user->isOwner()) {
            abort(403, 'Hanya Owner / Direktur yang memiliki hak akses ke fitur ini.');
        }
    }

    /**
     * Halaman Khusus Owner: Manajemen Akun Staf (/users).
     * Melihat semua akun Owner, Admin, dan Marketing secara terpaginasi.
     */
    public function users(Request $request): Response
    {
        $this->ensureIsOwner($request);

        $perPage = max(5, min(50, (int) $request->integer('per_page', 20)));
        $search = trim((string) $request->query('search', ''));
        $roleFilter = trim((string) $request->query('role', 'all'));

        $query = User::query()
            ->whereIn('role', ['owner', 'admin', 'marketing'])
            ->withCount('bookings');

        if ($search !== '') {
            $like = '%'.strtolower($search).'%';
            $query->where(function ($sub) use ($like): void {
                $sub->whereRaw('LOWER(name) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(email) LIKE ?', [$like])
                    ->orWhereRaw("LOWER(COALESCE(phone, '')) LIKE ?", [$like]);
            });
        }

        if (in_array($roleFilter, ['owner', 'admin', 'marketing'], true)) {
            $query->where('role', $roleFilter);
        } else {
            $roleFilter = 'all';
        }

        $paginator = $query
            ->orderByRaw("CASE role WHEN 'owner' THEN 1 WHEN 'admin' THEN 2 WHEN 'marketing' THEN 3 ELSE 4 END")
            ->orderBy('name')
            ->paginate($perPage)
            ->withQueryString();

        return Inertia::render('users/index', [
            'users' => $paginator->items(),
            'pagination' => $this->metrics->formatPagination($paginator),
            'stats' => $this->metrics->getUserRoleCounts(),
            'filters' => [
                'search' => $search,
                'role' => $roleFilter,
            ],
        ]);
    }

    /**
     * Owner mendaftarkan akun staf baru (Admin atau Marketing).
     */
    public function storeUser(Request $request): RedirectResponse
    {
        $this->ensureIsOwner($request);

        /** @var array{
         *   name: string,
         *   email: string,
         *   phone?: string|null,
         *   role: string,
         *   password: string
         * } $validated
         */
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:150', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:30'],
            'role' => ['required', 'string', Rule::in(['admin', 'marketing'])],
            'password' => ['required', 'string', Password::default()],
        ]);

        $user = User::query()->create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'role' => $validated['role'],
            'password' => Hash::make($validated['password']),
        ]);
        $user->markEmailAsVerified();

        $roleLabel = $user->role === 'marketing' ? 'Marketing' : 'Admin';

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Akun staf {$roleLabel} ({$user->name}) berhasil didaftarkan!",
        ]);
    }

    /**
     * Owner mengubah peran akun staf (Admin <-> Marketing).
     * Melarang Owner menurunkan role akunnya sendiri (Self-Demotion).
     */
    public function updateUserRole(Request $request, User $user): RedirectResponse
    {
        $this->ensureIsOwner($request);

        /** @var User $currentUser */
        $currentUser = $request->user();

        /** @var array{role: string} $validated */
        $validated = $request->validate([
            'role' => ['required', 'string', Rule::in(['admin', 'marketing', 'owner'])],
        ]);

        if ($user->id === $currentUser->id && $validated['role'] !== 'owner') {
            abort(403, 'Anda tidak dapat menurunkan peran (role) akun Owner Anda sendiri.');
        }

        if ($user->isOwner() && $validated['role'] !== 'owner') {
            $ownerCount = User::query()->where('role', 'owner')->count();
            if ($ownerCount <= 1) {
                abort(403, 'Sistem harus memiliki minimal satu akun Owner aktif.');
            }
        }

        $user->update(['role' => $validated['role']]);

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Peran akun {$user->name} berhasil diperbarui menjadi {$validated['role']}.",
        ]);
    }

    /**
     * Owner menghapus akun staf.
     */
    public function destroyUser(Request $request, User $user): RedirectResponse
    {
        $this->ensureIsOwner($request);

        /** @var User $currentUser */
        $currentUser = $request->user();

        if ($user->id === $currentUser->id) {
            abort(403, 'Anda tidak dapat menghapus akun Anda sendiri.');
        }

        $name = $user->name;
        $user->delete();

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Akun staf {$name} berhasil dihapus dari sistem.",
        ]);
    }

    /**
     * Owner mendownload file rekap transaksi bulanan (.xlsx Excel rapi atau .csv).
     */
    public function exportMonthlyReport(Request $request): StreamedResponse
    {
        $this->ensureIsOwner($request);

        $month = (string) $request->query('month', now()->format('Y-m'));
        $year = (string) $request->query('year', now()->format('Y'));
        $template = (string) $request->query('template', 'detailed');
        $format = (string) $request->query('format', 'excel');

        $resolvedTemplate = in_array($template, ['detailed', 'financial'], true) ? $template : 'detailed';
        $resolvedFormat = in_array($format, ['xlsx', 'excel', 'standard'], true) ? $format : 'excel';

        $query = Booking::query()->with(['car', 'user'])->orderByDesc('created_at')->orderByDesc('id');

        if ($month !== 'all' && preg_match('/^\d{4}-\d{2}$/', $month)) {
            $carbonMonth = Carbon::createFromFormat('Y-m', $month);
            if ($carbonMonth instanceof Carbon) {
                $query->whereBetween('start_date', [
                    $carbonMonth->startOfMonth()->toDateString(),
                    $carbonMonth->copy()->endOfMonth()->toDateString(),
                ]);
                $periodLabel = MonthlyBookingCsvTemplate::indonesianMonthName($carbonMonth->month).' '.$carbonMonth->year;
            } else {
                $periodLabel = "Bulan {$month}";
            }
            $fileSuffix = $month;
        } elseif ($month !== 'all' && ctype_digit($month) && (int) $month >= 1 && (int) $month <= 12) {
            $resolvedYear = ctype_digit($year) ? (int) $year : (int) now()->format('Y');
            $monthInt = (int) $month;
            $carbonMonth = Carbon::createFromDate($resolvedYear, $monthInt, 1);
            $query->whereBetween('start_date', [
                $carbonMonth->copy()->startOfMonth()->toDateString(),
                $carbonMonth->copy()->endOfMonth()->toDateString(),
            ]);
            $periodLabel = MonthlyBookingCsvTemplate::indonesianMonthName($monthInt)." {$resolvedYear}";
            $fileSuffix = sprintf('%04d-%02d', $resolvedYear, $monthInt);
        } elseif ($year !== 'all' && ctype_digit($year)) {
            $query->whereYear('start_date', (int) $year);
            $periodLabel = "Tahun {$year}";
            $fileSuffix = $year;
        } else {
            $periodLabel = 'Seluruh Periode';
            $fileSuffix = 'semua';
        }

        $filePrefix = $resolvedTemplate === 'financial'
            ? 'ringkasan-keuangan-elha'
            : 'rekap-lengkap-elha';

        /** @var User|null $currentUser */
        $currentUser = $request->user();

        if ($resolvedFormat === 'xlsx') {
            return $this->xlsxTemplate->stream(
                $query,
                $periodLabel,
                "{$filePrefix}-{$fileSuffix}.xlsx",
                $resolvedTemplate,
                $currentUser?->name,
            );
        }

        return $this->csvTemplate->stream(
            $query,
            $periodLabel,
            "{$filePrefix}-{$fileSuffix}.csv",
            $resolvedTemplate,
            $resolvedFormat,
            $currentUser?->name,
        );
    }
}
