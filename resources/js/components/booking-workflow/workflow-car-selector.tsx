import { Car as CarIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { formatRupiah } from '@/lib/rental-utils';
import { getRoleTheme } from '@/lib/role-theme';
import type { Booking, Car } from '@/types/rental';

interface WorkflowCarSelectorProps {
    booking: Booking;
    userRole?: string;
    selectedCarId: number;
    selectedCar: Car | null | undefined;
    availableCarOptions: Car[];
    carRate: number;
    canEdit: boolean;
    onSelectCarId: (carId: number) => void;
}

export function WorkflowCarSelector({
    booking,
    userRole = 'admin',
    selectedCarId,
    selectedCar,
    availableCarOptions,
    carRate,
    canEdit,
    onSelectCarId,
}: WorkflowCarSelectorProps) {
    const theme = getRoleTheme(userRole);

    return (
        <div className="rounded-xl border border-border bg-muted/20 p-4">
            <div className="mb-2 flex items-center justify-between">
                <h4 className="flex items-center gap-2 text-sm font-bold text-foreground">
                    <CarIcon className={`size-4 ${theme.iconText}`} />
                    <span>Unit & Nomor Plat</span>
                </h4>
                {selectedCarId !== booking.car_id ? (
                    <Badge className="bg-amber-500 text-[11px] text-white">
                        Plat Diubah
                    </Badge>
                ) : (
                    <Badge variant="outline" className="font-mono text-[11px]">
                        Plat: {selectedCar?.license_plate}
                    </Badge>
                )}
            </div>

            <div className="space-y-2">
                <Label
                    htmlFor="wf_car_select"
                    className="text-xs text-muted-foreground"
                >
                    Pilih Unit & Nomor Plat
                </Label>
                <select
                    id="wf_car_select"
                    value={selectedCarId}
                    disabled={!canEdit}
                    onChange={(e) => onSelectCarId(Number(e.target.value))}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-1 font-mono text-xs font-semibold shadow-xs focus-visible:ring-1 focus-visible:ring-ring"
                >
                    {availableCarOptions.map((c) => (
                        <option key={c.id} value={c.id}>
                            {c.license_plate} — {c.name} (
                            {formatRupiah(c.price_per_day)}/hari){' '}
                            {c.id === booking.car_id ? '(Unit Awal)' : ''}
                        </option>
                    ))}
                </select>

                <div className="flex flex-wrap items-center justify-between pt-1 text-xs">
                    <span className="text-muted-foreground">
                        Unit Terpilih:{' '}
                        <strong className="text-foreground">
                            {selectedCar?.name}
                        </strong>{' '}
                        • Plat:{' '}
                        <strong className="font-mono text-foreground">
                            {selectedCar?.license_plate}
                        </strong>{' '}
                        • Tarif:{' '}
                        <strong className="text-foreground">
                            {formatRupiah(carRate)}/hari
                        </strong>
                    </span>
                    {selectedCarId !== booking.car_id && (
                        <span className="font-medium text-amber-600 dark:text-amber-400">
                            Pindah plat dari{' '}
                            <strong>{booking.car?.license_plate}</strong> ke{' '}
                            <strong>{selectedCar?.license_plate}</strong>
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
}
