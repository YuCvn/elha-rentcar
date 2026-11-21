import { FileText, Upload } from 'lucide-react';
import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getRoleTheme } from '@/lib/role-theme';

interface WorkflowIdentitySectionProps {
    userRole?: string;
    canEdit?: boolean;
    ktpNumber: string;
    simNumber: string;
    kkNumber: string;
    address: string;
    ktpPhoto: File | null;
    simPhoto: File | null;
    kkPhoto: File | null;
    errors?: Record<string, string>;
    onChangeKtpNumber: (value: string) => void;
    onChangeSimNumber: (value: string) => void;
    onChangeKkNumber: (value: string) => void;
    onChangeAddress: (value: string) => void;
    onChangeKtpPhoto: (file: File | null) => void;
    onChangeSimPhoto: (file: File | null) => void;
    onChangeKkPhoto: (file: File | null) => void;
}

export function WorkflowIdentitySection({
    userRole = 'admin',
    canEdit = true,
    ktpNumber,
    simNumber,
    kkNumber,
    address,
    ktpPhoto,
    simPhoto,
    kkPhoto,
    errors,
    onChangeKtpNumber,
    onChangeSimNumber,
    onChangeKkNumber,
    onChangeAddress,
    onChangeKtpPhoto,
    onChangeSimPhoto,
    onChangeKkPhoto,
}: WorkflowIdentitySectionProps) {
    const theme = getRoleTheme(userRole);

    return (
        <div className="rounded-xl border border-border p-4">
            <h4 className="mb-3 flex items-center gap-2 text-sm font-bold">
                <FileText className={`size-4 ${theme.iconText}`} />
                <span>Data Identitas (KTP, SIM A, KK)</span>
            </h4>
            <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                    <Label htmlFor="wf_ktp">Nomor NIK KTP *</Label>
                    <Input
                        id="wf_ktp"
                        required
                        disabled={!canEdit}
                        maxLength={16}
                        minLength={16}
                        pattern="\d{16}"
                        inputMode="numeric"
                        value={ktpNumber}
                        onChange={(e) =>
                            onChangeKtpNumber(
                                e.target.value.replace(/\D/g, '').slice(0, 16),
                            )
                        }
                        placeholder="16 digit NIK KTP"
                    />
                    <span className="text-[10px] text-muted-foreground">
                        {ktpNumber.replace(/\D/g, '').length}/16 digit angka
                    </span>
                    <InputError message={errors?.customer_ktp_number} />
                    <InputError message={errors?.ktp_photo} />
                    {canEdit && (
                        <label
                            className={`mt-1 flex cursor-pointer items-center gap-1.5 text-[11px] hover:underline ${theme.accentText}`}
                        >
                            <Upload className="size-3" />
                            <span>
                                {ktpPhoto
                                    ? ktpPhoto.name
                                    : 'Upload Foto KTP (Opsional)'}
                            </span>
                            <input
                                type="file"
                                disabled={!canEdit}
                                accept="image/*,.pdf"
                                className="hidden"
                                onChange={(e) =>
                                    onChangeKtpPhoto(
                                        e.target.files?.[0] ?? null,
                                    )
                                }
                            />
                        </label>
                    )}
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="wf_sim">Nomor SIM A *</Label>
                    <Input
                        id="wf_sim"
                        required
                        disabled={!canEdit}
                        maxLength={16}
                        minLength={12}
                        pattern="\d{12,16}"
                        inputMode="numeric"
                        value={simNumber}
                        onChange={(e) =>
                            onChangeSimNumber(
                                e.target.value.replace(/\D/g, '').slice(0, 16),
                            )
                        }
                        placeholder="Nomor SIM A aktif"
                    />
                    <span className="text-[10px] text-muted-foreground">
                        {simNumber.replace(/\D/g, '').length} digit (min 12, max
                        16)
                    </span>
                    <InputError message={errors?.customer_sim_number} />
                    <InputError message={errors?.sim_photo} />
                    {canEdit && (
                        <label
                            className={`mt-1 flex cursor-pointer items-center gap-1.5 text-[11px] hover:underline ${theme.accentText}`}
                        >
                            <Upload className="size-3" />
                            <span>
                                {simPhoto
                                    ? simPhoto.name
                                    : 'Upload Foto SIM (Opsional)'}
                            </span>
                            <input
                                type="file"
                                disabled={!canEdit}
                                accept="image/*,.pdf"
                                className="hidden"
                                onChange={(e) =>
                                    onChangeSimPhoto(
                                        e.target.files?.[0] ?? null,
                                    )
                                }
                            />
                        </label>
                    )}
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="wf_kk">Nomor Kartu Keluarga (KK) *</Label>
                    <Input
                        id="wf_kk"
                        required
                        disabled={!canEdit}
                        maxLength={16}
                        minLength={16}
                        pattern="\d{16}"
                        inputMode="numeric"
                        value={kkNumber}
                        onChange={(e) =>
                            onChangeKkNumber(
                                e.target.value.replace(/\D/g, '').slice(0, 16),
                            )
                        }
                        placeholder="16 digit Nomor KK"
                    />
                    <span className="text-[10px] text-muted-foreground">
                        {kkNumber.replace(/\D/g, '').length}/16 digit angka
                    </span>
                    <InputError message={errors?.customer_kk_number} />
                    <InputError message={errors?.kk_photo} />
                    {canEdit && (
                        <label
                            className={`mt-1 flex cursor-pointer items-center gap-1.5 text-[11px] hover:underline ${theme.accentText}`}
                        >
                            <Upload className="size-3" />
                            <span>
                                {kkPhoto
                                    ? kkPhoto.name
                                    : 'Upload Foto KK (Opsional)'}
                            </span>
                            <input
                                type="file"
                                disabled={!canEdit}
                                accept="image/*,.pdf"
                                className="hidden"
                                onChange={(e) =>
                                    onChangeKkPhoto(e.target.files?.[0] ?? null)
                                }
                            />
                        </label>
                    )}
                </div>

                <div className="space-y-1.5 sm:col-span-3">
                    <Label htmlFor="wf_address">
                        Alamat Lengkap Sesuai KTP/Domisili *
                    </Label>
                    <Input
                        id="wf_address"
                        required
                        disabled={!canEdit}
                        minLength={5}
                        value={address}
                        onChange={(e) => onChangeAddress(e.target.value)}
                        placeholder="Alamat lengkap penyewa (minimal 5 karakter)"
                    />
                    <InputError message={errors?.customer_address} />
                </div>
            </div>
        </div>
    );
}
