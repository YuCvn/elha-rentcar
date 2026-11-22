import { Head, Link, router } from '@inertiajs/react';
import {
    CalendarCheck2,
    Car as CarIcon,
    CheckCircle2,
    Fuel,
    Gauge,
    RotateCcw,
    Search,
    Users,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { useSyncedSearch } from '@/hooks/use-synced-search';
import { formatRupiah } from '@/lib/rental-utils';
import { getRoleTheme } from '@/lib/role-theme';
import type { Car, PaginationMeta } from '@/types/rental';

interface MarketingFleetProps {
    cars: Car[];
    categories?: string[];
    pagination?: PaginationMeta;
    filters?: {
        search?: string;
        category?: string;
    };
    stats: {
        total_ready: number;
    };
}

export default function MarketingFleet({
    cars,
    categories: serverCategories,
    pagination,
    filters,
    stats,
}: MarketingFleetProps) {
    const theme = getRoleTheme('marketing');
    const [search, setSearch] = useState(filters?.search ?? '');
    const categoryFilter = filters?.category ?? 'all';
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

    const categories = useMemo(() => {
        if (serverCategories && serverCategories.length > 0) {
            return ['all', ...serverCategories];
        }
        const unique = Array.from(new Set(cars.map((c) => c.category)));
        return ['all', ...unique];
    }, [cars, serverCategories]);

    const navigateWithFilters = (nextSearch: string, nextCategory: string) => {
        const params: Record<string, string> = {};
        if (nextSearch.trim() !== '') {
            params.search = nextSearch.trim();
        }
        if (nextCategory !== 'all') {
            params.category = nextCategory;
        }

        markSearchVisitStart();
        router.get('/fleet', params, {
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
            navigateWithFilters(value, categoryFilter);
        }, 300);
    };

    const handleCategoryChange = (nextCategory: string) => {
        if (searchTimeoutRef.current !== null) {
            clearTimeout(searchTimeoutRef.current);
        }
        navigateWithFilters(search, nextCategory);
    };

    return (
        <>
            <Head title="Katalog Kendaraan Tersedia" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div
                    className={`flex flex-col justify-between gap-4 rounded-2xl border p-5 shadow-xs sm:flex-row sm:items-center ${theme.headerCard}`}
                >
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">
                            Katalog Kendaraan Tersedia
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Daftar unit kendaraan yang siap disewa saat ini.
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="rounded-xl border border-orange-500/40 bg-card p-3 text-right shadow-xs">
                            <span className="block text-xs text-muted-foreground">
                                Unit Tersedia
                            </span>
                            <span
                                className={`text-2xl font-extrabold ${theme.accentText}`}
                            >
                                {stats.total_ready} Unit
                            </span>
                        </div>
                    </div>
                </div>

                {/* Filter & Search Bar */}
                <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative w-full sm:max-w-xs">
                        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Cari nama mobil, merk, plat..."
                            value={search}
                            onChange={(e) => handleSearchChange(e.target.value)}
                            className="pl-9"
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="mr-1 text-xs text-muted-foreground">
                            Kategori:
                        </span>
                        {categories.map((cat) => (
                            <Button
                                key={cat}
                                size="sm"
                                variant={
                                    categoryFilter === cat
                                        ? 'default'
                                        : 'outline'
                                }
                                onClick={() => handleCategoryChange(cat)}
                                className={`text-xs capitalize ${
                                    categoryFilter === cat
                                        ? theme.activeTab
                                        : ''
                                }`}
                            >
                                {cat === 'all' ? 'Semua Kategori' : cat}
                            </Button>
                        ))}
                    </div>
                </div>

                {/* Grid Kartu Mobil Tersedia */}
                {cars.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border p-12 text-center">
                        <CarIcon className="size-12 text-muted-foreground/50" />
                        <h3 className="mt-3 text-base font-bold">
                            Tidak ada unit tersedia yang cocok
                        </h3>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Coba ubah kata kunci pencarian atau pilih kategori
                            lain.
                        </p>
                        {(search !== '' || categoryFilter !== 'all') && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    setSearch('');
                                    navigateWithFilters('', 'all');
                                }}
                                className="mt-4 gap-1.5"
                            >
                                <RotateCcw className="size-3.5" />
                                <span>Reset Filter</span>
                            </Button>
                        )}
                    </div>
                ) : (
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {cars.map((car) => (
                            <div
                                key={car.id}
                                className={`flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all hover:shadow-md ${theme.cardHoverBorder}`}
                            >
                                {/* Foto Mobil & Badge Status */}
                                <div className="relative h-44 w-full overflow-hidden bg-muted">
                                    <img
                                        src={
                                            car.image_url ||
                                            'https://www.elha.co.id/img/listmobil/mobil-avanza-all-new-cvt.jpeg'
                                        }
                                        alt={car.name}
                                        className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                                        loading="lazy"
                                    />
                                    <div className="absolute top-3 left-3">
                                        <Badge className="bg-emerald-600 text-white shadow-xs">
                                            <CheckCircle2 className="mr-1 size-3" />
                                            Tersedia
                                        </Badge>
                                    </div>
                                    <div className="absolute top-3 right-3 rounded-md bg-black/70 px-2 py-0.5 font-mono text-[11px] font-bold text-white backdrop-blur-xs">
                                        {car.license_plate}
                                    </div>
                                </div>

                                {/* Spesifikasi & Info */}
                                <div className="flex flex-1 flex-col justify-between p-4">
                                    <div>
                                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                                            <span>
                                                {car.brand} • {car.category} (
                                                {car.year})
                                            </span>
                                            <span className="text-xs text-muted-foreground">
                                                {car.total_trips} trip
                                            </span>
                                        </div>

                                        <h3 className="mt-1 text-base font-bold text-foreground">
                                            {car.name}
                                        </h3>

                                        {/* Specs Badges */}
                                        <div className="mt-2.5 flex flex-wrap gap-2 text-xs text-muted-foreground">
                                            <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1">
                                                <Gauge className="size-3 text-blue-500" />
                                                {car.transmission}
                                            </span>
                                            <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1">
                                                <Fuel className="size-3 text-amber-500" />
                                                {car.fuel_type}
                                            </span>
                                            <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1">
                                                <Users className="size-3 text-emerald-500" />
                                                {car.seats} Kursi
                                            </span>
                                        </div>

                                        {/* Features Pills */}
                                        {car.features &&
                                            car.features.length > 0 && (
                                                <div className="mt-2.5 flex flex-wrap gap-1">
                                                    {car.features
                                                        .slice(0, 3)
                                                        .map((f, i) => (
                                                            <span
                                                                key={i}
                                                                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${theme.softTag}`}
                                                            >
                                                                {f}
                                                            </span>
                                                        ))}
                                                </div>
                                            )}
                                    </div>

                                    {/* Pricing & Quick Booking Action */}
                                    <div className="mt-4 border-t border-border pt-3">
                                        <div className="flex items-baseline justify-between">
                                            <div>
                                                <span className="block text-[10px] text-muted-foreground">
                                                    Lepas Kunci
                                                </span>
                                                <span
                                                    className={`text-base font-extrabold ${theme.accentText}`}
                                                >
                                                    {formatRupiah(
                                                        car.price_per_day,
                                                    )}
                                                    <span className="text-xs font-normal text-muted-foreground">
                                                        /hari
                                                    </span>
                                                </span>
                                            </div>
                                            <div className="text-right">
                                                <span className="block text-[10px] text-muted-foreground">
                                                    + Sopir Resmi
                                                </span>
                                                <span
                                                    className={`text-xs font-bold ${theme.strongText}`}
                                                >
                                                    +
                                                    {formatRupiah(
                                                        car.with_driver_price,
                                                    )}
                                                </span>
                                            </div>
                                        </div>

                                        <Button
                                            asChild
                                            size="sm"
                                            className={`mt-3 w-full gap-1.5 ${theme.primaryButton}`}
                                        >
                                            <Link
                                                href={`/bookings?car_id=${car.id}`}
                                            >
                                                <CalendarCheck2 className="size-4" />
                                                <span>Buat Transaksi</span>
                                            </Link>
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                <PaginationBar
                    pagination={pagination}
                    label="unit siap jalan"
                />
            </div>
        </>
    );
}

MarketingFleet.layout = {
    breadcrumbs: [
        {
            title: 'Armada Tersedia',
            href: '/fleet',
        },
    ],
};
