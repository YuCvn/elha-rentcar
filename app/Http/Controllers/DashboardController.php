<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\RentalMetricsService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __construct(
        private readonly RentalMetricsService $metrics,
    ) {}

    /**
     * Render the role-appropriate dashboard view using SQL aggregations.
     */
    public function index(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();

        return Inertia::render('dashboard', $this->metrics->buildDashboardProps($user));
    }

    /**
     * Render paginated booking transactions scoped to the user's role.
     */
    public function bookings(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();

        return Inertia::render('bookings/index', $this->metrics->buildBookingsProps($user, $request));
    }

    /**
     * Render paginated fleet catalog/management page based on user role.
     */
    public function fleet(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();

        $component = $user->isMarketing() ? 'fleet/marketing' : 'fleet/index';

        return Inertia::render($component, $this->metrics->buildFleetProps($user, $request));
    }
}
