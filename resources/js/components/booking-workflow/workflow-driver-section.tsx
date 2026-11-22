import { router } from '@inertiajs/react';
import { CheckCircle2, DollarSign, IdCard, Save } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatRupiah } from '@/lib/rental-utils';
import type { Booking, Driver } from '@/types/rental';

interface WorkflowDriverSectionProps {
    booking: Booking;
    drivers: Driver[];
    userRole: string;
    isReadOnly?: boolean;
}

export function WorkflowDriverSection({
    booking,
    drivers,
    userRole,
    isReadOnly = false,
}: WorkflowDriverSectionProps) {
    const canAssign =
        userRole === 'admin' &&
        !isReadOnly &&
        booking.status !== 'completed' &&
        booking.status !== 'cancelled';

    const [selectedDriverId, setSelectedDriverId] = useState<string>(
        booking.driver_id ? String(booking.driver_id) : '',
    );
    const [commissionAmount, setCommissionAmount] = useState<string>(() => {
        if (
            booking.driver_commission_amount &&
            booking.driver_commission_amount > 0
        ) {
            return String(booking.driver_commission_amount);
        }
        const matched = drivers.find((d) => d.id === booking.driver_id);
        return matched
            ? String(matched.daily_commission_rate * booking.total_days)
            : '';
    });
    const [isSaving, setIsSaving] = useState(false);
    const [isPayingCommission, setIsPayingCommission] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const handleDriverSelectChange = (nextId: string) => {
        setSelectedDriverId(nextId);
        if (!nextId) {
            setCommissionAmount('0');
            return;
        }
        const matched = drivers.find((d) => String(d.id) === nextId);
        if (matched) {
            setCommissionAmount(
                String(matched.daily_commission_rate * booking.total_days),
            );
        }
    };

    const handleAssignDriver = () => {
        if (!canAssign) {
            return;
        }
        setErrors({});
        setIsSaving(true);
        router.patch(
            `/bookings/${booking.id}/assign-driver`,
            {
                driver_id: selectedDriverId ? Number(selectedDriverId) : null,
                driver_commission_amount:
                    commissionAmount !== '' ? Number(commissionAmount) : null,
            },
            {
                preserveScroll: true,
                onError: (serverErrors) => {
                    setErrors(serverErrors);
                },
                onFinish: () => {
                    setIsSaving(false);
                },
            },
        );
    };

    const handlePayCommission = () => {
        if (userRole !== 'admin' || isReadOnly || !booking.driver_id) {
            return;
        }
        setIsPayingCommission(true);
        router.patch(
            `/bookings/${booking.id}/driver-commission-paid`,
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setIsPayingCommission(false);
                },
            },
        );
    };

    return (
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 text-sm font-bold text-indigo-900 dark:text-indigo-200">
                    <IdCard className="size-4 text-indigo-600 dark:text-indigo-400" />
                    <span>Penugasan Sopir &amp; Komisi</span>
                </h4>

                {booking.driver ? (
                    <Badge
                        variant="outline"
                        className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    >
                        Sopir: {booking.driver.name} (
                        {booking.driver.license_type})
                    </Badge>
                ) : (
                    <Badge
                        variant="outline"
                        className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    >
                        Belum Ada Sopir Ditugaskan
                    </Badge>
                )}
            </div>

            {booking.driver && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs">
                    <span>
                        WA Sopir: <strong>{booking.driver.phone}</strong> • No.
                        SIM: <strong>{booking.driver.license_number}</strong>
                    </span>
                    <div className="flex items-center gap-2">
                        <span>
                            Komisi:{' '}
                            <strong>
                                {formatRupiah(
                                    booking.driver_commission_amount ?? 0,
                                )}
                            </strong>
                        </span>
                        <Badge
                            variant="outline"
                            className={
                                booking.driver_commission_status === 'paid'
                                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                                    : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400'
                            }
                        >
                            {booking.driver_commission_status === 'paid'
                                ? 'Komisi Dibayar'
                                : 'Komisi Pending'}
                        </Badge>
                    </div>
                </div>
            )}

            {canAssign ? (
                <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                            <Label
                                htmlFor="workflow_driver_id"
                                className="text-xs"
                            >
                                Pilih Sopir Bertugas
                            </Label>
                            <select
                                id="workflow_driver_id"
                                value={selectedDriverId}
                                onChange={(e) =>
                                    handleDriverSelectChange(e.target.value)
                                }
                                className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs"
                            >
                                <option value="">
                                    -- Belum / Lepas Penugasan --
                                </option>
                                {drivers.map((d) => (
                                    <option
                                        key={d.id}
                                        value={String(d.id)}
                                        disabled={d.status === 'off_duty'}
                                    >
                                        {d.name} ({d.license_type} •{' '}
                                        {d.status === 'off_duty'
                                            ? 'Off / Cuti'
                                            : formatRupiah(
                                                  d.daily_commission_rate,
                                              ) + '/hr'}
                                        )
                                    </option>
                                ))}
                            </select>
                            <InputError message={errors.driver_id} />
                        </div>

                        <div className="space-y-1">
                            <Label
                                htmlFor="workflow_driver_commission"
                                className="text-xs"
                            >
                                Nominal Komisi Sopir (Rp)
                            </Label>
                            <Input
                                id="workflow_driver_commission"
                                type="text"
                                inputMode="numeric"
                                value={commissionAmount}
                                onChange={(e) =>
                                    setCommissionAmount(
                                        e.target.value.replace(/\D/g, ''),
                                    )
                                }
                                placeholder="0"
                            />
                            <InputError
                                message={errors.driver_commission_amount}
                            />
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                        {booking.driver_id &&
                            booking.driver_commission_status !== 'paid' && (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={isPayingCommission}
                                    onClick={handlePayCommission}
                                    className="gap-1.5 border-emerald-500/40 text-xs text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300"
                                >
                                    <DollarSign className="size-3.5" />
                                    <span>Tandai Komisi Dibayar</span>
                                </Button>
                            )}

                        <Button
                            type="button"
                            size="sm"
                            disabled={isSaving}
                            onClick={handleAssignDriver}
                            className="gap-1.5 bg-indigo-600 text-xs text-white hover:bg-indigo-500"
                        >
                            <Save className="size-3.5" />
                            <span>
                                {isSaving
                                    ? 'Menyimpan...'
                                    : 'Simpan Penugasan Sopir'}
                            </span>
                        </Button>
                    </div>
                </div>
            ) : (
                userRole === 'admin' &&
                !isReadOnly &&
                booking.driver_id &&
                booking.driver_commission_status !== 'paid' &&
                booking.status !== 'cancelled' && (
                    <div className="flex justify-end">
                        <Button
                            type="button"
                            size="sm"
                            disabled={isPayingCommission}
                            onClick={handlePayCommission}
                            className="gap-1.5 bg-emerald-600 text-xs text-white hover:bg-emerald-500"
                        >
                            <CheckCircle2 className="size-3.5" />
                            <span>Tandai Komisi Sopir Sudah Dibayar</span>
                        </Button>
                    </div>
                )
            )}
        </div>
    );
}
