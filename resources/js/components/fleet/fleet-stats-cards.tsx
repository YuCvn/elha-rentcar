export interface FleetStats {
    total: number;
    available: number;
    rented: number;
    maintenance: number;
}

interface FleetStatsCardsProps {
    stats?: FleetStats;
    totalFallback: number;
}

export function FleetStatsCards({
    stats,
    totalFallback,
}: FleetStatsCardsProps) {
    return (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-border bg-card p-4">
                <span className="text-xs text-muted-foreground">
                    Total Unit
                </span>
                <p className="mt-1 text-2xl font-bold">
                    {stats?.total ?? totalFallback}
                </p>
            </div>
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4">
                <span className="text-xs text-emerald-700 dark:text-emerald-400">
                    Tersedia
                </span>
                <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                    {stats?.available ?? 0}
                </p>
            </div>
            <div className="rounded-xl border border-blue-500/25 bg-blue-500/5 p-4">
                <span className="text-xs text-blue-700 dark:text-blue-400">
                    Disewa
                </span>
                <p className="mt-1 text-2xl font-bold text-blue-600 dark:text-blue-400">
                    {stats?.rented ?? 0}
                </p>
            </div>
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4">
                <span className="text-xs text-amber-700 dark:text-amber-400">
                    Perawatan
                </span>
                <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
                    {stats?.maintenance ?? 0}
                </p>
            </div>
        </div>
    );
}
