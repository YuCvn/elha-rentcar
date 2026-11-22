import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    Archive,
    CheckCircle2,
    DollarSign,
    Edit3,
    IdCard,
    MessageCircle,
    Plus,
    RotateCcw,
    Search,
    Users,
    Wallet,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DriverFormModal } from '@/components/drivers/driver-form-modal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmActionDialog } from '@/components/ui/confirm-action-dialog';
import { Input } from '@/components/ui/input';
import { useSyncedSearch } from '@/hooks/use-synced-search';
import {
    buildWhatsAppUrl,
    formatRupiah,
    getBookingStatusBadge,
} from '@/lib/rental-utils';
import { getRoleTheme } from '@/lib/role-theme';
import type { Booking, Driver } from '@/types/rental';

interface DriversIndexProps {
    userRole: string;
    isReadOnly: boolean;
    drivers: Driver[];
    allActiveDrivers: Driver[];
    unassignedBookings: Booking[];
    commissionBookings: Booking[];
    archivedCount: number;
    stats: {
        total_drivers: number;
        available_drivers: number;
        on_duty_drivers: number;
        unassigned_count: number;
        total_commission: number;
        paid_commission: number;
        pending_commission: number;
    };
    filters: {
        search: string;
        status: string;
        month: string;
        year: string;
    };
}

function getDriverStatusBadge(status: string, deletedAt?: string | null) {
    if (deletedAt) {
        return {
            label: 'Diarsipkan',
            className: 'border-slate-500/30 bg-slate-500/10 text-slate-600',
        };
    }

    switch (status) {
        case 'on_duty':
            return {
                label: 'Sedang Bertugas',
                className:
                    'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400',
            };
        case 'off_duty':
            return {
                label: 'Off / Cuti',
                className:
                    'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
            };
        default:
            return {
                label: 'Tersedia',
                className:
                    'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
            };
    }
}

