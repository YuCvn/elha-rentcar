import {
    Calendar,
    Car as CarIcon,
    Check,
    Fuel,
    Gauge,
    Users,
    ZoomIn,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { applyCarImageFallback, formatRupiah } from '@/lib/rental-utils';
import { getRoleTheme } from '@/lib/role-theme';
import type { Car } from '@/types/rental';

interface BookingModalCarSummaryProps {
    car: Car;
    userRole?: string;
    onOpenZoom: () => void;
}

export function BookingModalCarSummary({
    car,
    userRole = 'guest',
    onOpenZoom,
}: BookingModalCarSummaryProps) {
    const theme = getRoleTheme(userRole);

    return (
        <>
            {/* Foto Mobil dengan Tombol Perbesar / Zoom */}
            <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-inner dark:border-slate-800">
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-950">
                    {car.image_url ? (
                        <img
                            src={car.image_url}
                            alt={car.name}
                            onError={applyCarImageFallback}
                            className="size-full cursor-pointer object-cover transition duration-300 hover:scale-102"
                            onClick={onOpenZoom}
                            title="Klik untuk memperbesar foto (Zoom)"
                        />
                    ) : (
                        <div className="flex size-full items-center justify-center text-slate-500">
                            <CarIcon className="size-16" />
                        </div>
                    )}

                    <div className="absolute top-3 left-3 flex gap-1.5">
                        <Badge
                            variant="outline"
                            className="border-slate-900/40 bg-slate-900/80 text-white backdrop-blur-sm"
                        >
                            {car.category}
                        </Badge>
                        <Badge
                            variant="outline"
                            className="border-slate-900/40 bg-white/95 font-bold text-slate-900 backdrop-blur-sm"
                        >
                            {car.year}
                        </Badge>
                    </div>

                    {car.image_url && (
                        <button
                            type="button"
                            onClick={onOpenZoom}
                            className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-black/75 px-3 py-1.5 text-xs font-semibold text-white shadow-md backdrop-blur-md transition hover:bg-black/90"
                        >
                            <ZoomIn className="size-3.5" />
                            <span>Perbesar Foto</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Bagian Deskripsi Lengkap & Spesifikasi Kendaraan */}
            <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="flex items-center justify-between border-b border-slate-200/80 pb-2 dark:border-slate-700">
                    <h4 className="text-xs font-bold tracking-wider text-slate-800 uppercase dark:text-slate-200">
                        Spesifikasi Unit
                    </h4>
                    <span
                        className={`text-xs font-extrabold ${theme.accentText}`}
                    >
                        {formatRupiah(car.price_per_day)} / hari
                    </span>
                </div>

                {/* Teks Deskripsi Lengkap yang dapat dibaca jelas */}
                <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                    <p className="mb-1 font-semibold text-slate-900 dark:text-white">
                        Deskripsi
                    </p>
                    <p>
                        {car.description ||
                            'Kondisi unit terawat dan siap digunakan.'}
                    </p>
                </div>

                {/* Grid 4 Spesifikasi Utama */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900">
                        <Gauge
                            className={`size-4 shrink-0 ${theme.iconText}`}
                        />
                        <div>
                            <p className="text-[10px] text-slate-500">
                                Transmisi
                            </p>
                            <p className="font-bold">{car.transmission}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900">
                        <Users
                            className={`size-4 shrink-0 ${theme.iconText}`}
                        />
                        <div>
                            <p className="text-[10px] text-slate-500">
                                Kapasitas
                            </p>
                            <p className="font-bold">{car.seats} Kursi</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900">
                        <Fuel className={`size-4 shrink-0 ${theme.iconText}`} />
                        <div>
                            <p className="text-[10px] text-slate-500">
                                Bahan Bakar
                            </p>
                            <p className="font-bold">{car.fuel_type}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900">
                        <Calendar
                            className={`size-4 shrink-0 ${theme.iconText}`}
                        />
                        <div>
                            <p className="text-[10px] text-slate-500">
                                Tahun Unit
                            </p>
                            <p className="font-bold">{car.year}</p>
                        </div>
                    </div>
                </div>

                {/* Daftar Fitur / Fasilitas Lengkap */}
                {car.features && car.features.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                        <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                            Fasilitas & Fitur Terpasang:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                            {car.features.map((feat) => (
                                <span
                                    key={feat}
                                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                                >
                                    <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                                    {feat}
                                </span>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}
