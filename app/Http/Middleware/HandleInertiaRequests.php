<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name', 'Elha RentCar'),
            'auth' => [
                'user' => $request->user(),
            ],
            'flash' => [
                'toast' => fn () => $request->session()->get('toast'),
            ],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }

    /**
     * Bridge Laravel session ->with('toast', [...]) into Inertia v3 flash data
     * so router.on('flash') always receives toast notifications from all controllers.
     */
    protected function reflash(Request $request): void
    {
        if ($request->hasSession() && $request->session()->has('toast')) {
            Inertia::flash('toast', $request->session()->get('toast'));
        }

        parent::reflash($request);
    }
}