export default function DriversIndex({
    userRole,
    isReadOnly,
    drivers,
    allActiveDrivers,
    unassignedBookings,
    commissionBookings,
    archivedCount,
    stats,
    filters,
}: DriversIndexProps) {
    const theme = getRoleTheme(userRole);
    const isAdmin = userRole === 'admin' && !isReadOnly;

    const [search, setSearch] = useState(filters.search ?? '');
    const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const { markSearchVisitStart, markSearchVisitFinish } = useSyncedSearch(
        setSearch,
        searchTimeoutRef,
    );

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingDriver, setEditingDriver] = useState<Driver | null>(null);
    const [pendingDeleteDriver, setPendingDeleteDriver] =
        useState<Driver | null>(null);
    const [assigningBookingId, setAssigningBookingId] = useState<number | null>(
        null,
    );
    const [payingCommissionId, setPayingCommissionId] = useState<number | null>(
        null,
    );

    useEffect(() => {
        return () => {
            if (searchTimeoutRef.current !== null) {
                clearTimeout(searchTimeoutRef.current);
            }
        };
    }, []);

    const currentYear = new Date().getFullYear();
    const parsedYear = Number.parseInt(filters.year, 10);
    const maxYear = Math.max(
        currentYear + 1,
        Number.isFinite(parsedYear) ? parsedYear : currentYear,
    );
    const minYear = Math.min(
        2025,
        Number.isFinite(parsedYear) ? parsedYear : 2025,
    );
    const yearOptions: number[] = [];
    for (let yr = maxYear; yr >= minYear; yr -= 1) {
        yearOptions.push(yr);
    }

    const navigateWithFilters = (overrides: {
        search?: string;
        status?: string;
        month?: string;
        year?: string;
    }) => {
        const nextSearch = overrides.search ?? search;
        const nextStatus = overrides.status ?? filters.status;
        const nextMonth = overrides.month ?? filters.month;
        const nextYear = overrides.year ?? filters.year;

        const params: Record<string, string> = {};
        if (nextSearch.trim() !== '') {
            params.search = nextSearch.trim();
        }
        if (nextStatus !== 'all') {
            params.status = nextStatus;
        }
        if (nextMonth !== 'all') {
            params.month = nextMonth;
        }
        if (nextYear !== String(currentYear)) {
            params.year = nextYear;
        }

        markSearchVisitStart();
        router.get('/drivers', params, {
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
            navigateWithFilters({ search: value });
        }, 300);
    };

    const handleQuickAssign = (bookingId: number, driverIdValue: string) => {
        if (!driverIdValue || !isAdmin) {
            return;
        }
        setAssigningBookingId(bookingId);
        router.patch(
            `/bookings/${bookingId}/assign-driver`,
            { driver_id: Number(driverIdValue) },
            {
                preserveScroll: true,
                onFinish: () => setAssigningBookingId(null),
            },
        );
    };

    const handleMarkCommissionPaid = (bookingId: number) => {
        if (!isAdmin) {
            return;
        }
        setPayingCommissionId(bookingId);
        router.patch(
            `/bookings/${bookingId}/driver-commission-paid`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setPayingCommissionId(null),
            },
        );
    };

    const confirmArchiveDriver = () => {
        if (!pendingDeleteDriver) {
            return;
        }
        router.delete(`/drivers/${pendingDeleteDriver.id}`, {
            preserveScroll: true,
            onFinish: () => setPendingDeleteDriver(null),
        });
    };

    return (
        <>
            <Head title="Manajemen Sopir & Rekap Komisi" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">
                            Manajemen Sopir &amp; Komisi (Driver Dispatch)
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {isAdmin
                                ? 'Kelola data master sopir, penugasan bebas bentrok jadwal, serta rekap pembayaran komisi.'
                                : 'Pantau ketersediaan sopir resmi, penugasan perjalanan, dan akumulasi komisi periode.'}
                        </p>
                    </div>

                    {isAdmin && (
                        <Button
                            type="button"
                            onClick={() => {
                                setEditingDriver(null);
                                setIsFormOpen(true);
                            }}
                            className={`gap-1.5 ${theme.primaryButton}`}
                        >
                            <Plus className="size-4" />
                            <span>Tambah Sopir</span>
                        </Button>
                    )}
                </div>

                {/* KPI Strip */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase">
                            <span>Sopir Siap / Aktif</span>
                            <Users className="size-4 text-emerald-600" />
                        </div>
                        <p className="mt-2 text-2xl font-extrabold text-foreground">
                            {stats.available_drivers} / {stats.total_drivers}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            {stats.on_duty_drivers} sedang bertugas di lapangan
                        </p>
                    </div>

                    <div
                        className={`rounded-2xl border p-4 shadow-xs ${
                            stats.unassigned_count > 0
                                ? 'border-amber-500/40 bg-amber-500/5'
                                : 'border-border bg-card'
                        }`}
                    >
                        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground uppercase">
                            <span>Perlu Penugasan Sopir</span>
                            <AlertTriangle
                                className={`size-4 ${
                                    stats.unassigned_count > 0
                                        ? 'text-amber-600'
                                        : 'text-emerald-600'
                                }`}
                            />
                        </div>
                        <p className="mt-2 text-2xl font-extrabold text-foreground">
                            {stats.unassigned_count} Pesanan
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Order paket &ldquo;Dengan Sopir&rdquo; menunggu
                            driver
                        </p>
                    </div>

                    <div className="rounded-2xl border border-blue-500/30 bg-blue-500/5 p-4 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-semibold text-blue-700 uppercase dark:text-blue-400">
                            <span>Total Komisi Periode</span>
                            <Wallet className="size-4 text-blue-600" />
                        </div>
                        <p className="mt-2 text-2xl font-extrabold text-blue-700 dark:text-blue-300">
                            {formatRupiah(stats.total_commission)}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Sudah Dibayar: {formatRupiah(stats.paid_commission)}
                        </p>
                    </div>

                    <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-4 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-semibold text-rose-700 uppercase dark:text-rose-400">
                            <span>Komisi Belum Dibayar</span>
                            <DollarSign className="size-4 text-rose-600" />
                        </div>
                        <p className="mt-2 text-2xl font-extrabold text-rose-700 dark:text-rose-300">
                            {formatRupiah(stats.pending_commission)}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Tagihan komisi aktif yang perlu diselesaikan
                        </p>
                    </div>
                </div>

                {/* Antrean Penugasan Sopir Cepat */}
                {unassignedBookings.length > 0 && (
                    <div className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5 shadow-xs">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <AlertTriangle className="size-5 text-amber-600" />
                                <h2 className="text-base font-bold text-amber-900 dark:text-amber-200">
                                    Pesanan Paket Sopir Belum Memiliki Driver
                                </h2>
                            </div>
                            <Badge className="bg-amber-600 text-white">
                                {unassignedBookings.length} Menunggu
                            </Badge>
                        </div>

                        <div className="space-y-2.5">
                            {unassignedBookings.map((b) => {
                                const bStatus = getBookingStatusBadge(b.status);
                                return (
                                    <div
                                        key={b.id}
                                        className="flex flex-col justify-between gap-3 rounded-xl border border-amber-500/30 bg-background p-3.5 sm:flex-row sm:items-center"
                                    >
                                        <div className="space-y-0.5 text-xs">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                                                    {b.booking_code}
                                                </span>
                                                <Badge
                                                    variant="outline"
                                                    className={
                                                        bStatus.className
                                                    }
                                                >
                                                    {bStatus.label}
                                                </Badge>
                                                <span className="font-semibold">
                                                    {b.customer_name}
                                                </span>
                                            </div>
                                            <p className="text-muted-foreground">
                                                {b.car?.name} (
                                                {b.car?.license_plate}) •{' '}
                                                {b.start_date} s/d {b.end_date}{' '}
                                                ({b.total_days} Hari)
                                            </p>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2">
                                            {isAdmin ? (
                                                <select
                                                    aria-label={`Pilih sopir untuk ${b.booking_code}`}
                                                    disabled={
                                                        assigningBookingId ===
                                                        b.id
                                                    }
                                                    defaultValue=""
                                                    onChange={(e) =>
                                                        handleQuickAssign(
                                                            b.id,
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium"
                                                >
                                                    <option value="" disabled>
                                                        -- Tugaskan Sopir Cepat
                                                        --
                                                    </option>
                                                    {allActiveDrivers.map(
                                                        (d) => (
                                                            <option
                                                                key={d.id}
                                                                value={String(
                                                                    d.id,
                                                                )}
                                                            >
                                                                {d.name} (
                                                                {d.license_type}
                                                                )
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                            ) : null}

                                            <Button
                                                asChild
                                                size="sm"
                                                variant="outline"
                                                className="h-9 text-xs"
                                            >
                                                <Link
                                                    href={`/bookings?search=${b.booking_code}`}
                                                >
                                                    Buka di Booking
                                                </Link>
                                            </Button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Filter Bar */}
                <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
                    <div className="relative flex-1 lg:max-w-sm">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            aria-label="Cari sopir"
                            value={search}
                            onChange={(e) => handleSearchChange(e.target.value)}
                            placeholder="Cari nama sopir, no. HP, atau nomor SIM..."
                            className="pl-9"
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            aria-label="Filter status sopir"
                            value={filters.status}
                            onChange={(e) =>
                                navigateWithFilters({ status: e.target.value })
                            }
                            className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium"
                        >
                            <option value="all">Semua Status Aktif</option>
                            <option value="available">Tersedia</option>
                            <option value="on_duty">Sedang Bertugas</option>
                            <option value="off_duty">Off / Cuti</option>
                            {isAdmin && archivedCount > 0 && (
                                <option value="archived">
                                    Arsip ({archivedCount})
                                </option>
                            )}
                        </select>

                        <select
                            aria-label="Filter bulan komisi"
                            value={filters.month}
                            onChange={(e) =>
                                navigateWithFilters({ month: e.target.value })
                            }
                            className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium"
                        >
                            <option value="all">Semua Bulan</option>
                            <option value="1">Januari</option>
                            <option value="2">Februari</option>
                            <option value="3">Maret</option>
                            <option value="4">April</option>
                            <option value="5">Mei</option>
                            <option value="6">Juni</option>
                            <option value="7">Juli</option>
                            <option value="8">Agustus</option>
                            <option value="9">September</option>
                            <option value="10">Oktober</option>
                            <option value="11">November</option>
                            <option value="12">Desember</option>
                        </select>

                        <select
                            aria-label="Filter tahun komisi"
                            value={filters.year}
                            onChange={(e) =>
                                navigateWithFilters({ year: e.target.value })
                            }
                            className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium"
                        >
                            {yearOptions.map((yr) => (
                                <option key={yr} value={String(yr)}>
                                    Tahun {yr}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Master Roster Cards */}
                {drivers.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-10 text-center">
                        <IdCard className="mb-3 size-10 text-muted-foreground" />
                        <h3 className="text-base font-bold">
                            Tidak Ada Data Sopir
                        </h3>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Tidak ada sopir yang sesuai dengan kata kunci atau
                            filter status saat ini.
                        </p>
                    </div>
                ) : (
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {drivers.map((driver) => {
                            const statusBadge = getDriverStatusBadge(
                                driver.status,
                                driver.deleted_at,
                            );
                            const waUrl = buildWhatsAppUrl(
                                driver.phone,
                                `Halo ${driver.name}, konfirmasi jadwal tugas dari Admin Elha Rent Car Subang.`,
                            );

                            return (
                                <div
                                    key={driver.id}
                                    className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-xs"
                                >
                                    <div>
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <h3 className="text-base font-bold text-foreground">
                                                    {driver.name}
                                                </h3>
                                                <p className="font-mono text-xs text-muted-foreground">
                                                    {driver.license_type} •{' '}
                                                    {driver.license_number}
                                                </p>
                                            </div>
                                            <Badge
                                                variant="outline"
                                                className={
                                                    statusBadge.className
                                                }
                                            >
                                                {statusBadge.label}
                                            </Badge>
                                        </div>

                                        <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                                            <p>
                                                WhatsApp:{' '}
                                                <strong className="text-foreground">
                                                    {driver.phone}
                                                </strong>
                                            </p>
                                            {driver.address && (
                                                <p>
                                                    Domisili: {driver.address}
                                                </p>
                                            )}
                                            <p>
                                                Tarif Komisi Default:{' '}
                                                <strong className="text-foreground">
                                                    {formatRupiah(
                                                        driver.daily_commission_rate,
                                                    )}
                                                    /hari
                                                </strong>
                                            </p>
                                            {driver.notes && (
                                                <p className="line-clamp-2 italic">
                                                    &ldquo;{driver.notes}&rdquo;
                                                </p>
                                            )}
                                        </div>

                                        {/* Rekap Komisi & Trip Sopir */}
                                        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-border/70 bg-muted/40 p-3 text-center text-xs">
                                            <div>
                                                <span className="block text-[10px] text-muted-foreground">
                                                    Trip Periode
                                                </span>
                                                <span className="font-bold text-foreground">
                                                    {driver.trips_count ?? 0}{' '}
                                                    Trip
                                                </span>
                                            </div>
                                            <div>
                                                <span className="block text-[10px] text-muted-foreground">
                                                    Sudah Dibayar
                                                </span>
                                                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                                    {formatRupiah(
                                                        driver.paid_commission ??
                                                            0,
                                                    )}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="block text-[10px] text-muted-foreground">
                                                    Belum Dibayar
                                                </span>
                                                <span className="font-bold text-rose-600 dark:text-rose-400">
                                                    {formatRupiah(
                                                        driver.pending_commission ??
                                                            0,
                                                    )}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                                        <Button
                                            asChild
                                            size="sm"
                                            variant="outline"
                                            className="h-8 gap-1 text-xs text-emerald-700 dark:text-emerald-400"
                                        >
                                            <a
                                                href={waUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                <MessageCircle className="size-3.5" />
                                                <span>WhatsApp</span>
                                            </a>
                                        </Button>

                                        {isAdmin && (
                                            <div className="flex items-center gap-1.5">
                                                {driver.deleted_at ? (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            router.post(
                                                                `/drivers/${driver.id}/restore`,
                                                                {},
                                                                {
                                                                    preserveScroll: true,
                                                                },
                                                            )
                                                        }
                                                        className="h-8 gap-1 text-xs text-emerald-600"
                                                    >
                                                        <RotateCcw className="size-3.5" />
                                                        <span>Pulihkan</span>
                                                    </Button>
                                                ) : (
                                                    <>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => {
                                                                setEditingDriver(
                                                                    driver,
                                                                );
                                                                setIsFormOpen(
                                                                    true,
                                                                );
                                                            }}
                                                            className="h-8 gap-1 text-xs"
                                                        >
                                                            <Edit3 className="size-3.5" />
                                                            <span>Edit</span>
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() =>
                                                                setPendingDeleteDriver(
                                                                    driver,
                                                                )
                                                            }
                                                            className="h-8 gap-1 text-xs text-rose-600 hover:bg-rose-500/10"
                                                        >
                                                            <Archive className="size-3.5" />
                                                            <span>Arsip</span>
                                                        </Button>
                                                    </>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Tabel Rekap Penugasan & Pelunasan Komisi */}
                <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
                    <h2 className="mb-3 text-base font-bold">
                        Riwayat Penugasan &amp; Pelunasan Komisi Sopir
                    </h2>

                    {commissionBookings.length === 0 ? (
                        <p className="py-6 text-center text-xs text-muted-foreground">
                            Belum ada transaksi dengan penugasan sopir pada
                            periode ini.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-border text-[11px] font-semibold text-muted-foreground uppercase">
                                    <tr>
                                        <th className="py-2.5 pr-3">
                                            Kode Booking
                                        </th>
                                        <th className="py-2.5 pr-3">Sopir</th>
                                        <th className="py-2.5 pr-3">
                                            Unit &amp; Jadwal
                                        </th>
                                        <th className="py-2.5 pr-3">
                                            Komisi Sopir
                                        </th>
                                        <th className="py-2.5 pr-3">
                                            Status Komisi
                                        </th>
                                        {isAdmin && (
                                            <th className="py-2.5 text-right">
                                                Aksi
                                            </th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/70">
                                    {commissionBookings.map((b) => (
                                        <tr key={b.id}>
                                            <td className="py-2.5 pr-3 font-mono font-bold text-blue-600 dark:text-blue-400">
                                                {b.booking_code}
                                            </td>
                                            <td className="py-2.5 pr-3 font-semibold">
                                                {b.driver?.name ?? '-'}
                                            </td>
                                            <td className="py-2.5 pr-3 text-muted-foreground">
                                                {b.car?.name} • {b.start_date}{' '}
                                                s/d {b.end_date} ({b.total_days}{' '}
                                                hr)
                                            </td>
                                            <td className="py-2.5 pr-3 font-bold">
                                                {formatRupiah(
                                                    b.driver_commission_amount ??
                                                        0,
                                                )}
                                            </td>
                                            <td className="py-2.5 pr-3">
                                                {b.driver_commission_status ===
                                                'paid' ? (
                                                    <Badge
                                                        variant="outline"
                                                        className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                                    >
                                                        Sudah Dibayar
                                                    </Badge>
                                                ) : (
                                                    <Badge
                                                        variant="outline"
                                                        className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                                                    >
                                                        Belum Dibayar
                                                    </Badge>
                                                )}
                                            </td>
                                            {isAdmin && (
                                                <td className="py-2.5 text-right">
                                                    {b.driver_commission_status !==
                                                    'paid' ? (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            disabled={
                                                                payingCommissionId ===
                                                                b.id
                                                            }
                                                            onClick={() =>
                                                                handleMarkCommissionPaid(
                                                                    b.id,
                                                                )
                                                            }
                                                            className="h-7 gap-1 bg-emerald-600 text-[11px] text-white hover:bg-emerald-500"
                                                        >
                                                            <CheckCircle2 className="size-3" />
                                                            <span>
                                                                Tandai Dibayar
                                                            </span>
                                                        </Button>
                                                    ) : (
                                                        <span className="text-[11px] text-muted-foreground">
                                                            Selesai
                                                        </span>
                                                    )}
                                                </td>
                                            )}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {isFormOpen && (
                <DriverFormModal
                    key={editingDriver ? `driver-${editingDriver.id}` : 'new'}
                    initialDriver={editingDriver}
                    onClose={() => {
                        setIsFormOpen(false);
                        setEditingDriver(null);
                    }}
                />
            )}

            <ConfirmActionDialog
                open={pendingDeleteDriver !== null}
                title="Arsipkan Data Sopir"
                description={
                    pendingDeleteDriver
                        ? `Apakah Anda yakin ingin mengarsipkan sopir "${pendingDeleteDriver.name}"? Riwayat komisi masa lalu tetap aman.`
                        : ''
                }
                onConfirm={confirmArchiveDriver}
                onClose={() => setPendingDeleteDriver(null)}
            />
        </>
    );
}

DriversIndex.layout = {
    breadcrumbs: [
        {
            title: 'Manajemen Sopir',
            href: '/drivers',
        },
    ],
};
