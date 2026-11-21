import { CreditCard } from 'lucide-react';
import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatRupiah } from '@/lib/rental-utils';
import { getRoleTheme } from '@/lib/role-theme';

interface WorkflowPaymentSectionProps {
    userRole?: string;
    canEdit?: boolean;
    paymentMethod: string;
    dpAmount: string;
    marketingNotes: string;
    totalDays: number;
    withDriver: boolean;
    overtimeFee: number;
    finalTotal: number;
    errors?: Record<string, string>;
    onChangePaymentMethod: (value: string) => void;
    onChangeDpAmount: (value: string) => void;
    onChangePaymentProof: (file: File | null) => void;
    onChangeMarketingNotes: (value: string) => void;
}

export function WorkflowPaymentSection({
    userRole = 'admin',
    canEdit = true,
    paymentMethod,
    dpAmount,
    marketingNotes,
    totalDays,
    withDriver,
    overtimeFee,
    finalTotal,
    errors,
    onChangePaymentMethod,
    onChangeDpAmount,
    onChangePaymentProof,
    onChangeMarketingNotes,
}: WorkflowPaymentSectionProps) {
    const theme = getRoleTheme(userRole);
    const parsedDp =
        Number(dpAmount.replace(/\D/g, '')) || Math.round(finalTotal * 0.5);

    return (
        <>
            {/* Bukti Transaksi & Catatan Laporan */}
            <div className="rounded-xl border border-border p-4">
                <h4 className="mb-3 flex items-center gap-2 text-sm font-bold">
                    <CreditCard className="size-4 text-emerald-600" />
                    <span>Pembayaran & Catatan</span>
                </h4>
                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                        <Label htmlFor="wf_method">Metode Pembayaran</Label>
                        <select
                            id="wf_method"
                            disabled={!canEdit}
                            value={paymentMethod}
                            onChange={(e) =>
                                onChangePaymentMethod(e.target.value)
                            }
                            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            <option value="transfer_bank">
                                Transfer Bank (BCA / Mandiri / BRI)
                            </option>
                            <option value="qris">QRIS Resmi Elha</option>
                            <option value="ewallet">
                                E-Wallet (GoPay / OVO / Dana)
                            </option>
                            <option value="cash">Tunai di Kantor Pool</option>
                        </select>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="wf_dp_amount">
                            Nominal Uang Muka / DP Aktual (Rp)
                        </Label>
                        <Input
                            id="wf_dp_amount"
                            type="text"
                            inputMode="numeric"
                            disabled={!canEdit}
                            value={dpAmount}
                            onChange={(e) =>
                                onChangeDpAmount(
                                    e.target.value.replace(/\D/g, ''),
                                )
                            }
                            placeholder={`Default 50%: ${Math.round(finalTotal * 0.5)}`}
                        />
                        <InputError message={errors?.dp_amount} />
                    </div>

                    {canEdit && (
                        <div className="space-y-1.5 sm:col-span-2">
                            <Label htmlFor="wf_proof">
                                Upload Screenshot Bukti Transaksi
                            </Label>
                            <Input
                                id="wf_proof"
                                type="file"
                                disabled={!canEdit}
                                accept="image/*,.pdf"
                                onChange={(e) =>
                                    onChangePaymentProof(
                                        e.target.files?.[0] ?? null,
                                    )
                                }
                                className="text-xs"
                            />
                            <InputError message={errors?.payment_proof} />
                        </div>
                    )}

                    <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="wf_notes">
                            Catatan Laporan Marketing untuk Admin
                        </Label>
                        <Input
                            id="wf_notes"
                            disabled={!canEdit}
                            value={marketingNotes}
                            onChange={(e) =>
                                onChangeMarketingNotes(e.target.value)
                            }
                            placeholder="Contoh: KTP, SIM A, KK asli sudah dicek via WA. Bukti transfer BCA terlampir."
                        />
                    </div>
                </div>
            </div>

            {/* Ringkasan Kalkulasi Final */}
            <div
                className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 ${theme.softBox}`}
            >
                <div>
                    <span className="text-xs text-muted-foreground">
                        Total Tagihan Final ({totalDays} Hari{' '}
                        {withDriver ? '+ Sopir' : 'Lepas Kunci'}
                        {overtimeFee > 0
                            ? ` + Overtime ${formatRupiah(overtimeFee)}`
                            : ''}
                        ):
                    </span>
                    <p className={`text-xl font-extrabold ${theme.accentText}`}>
                        {formatRupiah(finalTotal)}
                    </p>
                </div>
                <div className="text-right text-xs text-muted-foreground">
                    <p>
                        Nominal DP: <strong>{formatRupiah(parsedDp)}</strong>
                    </p>
                    <p>
                        Pelunasan 100%:{' '}
                        <strong>{formatRupiah(finalTotal)}</strong>
                    </p>
                </div>
            </div>
        </>
    );
}
