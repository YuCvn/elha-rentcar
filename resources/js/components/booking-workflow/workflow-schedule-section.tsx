import { Calendar } from 'lucide-react';
import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatRupiah } from '@/lib/rental-utils';
import { getRoleTheme } from '@/lib/role-theme';

interface WorkflowScheduleSectionProps {
    userRole?: string;
    canEdit?: boolean;
    startDate: string;
    endDate: string;
    pickupTime: string;
    returnTime: string;
    pickupLocation: string;
    returnLocation: string;
    withDriver: boolean;
    driverRate: number;
    errors?: Record<string, string>;
    onChangeStartDate: (value: string) => void;
    onChangeEndDate: (value: string) => void;
    onChangePickupTime: (value: string) => void;
    onChangeReturnTime: (value: string) => void;
    onChangePickupLocation: (value: string) => void;
    onChangeReturnLocation: (value: string) => void;
    onChangeWithDriver: (checked: boolean) => void;
}

export function WorkflowScheduleSection({
    userRole = 'admin',
    canEdit = true,
    startDate,
    endDate,
    pickupTime,
    returnTime,
    pickupLocation,
    returnLocation,
    withDriver,
    driverRate,
    errors,
    onChangeStartDate,
    onChangeEndDate,
    onChangePickupTime,
    onChangeReturnTime,
    onChangePickupLocation,
    onChangeReturnLocation,
    onChangeWithDriver,
}: WorkflowScheduleSectionProps) {
    const theme = getRoleTheme(userRole);

    return (
        <div className="rounded-xl border border-border p-4">
            <h4 className="mb-3 flex items-center gap-2 text-sm font-bold">
                <Calendar className={`size-4 ${theme.iconText}`} />
                <span>Jadwal & Lokasi Serah Terima</span>
            </h4>
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                    <Label htmlFor="wf_start">Tanggal Mulai Final *</Label>
                    <Input
                        id="wf_start"
                        type="date"
                        disabled={!canEdit}
                        value={startDate}
                        onChange={(e) => onChangeStartDate(e.target.value)}
                    />
                    <InputError message={errors?.start_date} />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="wf_end">Tanggal Selesai Final *</Label>
                    <Input
                        id="wf_end"
                        type="date"
                        disabled={!canEdit}
                        min={startDate}
                        value={endDate}
                        onChange={(e) => onChangeEndDate(e.target.value)}
                    />
                    <InputError message={errors?.end_date} />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="wf_pickup_time">Jam Ambil *</Label>
                    <Input
                        id="wf_pickup_time"
                        type="time"
                        disabled={!canEdit}
                        value={pickupTime}
                        onChange={(e) => onChangePickupTime(e.target.value)}
                    />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="wf_return_time">Jam Kembali *</Label>
                    <Input
                        id="wf_return_time"
                        type="time"
                        disabled={!canEdit}
                        value={returnTime}
                        onChange={(e) => onChangeReturnTime(e.target.value)}
                    />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="wf_pickup">
                        Lokasi Pengambilan / Jemput
                    </Label>
                    <Input
                        id="wf_pickup"
                        disabled={!canEdit}
                        value={pickupLocation}
                        onChange={(e) => onChangePickupLocation(e.target.value)}
                    />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="wf_return">Lokasi Pengembalian</Label>
                    <Input
                        id="wf_return"
                        disabled={!canEdit}
                        value={returnLocation}
                        onChange={(e) => onChangeReturnLocation(e.target.value)}
                    />
                </div>
                <div className="sm:col-span-2">
                    <label
                        className={`flex items-center gap-2.5 text-sm font-medium ${canEdit ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'}`}
                    >
                        <input
                            type="checkbox"
                            disabled={!canEdit}
                            checked={withDriver}
                            onChange={(e) =>
                                onChangeWithDriver(e.target.checked)
                            }
                            className="size-4 rounded border-border"
                        />
                        <span>
                            Termasuk Layanan Sopir Resmi (+
                            {formatRupiah(driverRate)}/hari)
                        </span>
                    </label>
                </div>
            </div>
        </div>
    );
}
