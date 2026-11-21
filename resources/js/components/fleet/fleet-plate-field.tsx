import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getRoleTheme } from '@/lib/role-theme';
import type { Car } from '@/types/rental';

interface FleetPlateFieldProps {
    editingCar: Car | null;
    editingModelUnits: Car[];
    isEditingPlateText: boolean;
    licensePlate: string;
    userRole?: string;
    error?: string;
    onToggleEditPlateText: () => void;
    onSwitchEditingUnit: (car: Car) => void;
    onChangeLicensePlate: (value: string) => void;
}

export function FleetPlateField({
    editingCar,
    editingModelUnits,
    isEditingPlateText,
    licensePlate,
    userRole = 'admin',
    error,
    onToggleEditPlateText,
    onSwitchEditingUnit,
    onChangeLicensePlate,
}: FleetPlateFieldProps) {
    const theme = getRoleTheme(userRole);

    return (
        <div className="space-y-1.5 sm:col-span-2">
            {editingCar ? (
                <>
                    <div className="flex items-center justify-between">
                        <Label htmlFor="editing_unit_select">
                            Pilihan Plat Nomor Kendaraan (
                            {editingModelUnits.length} Unit Terdaftar) *
                        </Label>
                        <button
                            type="button"
                            onClick={onToggleEditPlateText}
                            className={`text-xs font-semibold hover:underline ${theme.accentText}`}
                        >
                            {isEditingPlateText
                                ? 'Kembali ke Daftar Plat'
                                : 'Ubah Nomor Plat'}
                        </button>
                    </div>

                    {!isEditingPlateText ? (
                        <div className="space-y-1.5">
                            <select
                                id="editing_unit_select"
                                value={editingCar.id}
                                onChange={(e) => {
                                    const target = editingModelUnits.find(
                                        (u) => u.id === Number(e.target.value),
                                    );
                                    if (target) {
                                        onSwitchEditingUnit(target);
                                    }
                                }}
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-1 font-mono text-sm font-bold shadow-xs focus-visible:ring-1 focus-visible:ring-ring"
                            >
                                {editingModelUnits.map((u) => (
                                    <option key={u.id} value={u.id}>
                                        {u.license_plate} —{' '}
                                        {u.status === 'available'
                                            ? 'Tersedia'
                                            : u.status === 'rented'
                                              ? 'Sedang Disewa'
                                              : 'Perawatan'}
                                    </option>
                                ))}
                            </select>
                            <p className="text-[11px] text-muted-foreground">
                                Pilih plat nomor untuk beralih ke unit lain dari
                                model yang sama.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-1.5">
                            <Input
                                id="license_plate"
                                required
                                value={licensePlate}
                                onChange={(e) =>
                                    onChangeLicensePlate(
                                        e.target.value.toUpperCase(),
                                    )
                                }
                                placeholder="Contoh: T 1985 ELH"
                                className="font-mono font-bold tracking-wider uppercase"
                                autoFocus
                            />
                            <p className="text-[11px] text-muted-foreground">
                                Masukkan nomor plat baru lalu simpan perubahan.
                            </p>
                        </div>
                    )}
                </>
            ) : (
                <>
                    <Label htmlFor="license_plate">
                        Plat Nomor Kendaraan (Unit Baru) *
                    </Label>
                    <Input
                        id="license_plate"
                        required
                        value={licensePlate}
                        onChange={(e) =>
                            onChangeLicensePlate(e.target.value.toUpperCase())
                        }
                        placeholder="Contoh: T 1322 ELH"
                        className="font-mono font-bold tracking-wider uppercase"
                    />
                </>
            )}
            <InputError message={error} />
        </div>
    );
}
