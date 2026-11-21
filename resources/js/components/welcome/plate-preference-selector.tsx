import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { getRoleTheme } from '@/lib/role-theme';
import type { Car } from '@/types/rental';

interface PlatePreferenceSelectorProps {
    selectedCar: Car;
    currentModelUnits: Car[];
    plateOption: 'free' | 'specific';
    cars: Car[];
    userRole?: string;
    onSelectFree: () => void;
    onSelectSpecificMode: () => void;
    onSelectSpecificCar: (car: Car) => void;
}

export function PlatePreferenceSelector({
    selectedCar,
    currentModelUnits,
    plateOption,
    cars,
    userRole = 'guest',
    onSelectFree,
    onSelectSpecificMode,
    onSelectSpecificCar,
}: PlatePreferenceSelectorProps) {
    const theme = getRoleTheme(userRole);
    const activeCardClass =
        userRole === 'marketing'
            ? 'border-orange-500 bg-orange-50/80 text-orange-900 ring-2 ring-orange-500/30 dark:bg-orange-950/40 dark:text-orange-200'
            : userRole === 'owner'
              ? 'border-purple-500 bg-purple-50/80 text-purple-900 ring-2 ring-purple-500/30 dark:bg-purple-950/40 dark:text-purple-200'
              : 'border-blue-500 bg-blue-50/80 text-blue-900 ring-2 ring-blue-500/30 dark:bg-blue-950/40 dark:text-blue-200';
    const infoBoxClass =
        userRole === 'marketing'
            ? 'border-orange-500/30 bg-orange-500/10 text-orange-800 dark:text-orange-300'
            : userRole === 'owner'
              ? 'border-purple-500/30 bg-purple-500/10 text-purple-800 dark:text-purple-300'
              : 'border-blue-500/30 bg-blue-500/10 text-blue-800 dark:text-blue-300';

    return (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <div>
                <Label className="text-xs font-bold tracking-wider text-slate-700 uppercase dark:text-slate-300">
                    Pilihan Nomor Plat
                </Label>
                <p className="text-[11px] text-slate-500">
                    Serahkan ke tim atau pilih nomor plat tertentu.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                    type="button"
                    onClick={onSelectFree}
                    className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                        plateOption === 'free'
                            ? activeCardClass
                            : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900'
                    }`}
                >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                        <span>Plat Bebas</span>
                        {plateOption === 'free' && (
                            <Badge
                                className={`${theme.solidBadge} px-1.5 py-0 text-[10px]`}
                            >
                                Dipilih
                            </Badge>
                        )}
                    </div>
                    <span className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        Unit tersedia dipilih otomatis
                    </span>
                </button>

                <button
                    type="button"
                    onClick={onSelectSpecificMode}
                    className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                        plateOption === 'specific'
                            ? activeCardClass
                            : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900'
                    }`}
                >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                        <span>Pilih Plat Sendiri</span>
                        {plateOption === 'specific' && (
                            <Badge
                                className={`${theme.solidBadge} px-1.5 py-0 text-[10px]`}
                            >
                                Dipilih
                            </Badge>
                        )}
                    </div>
                    <span className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        Tentukan nomor plat unit secara spesifik
                    </span>
                </button>
            </div>

            {plateOption === 'specific' ? (
                <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                    <Label
                        htmlFor="specific_plate_select"
                        className="text-xs font-semibold"
                    >
                        Nomor Plat ({selectedCar.name})
                    </Label>
                    <select
                        id="specific_plate_select"
                        value={selectedCar.id}
                        onChange={(e) => {
                            const targetId = Number(e.target.value);
                            const found = cars.find((c) => c.id === targetId);
                            if (found) {
                                onSelectSpecificCar(found);
                            }
                        }}
                        className="flex h-10 w-full rounded-md border border-input bg-white px-3 py-1 font-mono text-xs font-bold shadow-xs focus-visible:ring-1 focus-visible:ring-ring dark:bg-slate-900"
                    >
                        {currentModelUnits.map((c) => (
                            <option key={c.id} value={c.id}>
                                Plat {c.license_plate} —{' '}
                                {c.status === 'available'
                                    ? 'Tersedia'
                                    : c.status === 'rented'
                                      ? 'Sedang Disewa'
                                      : 'Dalam Perawatan'}
                            </option>
                        ))}
                    </select>

                    {/* Status Alert Dinamis Berdasarkan Plat yang Dipilih */}
                    {selectedCar.status === 'rented' ? (
                        <div className="flex items-start gap-2.5 rounded-xl border border-blue-500/40 bg-blue-500/10 p-3 text-xs text-blue-900 dark:border-blue-500/40 dark:bg-blue-950/60 dark:text-blue-200">
                            <Info className="mt-0.5 size-4 shrink-0 text-blue-600 dark:text-blue-400" />
                            <div>
                                <p className="font-bold">
                                    Unit Sedang Beroperasi (Tersedia untuk
                                    Pre-Booking)
                                </p>
                                <p className="mt-0.5 leading-relaxed">
                                    Unit{' '}
                                    <strong>
                                        {selectedCar.name} (
                                        {selectedCar.license_plate})
                                    </strong>{' '}
                                    sedang disewa saat ini, namun tetap dapat
                                    dipesan untuk tanggal yang tidak bentrok.
                                </p>
                            </div>
                        </div>
                    ) : selectedCar.status === 'maintenance' ? (
                        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/50 bg-amber-500/15 p-3.5 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-200">
                            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
                            <div>
                                <p className="text-sm font-bold">
                                    Unit Dalam Perawatan
                                </p>
                                <p className="mt-1 text-xs leading-relaxed">
                                    Unit{' '}
                                    <strong>
                                        {selectedCar.name} (
                                        {selectedCar.license_plate})
                                    </strong>{' '}
                                    sedang dalam perawatan. Silakan pilih plat
                                    lain yang tersedia.
                                </p>
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-xs text-emerald-800 dark:text-emerald-300">
                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            <p className="font-medium">
                                Unit{' '}
                                <strong>
                                    {selectedCar.name} (
                                    {selectedCar.license_plate})
                                </strong>{' '}
                                siap dipesan.
                            </p>
                        </div>
                    )}
                </div>
            ) : (
                <div className="space-y-2 border-t border-slate-200 pt-2 text-[11px] dark:border-slate-700">
                    {currentModelUnits.some(
                        (u) => u.status !== 'maintenance',
                    ) ? (
                        <div
                            className={`flex items-start gap-2 rounded-xl border p-2.5 ${infoBoxClass}`}
                        >
                            <Info
                                className={`mt-0.5 size-4 shrink-0 ${theme.iconText}`}
                            />
                            <p>
                                Unit terbaik untuk{' '}
                                <strong>{selectedCar.name}</strong> akan
                                disiapkan sesuai jadwal tanggal sewa Anda.
                            </p>
                        </div>
                    ) : (
                        <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-2.5 text-rose-800 dark:text-rose-300">
                            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                            <p>
                                Seluruh unit <strong>{selectedCar.name}</strong>{' '}
                                sedang dalam perawatan. Silakan pilih model
                                lain.
                            </p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
