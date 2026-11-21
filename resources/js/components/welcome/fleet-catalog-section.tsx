import { CarFront, RotateCcw, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CarGroupCard } from '@/components/welcome/car-group-card';
import { groupCarsByModel } from '@/lib/rental-utils';
import type { Car } from '@/types/rental';

interface FleetCatalogSectionProps {
    cars: Car[];
    onSelectCar: (car: Car) => void;
}

export function FleetCatalogSection({
    cars,
    onSelectCar,
}: FleetCatalogSectionProps) {
    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string>('all');
    const [selectedTransmission, setSelectedTransmission] =
        useState<string>('all');
    const [selectedStatus, setSelectedStatus] = useState<string>('all');

    // Kelompokkan armada berdasarkan model mobil unik (nama mobil) agar di katalog tidak muncul kartu duplikat
    const carGroups = useMemo(() => groupCarsByModel(cars), [cars]);

    const availableCategories = useMemo(() => {
        const unique = Array.from(
            new Set(carGroups.map((g) => g.category).filter(Boolean)),
        );
        return ['all', ...unique];
    }, [carGroups]);

    const resetFilters = () => {
        setSearch('');
        setSelectedCategory('all');
        setSelectedTransmission('all');
        setSelectedStatus('all');
    };

    const filteredGroups = useMemo(() => {
        const query = (search || '').toLowerCase().trim();
        return carGroups.filter((group) => {
            const matchesSearch =
                !query ||
                group.name.toLowerCase().includes(query) ||
                group.brand.toLowerCase().includes(query) ||
                group.units.some((u) =>
                    (u.license_plate || '').toLowerCase().includes(query),
                );

            const matchesCategory =
                selectedCategory === 'all' ||
                group.category === selectedCategory;

            const matchesTransmission =
                selectedTransmission === 'all' ||
                group.transmission === selectedTransmission;

            const matchesStatus =
                selectedStatus === 'all' ||
                (selectedStatus === 'available' &&
                    group.availableUnits.length > 0) ||
                (selectedStatus === 'rented' &&
                    group.availableUnits.length === 0 &&
                    group.rentedUnits.length > 0) ||
                (selectedStatus === 'maintenance' &&
                    group.availableUnits.length === 0 &&
                    group.maintenanceUnits.length > 0);

            return (
                matchesSearch &&
                matchesCategory &&
                matchesTransmission &&
                matchesStatus
            );
        });
    }, [
        carGroups,
        search,
        selectedCategory,
        selectedTransmission,
        selectedStatus,
    ]);

    return (
        <section
            id="katalog"
            className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8"
        >
            <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
                <div>
                    <span className="text-xs font-bold tracking-wider text-blue-600 uppercase dark:text-blue-400">
                        Armada Pilihan Terbaik
                    </span>
                    <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                        Katalog Mobil Siap Jalan
                    </h2>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                        Klik tombol{' '}
                        <span className="font-semibold">Sewa Sekarang</span>{' '}
                        pada mobil pilihan Anda untuk menghitung biaya otomatis.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {availableCategories.map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategory(cat)}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                                selectedCategory === cat
                                    ? 'bg-blue-600 text-white shadow-sm'
                                    : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                            }`}
                        >
                            {cat === 'all' ? 'Semua Kategori' : cat}
                        </button>
                    ))}
                </div>
            </div>

            {/* Filter Bar */}
            <div className="mb-8 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
                <div className="relative sm:col-span-6">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                    <Input
                        aria-label="Cari kendaraan"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Cari nama mobil, merk (Toyota, Honda, Mitsubishi), atau plat nomor..."
                        className="pl-9"
                    />
                </div>

                <div className="sm:col-span-3">
                    <select
                        aria-label="Filter transmisi kendaraan"
                        value={selectedTransmission}
                        onChange={(e) =>
                            setSelectedTransmission(e.target.value)
                        }
                        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none dark:bg-slate-900"
                    >
                        <option value="all">Semua Transmisi</option>
                        <option value="Automatic">Automatic (Matic)</option>
                        <option value="Manual">Manual</option>
                    </select>
                </div>

                <div className="sm:col-span-3">
                    <select
                        aria-label="Filter status ketersediaan unit"
                        value={selectedStatus}
                        onChange={(e) => setSelectedStatus(e.target.value)}
                        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm font-medium shadow-xs focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none dark:bg-slate-900"
                    >
                        <option value="all">Semua Status Unit</option>
                        <option value="available">Tersedia</option>
                        <option value="rented">Sedang Disewa</option>
                        <option value="maintenance">Dalam Perawatan</option>
                    </select>
                </div>
            </div>

            {/* Cars Grid - 1 Kartu Unik per Model Kendaraan */}
            {filteredGroups.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
                    <CarFront className="mb-3 size-10 text-slate-400" />
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        Tidak Ada Kendaraan yang Sesuai Filter
                    </h3>
                    <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                        Coba ubah kata kunci pencarian, kategori, transmisi,
                        atau status unit untuk menampilkan armada lainnya.
                    </p>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={resetFilters}
                        className="mt-4 gap-1.5"
                    >
                        <RotateCcw className="size-3.5" />
                        <span>Reset Filter</span>
                    </Button>
                </div>
            ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {filteredGroups.map((group) => (
                        <CarGroupCard
                            key={group.key}
                            group={group}
                            onRent={onSelectCar}
                        />
                    ))}
                </div>
            )}
        </section>
    );
}
