import { Car as CarIcon, Fuel, Gauge, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { applyCarImageFallback, formatRupiah } from '@/lib/rental-utils';
import type { Car, CarGroup } from '@/types/rental';

interface CarGroupCardProps {
    group: CarGroup;
    onRent: (car: Car) => void;
}

export function CarGroupCard({ group, onRent }: CarGroupCardProps) {
    return (
        <div className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900">
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                {group.image_url ? (
                    <img
                        src={group.image_url}
                        alt={group.name}
                        onError={applyCarImageFallback}
                        className="size-full object-cover transition duration-500 group-hover:scale-105"
                        loading="lazy"
                    />
                ) : (
                    <div className="flex size-full items-center justify-center">
                        <CarIcon className="size-12 text-slate-400" />
                    </div>
                )}

                <div className="absolute top-3 left-3 flex gap-1.5">
                    <Badge
                        variant="outline"
                        className="border-slate-900/20 bg-slate-900/75 text-white backdrop-blur-sm"
                    >
                        {group.category}
                    </Badge>
                    <Badge
                        variant="outline"
                        className="border-slate-900/20 bg-white/90 text-slate-900 backdrop-blur-sm"
                    >
                        {group.year}
                    </Badge>
                </div>

                <div className="absolute top-3 right-3">
                    {group.isAvailable ? (
                        <Badge
                            variant="outline"
                            className="border-emerald-500/40 bg-emerald-500/90 font-bold text-white shadow-xs backdrop-blur-sm"
                        >
                            {group.availableUnits.length} Unit Siap
                        </Badge>
                    ) : group.rentedUnits.length > 0 ? (
                        <Badge
                            variant="outline"
                            className="border-blue-500/40 bg-blue-600/90 font-bold text-white shadow-xs backdrop-blur-sm"
                        >
                            Sedang Disewa
                        </Badge>
                    ) : (
                        <Badge
                            variant="outline"
                            className="border-amber-500/40 bg-amber-600/90 font-bold text-white shadow-xs backdrop-blur-sm"
                        >
                            Dalam Perawatan
                        </Badge>
                    )}
                </div>
            </div>

            <div className="flex flex-1 flex-col p-5">
                {/* Status Plat & Unit yang dimiliki model ini */}
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-100 pb-2.5 text-xs dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-1">
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            Armada ({group.units.length}):
                        </span>
                        {group.units.map((unit) => (
                            <span
                                key={unit.id}
                                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold transition ${
                                    unit.status === 'available'
                                        ? 'border-emerald-400/60 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                        : unit.status === 'rented'
                                          ? 'border-blue-400/60 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                                          : 'border-amber-400/60 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                }`}
                                title={`Plat: ${unit.license_plate} (${unit.status === 'available' ? 'Tersedia Siap Jalan' : unit.status === 'rented' ? 'Sedang Dipakai Pelanggan' : 'Dalam Perawatan'})`}
                            >
                                {unit.license_plate}
                            </span>
                        ))}
                    </div>
                    <span className="font-medium text-slate-500 dark:text-slate-400">
                        {group.totalTrips} trip
                    </span>
                </div>

                <h3 className="line-clamp-1 text-base font-bold text-slate-900 dark:text-white">
                    {group.name}
                </h3>

                <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                    {group.description}
                </p>

                {/* Specs */}
                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs dark:bg-slate-800/60">
                    <div className="flex flex-col items-center gap-1 text-center">
                        <Gauge className="size-3.5 text-blue-600 dark:text-blue-400" />
                        <span className="font-medium">
                            {group.transmission}
                        </span>
                    </div>
                    <div className="flex flex-col items-center gap-1 text-center">
                        <Users className="size-3.5 text-blue-600 dark:text-blue-400" />
                        <span className="font-medium">{group.seats} Kursi</span>
                    </div>
                    <div className="flex flex-col items-center gap-1 text-center">
                        <Fuel className="size-3.5 text-blue-600 dark:text-blue-400" />
                        <span className="font-medium">{group.fuel_type}</span>
                    </div>
                </div>

                {/* Features tags */}
                {group.features && group.features.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1">
                        {group.features.slice(0, 3).map((feat) => (
                            <span
                                key={feat}
                                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                            >
                                {feat}
                            </span>
                        ))}
                    </div>
                )}

                <div className="mt-auto pt-5">
                    <div className="flex items-end justify-between border-t border-slate-100 pt-3.5 dark:border-slate-800">
                        <div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                Harga Sewa / Hari
                            </span>
                            <p className="text-lg font-extrabold text-blue-600 dark:text-blue-400">
                                {formatRupiah(group.price_per_day)}
                            </p>
                        </div>

                        {group.isAvailable ? (
                            <Button
                                type="button"
                                size="sm"
                                onClick={() =>
                                    onRent(
                                        group.availableUnits[0] ||
                                            group.units[0],
                                    )
                                }
                                className="bg-blue-600 font-semibold text-white shadow-sm hover:bg-blue-500"
                            >
                                Sewa Sekarang
                            </Button>
                        ) : group.rentedUnits.length > 0 ? (
                            <Button
                                type="button"
                                size="sm"
                                onClick={() =>
                                    onRent(
                                        group.rentedUnits[0] || group.units[0],
                                    )
                                }
                                variant="outline"
                                className="border-blue-500/40 bg-blue-500/10 font-semibold text-blue-600 hover:bg-blue-500/20 dark:text-blue-400"
                            >
                                Pre-Booking Jadwal
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                size="sm"
                                disabled
                                variant="outline"
                                className="cursor-not-allowed border-amber-500/30 bg-amber-500/10 font-semibold text-amber-600 opacity-90 dark:text-amber-400"
                            >
                                Dalam Perawatan
                            </Button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
