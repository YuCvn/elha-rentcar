import { Head, router } from '@inertiajs/react';
import {
    AlertTriangle,
    CalendarCheck2,
    CalendarRange,
    Car as CarIcon,
    ChevronLeft,
    ChevronRight,
    Percent,
    Search,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FleetGanttChart } from '@/components/schedule/fleet-gantt-chart';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSyncedSearch } from '@/hooks/use-synced-search';
import type { CalendarCarRow, CalendarDayMeta } from '@/types/rental';

interface ScheduleIndexProps {
    userRole: string;
    isReadOnly: boolean;
    month: string;
    monthLabel: string;
    prevMonth: string;
    nextMonth: string;
    daysInMonth: number;
    days: CalendarDayMeta[];
    rows: CalendarCarRow[];
    categories: string[];
    stats: {
        total_cars: number;
        scheduled_cars: number;
        total_bookings: number;
        ongoing_bookings: number;
        conflict_count: number;
        occupancy_rate: number;
    };
    filters: {
        search: string;
        category: string;
        status: string;
    };
}

export default function ScheduleIndex({
    userRole,
    isReadOnly,
    month,
    monthLabel,
    prevMonth,
    nextMonth,
    daysInMonth,
    days,
    rows,
    categories,
    stats,
    filters,
}: ScheduleIndexProps) {
    const [search, setSearch] = useState(filters.search ?? '');
    const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const { markSearchVisitStart, markSearchVisitFinish } = useSyncedSearch(
        setSearch,
        searchTimeoutRef,
    );

    useEffect(() => {
        return () => {
            if (searchTimeoutRef.current !== null) {
                clearTimeout(searchTimeoutRef.current);
            }
        };
    }, []);

    const canCreateBooking = !isReadOnly && userRole !== 'owner';

    const navigateSchedule = (overrides: {
        month?: string;
        search?: string;
        category?: string;
        status?: string;
    }) => {
        const nextMonthVal = overrides.month ?? month;
        const nextSearchVal = overrides.search ?? search;
        const nextCatVal = overrides.category ?? filters.category;
        const nextStatusVal = overrides.status ?? filters.status;

        const params: Record<string, string> = {
            month: nextMonthVal,
        };
        if (nextSearchVal.trim() !== '') {
            params.search = nextSearchVal.trim();
        }
        if (nextCatVal !== 'all') {
            params.category = nextCatVal;
        }
        if (nextStatusVal !== 'all') {
            params.status = nextStatusVal;
        }

        markSearchVisitStart();
        router.get('/schedule', params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            onFinish: markSearchVisitFinish,
        });
    };

    const handleSearchChange = (value: string) => {
        setSearch(value);
        if (searchTimeoutRef.current !== null) {
            clearTimeout(searchTimeoutRef.current);
        }
        searchTimeoutRef.current = setTimeout(() => {
            navigateSchedule({ search: value });
        }, 300);
    };

    const currentYearMonth = (() => {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    })();

    return (
        <>
            <Head title={`Kalender Armada - ${monthLabel}`} />

            <div className="flex flex-1 flex-col gap-5 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">
                            Kalender Ketersediaan Armada (Timeline Bulanan)
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Pantau jadwal sewa seluruh unit per tanggal, deteksi
                            tabrakan jadwal, dan klik sel kosong untuk mencatat
                            transaksi baru.
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Bulan Sebelumnya"
                            onClick={() =>
                                navigateSchedule({ month: prevMonth })
                            }
                        >
                            <ChevronLeft className="size-4" />
                        </Button>
                        <div className="flex min-w-40 items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-bold shadow-xs">
                            <CalendarRange className="size-4 text-blue-600" />
                            <span>{monthLabel}</span>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Bulan Berikutnya"
                            onClick={() =>
                                navigateSchedule({ month: nextMonth })
                            }
                        >
                            <ChevronRight className="size-4" />
                        </Button>
                        {month !== currentYearMonth && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    navigateSchedule({
                                        month: currentYearMonth,
                                    })
                                }
                            >
                                Bulan Ini
                            </Button>
                        )}
                    </div>
                </div>

                {/* KPI Strip */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase">
                            <span>Unit Terjadwal</span>
                            <CarIcon className="size-4 text-blue-600" />
                        </div>
                        <p className="mt-2 text-2xl font-extrabold">
                            {stats.scheduled_cars} / {stats.total_cars} Unit
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Memiliki jadwal aktif di {monthLabel}
                        </p>
                    </div>

                    <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase">
                            <span>Total Transaksi Bulan Ini</span>
                            <CalendarCheck2 className="size-4 text-emerald-600" />
                        </div>
                        <p className="mt-2 text-2xl font-extrabold">
                            {stats.total_bookings} Jadwal
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {stats.ongoing_bookings} sedang berjalan (ongoing)
                        </p>
                    </div>

                    <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase">
                            <span>Okupansi Kalender</span>
                            <Percent className="size-4 text-purple-600" />
                        </div>
                        <p className="mt-2 text-2xl font-extrabold">
                            {stats.occupancy_rate}%
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Rasio hari terpakai dari kapasitas bulanan
                        </p>
                    </div>

                    <div
                        className={`rounded-2xl border p-4 shadow-xs ${
                            stats.conflict_count > 0
                                ? 'border-rose-500/40 bg-rose-500/10'
                                : 'border-emerald-500/30 bg-emerald-500/5'
                        }`}
                    >
                        <div className="flex items-center justify-between text-xs font-semibold uppercase">
                            <span>Deteksi Bentrok Jadwal</span>
                            <AlertTriangle
                                className={`size-4 ${
                                    stats.conflict_count > 0
                                        ? 'text-rose-600'
                                        : 'text-emerald-600'
                                }`}
                            />
                        </div>
                        <p className="mt-2 text-2xl font-extrabold">
                            {stats.conflict_count} Bentrok
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {stats.conflict_count > 0
                                ? 'Perlu penyesuaian unit atau jam'
                                : 'Seluruh jadwal aman & bebas tabrakan'}
                        </p>
                    </div>
                </div>

                {stats.conflict_count > 0 && (
                    <div className="flex items-center gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-800 dark:text-rose-200">
                        <AlertTriangle className="size-5 shrink-0 text-rose-600" />
                        <span>
                            <strong>Perhatian Operasional:</strong> Terdeteksi{' '}
                            {stats.conflict_count} pasangan jadwal yang saling
                            bertumpukan atau kurang dari jeda persiapan 2 jam
                            (ditandai warna merah berkedip pada kalender). Klik
                            bar merah untuk menindaklanjuti.
                        </span>
                    </div>
                )}

                {/* Filters & Legend */}
                <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-1 flex-wrap items-center gap-2.5">
                        <div className="relative min-w-52 flex-1 sm:max-w-xs">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                aria-label="Cari armada di kalender"
                                value={search}
                                onChange={(e) =>
                                    handleSearchChange(e.target.value)
                                }
                                placeholder="Cari nama mobil atau plat..."
                                className="pl-9"
                            />
                        </div>

                        <select
                            aria-label="Filter kategori"
                            value={filters.category}
                            onChange={(e) =>
                                navigateSchedule({ category: e.target.value })
                            }
                            className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium"
                        >
                            <option value="all">Semua Kategori</option>
                            {categories.map((cat) => (
                                <option key={cat} value={cat}>
                                    {cat}
                                </option>
                            ))}
                        </select>

                        <select
                            aria-label="Filter status unit"
                            value={filters.status}
                            onChange={(e) =>
                                navigateSchedule({ status: e.target.value })
                            }
                            className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium"
                        >
                            <option value="all">Semua Status Unit</option>
                            <option value="available">Tersedia</option>
                            <option value="rented">Sedang Disewa</option>
                            <option value="maintenance">
                                Bengkel / Servis
                            </option>
                        </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
                        <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-2 py-0.5 text-amber-700 dark:text-amber-300">
                            <span className="size-2 rounded-full bg-amber-500" />
                            Order Baru
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-indigo-500/15 px-2 py-0.5 text-indigo-700 dark:text-indigo-300">
                            <span className="size-2 rounded-full bg-indigo-600" />
                            Tunggu Admin
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-blue-500/15 px-2 py-0.5 text-blue-700 dark:text-blue-300">
                            <span className="size-2 rounded-full bg-blue-600" />
                            Terkonfirmasi
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                            <span className="size-2 rounded-full bg-emerald-600" />
                            Berjalan
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-slate-500/15 px-2 py-0.5 text-slate-700 dark:text-slate-300">
                            <span className="size-2 rounded-full bg-slate-600" />
                            Selesai
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-rose-500/15 px-2 py-0.5 text-rose-700 dark:text-rose-300">
                            <span className="size-2 rounded-full bg-rose-600" />
                            Bentrok
                        </span>
                    </div>
                </div>

                <FleetGanttChart
                    days={days}
                    daysInMonth={daysInMonth}
                    rows={rows}
                    canCreateBooking={canCreateBooking}
                />
            </div>
        </>
    );
}

ScheduleIndex.layout = {
    breadcrumbs: [
        {
            title: 'Kalender Armada',
            href: '/schedule',
        },
    ],
};
