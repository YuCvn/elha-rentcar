import { router } from '@inertiajs/react';
import {
    CheckCircle2,
    ClipboardCheck,
    ExternalLink,
    KeyRound,
    Save,
    Upload,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatRupiah } from '@/lib/rental-utils';
import type { Booking } from '@/types/rental';

interface WorkflowBastSectionProps {
    booking: Booking;
    userRole: string;
    isReadOnly?: boolean;
    onSuccess?: () => void;
}

const FUEL_OPTIONS = [
    'Penuh (100%)',
    '3/4 (75%)',
    '1/2 (50%)',
    '1/4 (25%)',
    'Cadangan (<15%)',
];

export function WorkflowBastSection({
    booking,
    userRole,
    isReadOnly = false,
    onSuccess,
}: WorkflowBastSectionProps) {
    const canEditBast =
        userRole === 'admin' &&
        !isReadOnly &&
        booking.status !== 'completed' &&
        booking.status !== 'cancelled';

    const [initialOdometer, setInitialOdometer] = useState<string>(
        booking.initial_odometer !== null &&
            booking.initial_odometer !== undefined
            ? String(booking.initial_odometer)
            : '',
    );
    const [finalOdometer, setFinalOdometer] = useState<string>(
        booking.final_odometer !== null && booking.final_odometer !== undefined
            ? String(booking.final_odometer)
            : '',
    );
    const [initialFuel, setInitialFuel] = useState<string>(
        booking.initial_fuel_level || 'Penuh (100%)',
    );
    const [finalFuel, setFinalFuel] = useState<string>(
        booking.final_fuel_level || 'Penuh (100%)',
    );
    const [securityDeposit, setSecurityDeposit] = useState<string>(
        booking.security_deposit ? String(booking.security_deposit) : '0',
    );
    const [depositStatus, setDepositStatus] = useState<
        'none' | 'held' | 'returned' | 'forfeited'
    >(booking.deposit_status ?? 'none');
    const [penaltyFee, setPenaltyFee] = useState<string>(
        booking.penalty_fee ? String(booking.penalty_fee) : '0',
    );
    const [penaltyPaid, setPenaltyPaid] = useState<boolean>(() =>
        Boolean(
            (booking.penalty_fee ?? 0) > 0 &&
            booking.payment_status === 'paid' &&
            (booking.paid_amount ?? 0) >= booking.total_price,
        ),
    );
    const [handoverNotes, setHandoverNotes] = useState<string>(
        booking.handover_notes ?? '',
    );
    const [damageNotes, setDamageNotes] = useState<string>(
        booking.damage_notes ?? '',
    );
    const [handoverPhoto, setHandoverPhoto] = useState<File | null>(null);
    const [returnPhoto, setReturnPhoto] = useState<File | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const parsedInitOdo = Number(initialOdometer);
    const parsedFinalOdo = Number(finalOdometer);
    const distanceTraveled =
        initialOdometer !== '' &&
        finalOdometer !== '' &&
        parsedFinalOdo >= parsedInitOdo
            ? parsedFinalOdo - parsedInitOdo
            : null;

    const handleSaveBast = (targetStatus?: 'ongoing' | 'completed') => {
        if (!canEditBast) {
            return;
        }

        if (
            initialOdometer !== '' &&
            finalOdometer !== '' &&
            Number(finalOdometer) < Number(initialOdometer)
        ) {
            const msg =
                'Odometer akhir tidak boleh lebih kecil dari odometer awal.';
            setErrors({ final_odometer: msg });
            toast.error(msg);
            return;
        }

        setErrors({});
        setIsSaving(true);
        router.post(
            `/bookings/${booking.id}/bast`,
            {
                initial_odometer:
                    initialOdometer !== '' ? Number(initialOdometer) : null,
                final_odometer:
                    finalOdometer !== '' ? Number(finalOdometer) : null,
                initial_fuel_level: initialFuel,
                final_fuel_level: finalFuel,
                security_deposit: Number(securityDeposit || 0),
                deposit_status: depositStatus,
                penalty_fee: Number(penaltyFee || 0),
                penalty_paid: penaltyPaid ? '1' : '0',
                handover_notes: handoverNotes.trim() || null,
                damage_notes: damageNotes.trim() || null,
                handover_photo: handoverPhoto,
                return_photo: returnPhoto,
                target_status: targetStatus ?? null,
            },
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => {
                    if (targetStatus && onSuccess) {
                        onSuccess();
                    }
                },
                onError: (serverErrors) => {
                    setErrors(serverErrors);
                },
                onFinish: () => {
                    setIsSaving(false);
                },
            },
        );
    };

    return (
        <div className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h4 className="flex items-center gap-2 text-sm font-bold text-blue-900 dark:text-blue-200">
                    <ClipboardCheck className="size-4 text-blue-600 dark:text-blue-400" />
                    <span>
                        Checklist Serah Terima &amp; Pengembalian Unit (BAST)
                    </span>
                </h4>
                {distanceTraveled !== null && (
                    <span className="rounded-md bg-blue-600/15 px-2.5 py-0.5 font-mono text-xs font-bold text-blue-700 dark:text-blue-300">
                        Total Jarak Tempuh:{' '}
                        {distanceTraveled.toLocaleString('id-ID')} KM
                    </span>
                )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                {/* Kolom 1: Serah Terima Awal (Check-Out) */}
                <div className="space-y-3 rounded-xl border border-border bg-background p-3.5">
                    <p className="text-xs font-bold tracking-wider text-blue-700 uppercase dark:text-blue-300">
                        1. Serah Terima Unit (Check-Out)
                    </p>

                    <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                            <Label htmlFor="bast_init_odo" className="text-xs">
                                Odometer Awal (KM)
                            </Label>
                            <Input
                                id="bast_init_odo"
                                type="text"
                                inputMode="numeric"
                                disabled={!canEditBast}
                                value={initialOdometer}
                                onChange={(e) =>
                                    setInitialOdometer(
                                        e.target.value.replace(/\D/g, ''),
                                    )
                                }
                                placeholder="Contoh: 45200"
                            />
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="bast_init_fuel" className="text-xs">
                                Level BBM Awal
                            </Label>
                            <select
                                id="bast_init_fuel"
                                disabled={!canEditBast}
                                value={initialFuel}
                                onChange={(e) => setInitialFuel(e.target.value)}
                                className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs disabled:opacity-60"
                            >
                                {FUEL_OPTIONS.map((opt) => (
                                    <option key={opt} value={opt}>
                                        {opt}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                            <Label htmlFor="bast_deposit" className="text-xs">
                                Uang Jaminan / Deposit (Rp)
                            </Label>
                            <Input
                                id="bast_deposit"
                                type="text"
                                inputMode="numeric"
                                disabled={!canEditBast}
                                value={securityDeposit}
                                onChange={(e) =>
                                    setSecurityDeposit(
                                        e.target.value.replace(/\D/g, ''),
                                    )
                                }
                                placeholder="Contoh: 500000"
                            />
                        </div>

                        <div className="space-y-1">
                            <Label
                                htmlFor="bast_deposit_status"
                                className="text-xs"
                            >
                                Status Deposit
                            </Label>
                            <select
                                id="bast_deposit_status"
                                disabled={!canEditBast}
                                value={depositStatus}
                                onChange={(e) =>
                                    setDepositStatus(
                                        e.target.value as
                                            | 'none'
                                            | 'held'
                                            | 'returned'
                                            | 'forfeited',
                                    )
                                }
                                className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs disabled:opacity-60"
                            >
                                <option value="none">Tidak Ada Deposit</option>
                                <option value="held">Ditahan di Kantor</option>
                                <option value="returned">
                                    Dikembalikan ke Penyewa
                                </option>
                                <option value="forfeited">
                                    Dipotong Denda / Kerusakan
                                </option>
                            </select>
                        </div>
                    </div>

                    <div className="space-y-1">
                        <Label
                            htmlFor="bast_handover_notes"
                            className="text-xs"
                        >
                            Catatan Kondisi Bodi &amp; Interior Awal
                        </Label>
                        <Input
                            id="bast_handover_notes"
                            disabled={!canEditBast}
                            value={handoverNotes}
                            onChange={(e) => setHandoverNotes(e.target.value)}
                            placeholder="Contoh: Bodi mulus, ban serep & dongkrak lengkap"
                        />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        {canEditBast && (
                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                                <Upload className="size-3.5" />
                                <span>
                                    {handoverPhoto
                                        ? handoverPhoto.name
                                        : 'Upload Foto Kondisi Awal'}
                                </span>
                                <input
                                    type="file"
                                    accept="image/*,.pdf"
                                    className="hidden"
                                    onChange={(e) =>
                                        setHandoverPhoto(
                                            e.target.files?.[0] ?? null,
                                        )
                                    }
                                />
                            </label>
                        )}
                        {booking.handover_photo_url && (
                            <a
                                href={`/bookings/${booking.id}/documents/handover_photo`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                            >
                                <ExternalLink className="size-3" />
                                <span>Lihat Foto Kondisi Awal</span>
                            </a>
                        )}
                    </div>
                </div>

                {/* Kolom 2: Pengembalian Unit (Check-In) */}
                <div className="space-y-3 rounded-xl border border-border bg-background p-3.5">
                    <p className="text-xs font-bold tracking-wider text-emerald-700 uppercase dark:text-emerald-300">
                        2. Pengembalian Unit (Check-In)
                    </p>

                    <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                            <Label htmlFor="bast_final_odo" className="text-xs">
                                Odometer Akhir (KM)
                            </Label>
                            <Input
                                id="bast_final_odo"
                                type="text"
                                inputMode="numeric"
                                disabled={!canEditBast}
                                value={finalOdometer}
                                onChange={(e) =>
                                    setFinalOdometer(
                                        e.target.value.replace(/\D/g, ''),
                                    )
                                }
                                placeholder="Contoh: 45650"
                            />
                            <InputError message={errors.final_odometer} />
                        </div>

                        <div className="space-y-1">
                            <Label
                                htmlFor="bast_final_fuel"
                                className="text-xs"
                            >
                                Level BBM Akhir
                            </Label>
                            <select
                                id="bast_final_fuel"
                                disabled={!canEditBast}
                                value={finalFuel}
                                onChange={(e) => setFinalFuel(e.target.value)}
                                className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 py-1 text-xs disabled:opacity-60"
                            >
                                {FUEL_OPTIONS.map((opt) => (
                                    <option key={opt} value={opt}>
                                        {opt}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="space-y-1">
                        <Label htmlFor="bast_penalty" className="text-xs">
                            Denda Keterlambatan / Klaim Kerusakan / BBM (Rp)
                        </Label>
                        <Input
                            id="bast_penalty"
                            type="text"
                            inputMode="numeric"
                            disabled={!canEditBast}
                            value={penaltyFee}
                            onChange={(e) =>
                                setPenaltyFee(e.target.value.replace(/\D/g, ''))
                            }
                            placeholder="0"
                        />
                        {Number(penaltyFee) > 0 && (
                            <div className="space-y-1.5 pt-1">
                                <span className="block text-[11px] font-medium text-rose-600 dark:text-rose-400">
                                    Tambahan Denda:{' '}
                                    {formatRupiah(Number(penaltyFee))}
                                </span>
                                {canEditBast && (
                                    <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
                                        <input
                                            type="checkbox"
                                            checked={penaltyPaid}
                                            onChange={(e) =>
                                                setPenaltyPaid(e.target.checked)
                                            }
                                            className="size-3.5 rounded border-input accent-blue-600"
                                        />
                                        <span>
                                            Denda sudah dibayar lunas saat
                                            pengembalian
                                        </span>
                                    </label>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="space-y-1">
                        <Label htmlFor="bast_damage_notes" className="text-xs">
                            Catatan Evaluasi Pengembalian / Kerusakan
                        </Label>
                        <Input
                            id="bast_damage_notes"
                            disabled={!canEditBast}
                            value={damageNotes}
                            onChange={(e) => setDamageNotes(e.target.value)}
                            placeholder="Contoh: Unit kembali bersih tanpa lecet, tepat waktu"
                        />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        {canEditBast && (
                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                                <Upload className="size-3.5" />
                                <span>
                                    {returnPhoto
                                        ? returnPhoto.name
                                        : 'Upload Foto Pengembalian'}
                                </span>
                                <input
                                    type="file"
                                    accept="image/*,.pdf"
                                    className="hidden"
                                    onChange={(e) =>
                                        setReturnPhoto(
                                            e.target.files?.[0] ?? null,
                                        )
                                    }
                                />
                            </label>
                        )}
                        {booking.return_photo_url && (
                            <a
                                href={`/bookings/${booking.id}/documents/return_photo`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                            >
                                <ExternalLink className="size-3" />
                                <span>Lihat Foto Pengembalian</span>
                            </a>
                        )}
                    </div>
                </div>
            </div>

            {canEditBast && (
                <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2 border-t border-blue-500/20 pt-3">
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isSaving}
                        onClick={() => handleSaveBast()}
                        className="gap-1.5 border-blue-500/40 text-xs text-blue-700 hover:bg-blue-500/10 dark:text-blue-300"
                    >
                        <Save className="size-3.5" />
                        <span>Simpan Data BAST</span>
                    </Button>

                    {booking.status === 'confirmed' &&
                        booking.payment_status === 'paid' && (
                            <Button
                                type="button"
                                size="sm"
                                disabled={isSaving}
                                onClick={() => handleSaveBast('ongoing')}
                                className="gap-1.5 bg-blue-600 text-xs text-white hover:bg-blue-500"
                            >
                                <KeyRound className="size-3.5" />
                                <span>Simpan BAST &amp; Serah Terima Unit</span>
                            </Button>
                        )}

                    {booking.status === 'ongoing' && (
                        <Button
                            type="button"
                            size="sm"
                            disabled={isSaving}
                            onClick={() => handleSaveBast('completed')}
                            className="gap-1.5 bg-emerald-600 text-xs text-white hover:bg-emerald-500"
                        >
                            <CheckCircle2 className="size-3.5" />
                            <span>
                                Simpan BAST &amp; Selesaikan Pengembalian
                            </span>
                        </Button>
                    )}
                </div>
            )}
        </div>
    );
}
