import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Driver, DriverStatus } from '@/types/rental';

interface DriverFormModalProps {
    initialDriver: Driver | null;
    onClose: () => void;
}

export function DriverFormModal({
    initialDriver,
    onClose,
}: DriverFormModalProps) {
    const isEditing = initialDriver !== null;

    const form = useForm({
        name: initialDriver?.name ?? '',
        phone: initialDriver?.phone ?? '',
        license_number: initialDriver?.license_number ?? '',
        license_type: initialDriver?.license_type ?? 'SIM A Umum',
        status: (initialDriver?.status ?? 'available') as DriverStatus,
        daily_commission_rate: String(
            initialDriver?.daily_commission_rate ?? 150000,
        ),
        address: initialDriver?.address ?? '',
        notes: initialDriver?.notes ?? '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (isEditing && initialDriver) {
            form.put(`/drivers/${initialDriver.id}`, {
                preserveScroll: true,
                onSuccess: () => onClose(),
            });
            return;
        }

        form.post('/drivers', {
            preserveScroll: true,
            onSuccess: () => onClose(),
        });
    };

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>
                        {isEditing
                            ? `Edit Profil Sopir (${initialDriver?.name})`
                            : 'Tambah Sopir Baru'}
                    </DialogTitle>
                    <DialogDescription>
                        Lengkapi identitas SIM dan tarif komisi harian sopir
                        resmi Elha Rent Car.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4 pt-2">
                    <div className="space-y-1.5">
                        <Label htmlFor="driver_name">Nama Lengkap *</Label>
                        <Input
                            id="driver_name"
                            required
                            value={form.data.name}
                            onChange={(e) =>
                                form.setData('name', e.target.value)
                            }
                            placeholder="Contoh: Kang Asep Suryana"
                        />
                        <InputError message={form.errors.name} />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="driver_phone">No. WhatsApp *</Label>
                            <Input
                                id="driver_phone"
                                required
                                value={form.data.phone}
                                onChange={(e) =>
                                    form.setData('phone', e.target.value)
                                }
                                placeholder="0812xxxxxxxx"
                            />
                            <InputError message={form.errors.phone} />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="driver_rate">
                                Komisi Harian (Rp) *
                            </Label>
                            <Input
                                id="driver_rate"
                                type="text"
                                inputMode="numeric"
                                required
                                value={form.data.daily_commission_rate}
                                onChange={(e) =>
                                    form.setData(
                                        'daily_commission_rate',
                                        e.target.value.replace(/\D/g, ''),
                                    )
                                }
                                placeholder="150000"
                            />
                            <InputError
                                message={form.errors.daily_commission_rate}
                            />
                        </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="driver_license_type">
                                Jenis SIM *
                            </Label>
                            <select
                                id="driver_license_type"
                                value={form.data.license_type}
                                onChange={(e) =>
                                    form.setData('license_type', e.target.value)
                                }
                                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                            >
                                <option value="SIM A">SIM A</option>
                                <option value="SIM A Umum">SIM A Umum</option>
                                <option value="SIM B1">SIM B1</option>
                                <option value="SIM B1 Umum">SIM B1 Umum</option>
                            </select>
                            <InputError message={form.errors.license_type} />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="driver_license_number">
                                Nomor SIM *
                            </Label>
                            <Input
                                id="driver_license_number"
                                required
                                value={form.data.license_number}
                                onChange={(e) =>
                                    form.setData(
                                        'license_number',
                                        e.target.value.toUpperCase(),
                                    )
                                }
                                placeholder="Contoh: 880413210011"
                            />
                            <InputError message={form.errors.license_number} />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="driver_status">Status Kesiapan</Label>
                        <select
                            id="driver_status"
                            value={form.data.status}
                            onChange={(e) =>
                                form.setData(
                                    'status',
                                    e.target.value as DriverStatus,
                                )
                            }
                            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                        >
                            <option value="available">Tersedia (Siap)</option>
                            <option value="on_duty">Sedang Bertugas</option>
                            <option value="off_duty">Off / Cuti</option>
                        </select>
                        <InputError message={form.errors.status} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="driver_address">Alamat Domisili</Label>
                        <Input
                            id="driver_address"
                            value={form.data.address}
                            onChange={(e) =>
                                form.setData('address', e.target.value)
                            }
                            placeholder="Contoh: Karanganyar, Subang Kota"
                        />
                        <InputError message={form.errors.address} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="driver_notes">Catatan Keahlian</Label>
                        <Input
                            id="driver_notes"
                            value={form.data.notes}
                            onChange={(e) =>
                                form.setData('notes', e.target.value)
                            }
                            placeholder="Contoh: Hafal rute Bandara Soetta, Kertajati, & wisata Subang"
                        />
                        <InputError message={form.errors.notes} />
                    </div>

                    <div className="flex justify-end gap-2 border-t border-border pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                        >
                            Batal
                        </Button>
                        <Button
                            type="submit"
                            disabled={form.processing}
                            className="gap-1.5 bg-blue-600 text-white hover:bg-blue-500"
                        >
                            <Save className="size-4" />
                            <span>
                                {form.processing
                                    ? 'Menyimpan...'
                                    : isEditing
                                      ? 'Simpan Perubahan'
                                      : 'Tambah Sopir'}
                            </span>
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
