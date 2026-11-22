import { Head, router, usePage } from '@inertiajs/react';
import { CarFront, Plus, RotateCcw, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FleetCarCard } from '@/components/fleet/fleet-car-card';
import { FleetFormModal } from '@/components/fleet/fleet-form-modal';
import {
    type FleetStats,
    FleetStatsCards,
} from '@/components/fleet/fleet-stats-cards';
import { Button } from '@/components/ui/button';
import { ConfirmActionDialog } from '@/components/ui/confirm-action-dialog';
import { Input } from '@/components/ui/input';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { useSyncedSearch } from '@/hooks/use-synced-search';
import { getRoleTheme } from '@/lib/role-theme';
import type { Car, PaginationMeta } from '@/types/rental';

interface FleetPageProps {
    userRole?: string;
    cars: Car[];
    allCars?: Car[];
    archivedCount?: number;
    pagination?: PaginationMeta;
    stats: FleetStats;
    filters?: {
        search?: string;
        status?: string;
    };
}

export default function FleetIndex({
    userRole,
    cars,
    allCars,
    archivedCount = 0,
    pagination,
    stats,
    filters,
}: FleetPageProps) {
    const { auth } = usePage<{
        auth?: { user?: { role?: string } | null };
    }>().props;
    const resolvedRole = userRole ?? auth?.user?.role ?? 'admin';
    const theme = getRoleTheme(resolvedRole);
    const [search, setSearch] = useState(filters?.search ?? '');
    const statusFilter = filters?.status ?? 'all';
    const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const { markSearchVisitStart, markSearchVisitFinish } = useSyncedSearch(
        setSearch,
        searchTimeoutRef,
    );
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [initialEditingCar, setInitialEditingCar] = useState<Car | null>(
        null,
    );
    const [pendingDeleteCar, setPendingDeleteCar] = useState<Car | null>(null);

    useEffect(() => {
        return () => {
            if (searchTimeoutRef.current !== null) {
                clearTimeout(searchTimeoutRef.current);
            }
        };
    }, []);

    const navigateWithFilters = (nextSearch: string, nextStatus: string) => {
        const params: Record<string, string> = {};
        if (nextSearch.trim() !== '') {
            params.search = nextSearch.trim();
        }
        if (nextStatus !== 'all') {
            params.status = nextStatus;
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
            navigateWithFilters(value, statusFilter);
        }, 300);
    };

    const handleStatusChange = (nextStatus: string) => {
        if (searchTimeoutRef.current !== null) {
            clearTimeout(searchTimeoutRef.current);
        }
        navigateWithFilters(search, nextStatus);
    };

    const handleRestore = (car: Car) => {
        router.post(`/fleet/${car.id}/restore`, {}, { preserveScroll: true });
    };

    const openCreateModal = () => {
        setInitialEditingCar(null);
        setIsModalOpen(true);
    };

    const openEditModal = (car: Car) => {
        setInitialEditingCar(car);
        setIsModalOpen(true);
    };

    const handleDelete = (car: Car) => {
        setPendingDeleteCar(car);
    };

    const confirmDeleteCar = () => {
        if (!pendingDeleteCar) return;
        router.delete(`/fleet/${pendingDeleteCar.id}`, {
            preserveScroll: true,
            onFinish: () => setPendingDeleteCar(null),
        });
    };

    return (
        <>
            <Head title="Manajemen Armada Mobil" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">
                            Manajemen Armada
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {resolvedRole === 'owner'
                                ? 'Daftar armada dan status operasional kendaraan (Mode Baca).'
                                : 'Kelola daftar kendaraan, tarif sewa, dan status unit.'}
                        </p>
                    </div>
                    {resolvedRole !== 'owner' && (
                        <Button
                            onClick={openCreateModal}
                            className={`gap-1.5 ${theme.primaryButton}`}
                        >
                            <Plus className="size-4" />
                            <span>Tambah Unit</span>
                        </Button>
                    )}
                </div>

                <FleetStatsCards stats={stats} totalFallback={cars.length} />

                {/* Filter & Search */}
                <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row">
                    <div className="relative flex-1">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            aria-label="Cari armada"
                            value={search}
                            onChange={(e) => handleSearchChange(e.target.value)}
                            placeholder="Cari nama mobil, merk, atau plat nomor..."
                            className="pl-9"
                        />
                    </div>
                    <select
                        aria-label="Filter status unit armada"
                        value={statusFilter}
                        onChange={(e) => handleStatusChange(e.target.value)}
                        className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs dark:bg-slate-900"
                    >
                        <option value="all">Semua Status Aktif</option>
                        <option value="available">Tersedia</option>
                        <option value="rented">Sedang Disewa</option>
                        <option value="maintenance">Servis / Perawatan</option>
                        {resolvedRole !== 'owner' && archivedCount > 0 && (
                            <option value="archived">
                                Arsip / Dihapus ({archivedCount})
                            </option>
                        )}
                    </select>
                </div>

                {/* Fleet Cards Grid */}
                {cars.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-10 text-center">
                        <CarFront className="mb-3 size-10 text-muted-foreground" />
                        <h3 className="text-base font-bold text-foreground">
                            Tidak Ada Armada yang Sesuai
                        </h3>
                        <p className="mt-1 max-w-md text-xs text-muted-foreground">
                            Tidak ditemukan unit kendaraan yang cocok dengan
                            filter status atau kata kunci pencarian.
                        </p>
                        {(search !== '' || statusFilter !== 'all') && (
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
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {cars.map((car) => (
                            <FleetCarCard
                                key={car.id}
                                car={car}
                                userRole={resolvedRole}
                                onEdit={openEditModal}
                                onDelete={handleDelete}
                                onRestore={handleRestore}
                            />
                        ))}
                    </div>
                )}

                <PaginationBar pagination={pagination} label="unit armada" />
            </div>

            <ConfirmActionDialog
                open={pendingDeleteCar !== null}
                title="Hapus Unit Armada"
                description={
                    pendingDeleteCar
                        ? `Apakah Anda yakin ingin menonaktifkan dan menghapus unit "${pendingDeleteCar.name}" (${pendingDeleteCar.license_plate}) dari katalog aktif? Riwayat transaksi masa lalu akan tetap tersimpan.`
                        : ''
                }
                onConfirm={confirmDeleteCar}
                onClose={() => setPendingDeleteCar(null)}
            />

            {isModalOpen && (
                <FleetFormModal
                    key={
                        initialEditingCar
                            ? `edit-${initialEditingCar.id}`
                            : 'create'
                    }
                    initialCar={initialEditingCar}
                    cars={allCars ?? cars}
                    userRole={resolvedRole}
                    onClose={() => setIsModalOpen(false)}
                />
            )}
        </>
    );
}

FleetIndex.layout = {
    breadcrumbs: [
        {
            title: 'Armada Mobil',
            href: '/fleet',
        },
    ],
};
