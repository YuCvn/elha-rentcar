import { useForm } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import { FleetPlateField } from '@/components/fleet/fleet-plate-field';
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
import { getRoleTheme } from '@/lib/role-theme';
import type { Car, CarStatus } from '@/types/rental';

interface FleetFormModalProps {
    initialCar: Car | null;
    cars: Car[];
    userRole?: string;
    onClose: () => void;
}

export function FleetFormModal({
    initialCar,
    cars,
    userRole = 'admin',
    onClose,
}: FleetFormModalProps) {
    const theme = getRoleTheme(userRole);
    const [editingCar, setEditingCar] = useState<Car | null>(initialCar);
    const [isEditingPlateText, setIsEditingPlateText] = useState(false);
    const [isSameModelUnit, setIsSameModelUnit] = useState(false);
    const [selectedModelName, setSelectedModelName] = useState('');

    const form = useForm({
        name: initialCar?.name ?? '',
        brand: initialCar?.brand ?? 'Toyota',
        category: initialCar?.category ?? 'MPV',
        license_plate: initialCar?.license_plate ?? '',
        year: initialCar?.year ?? 2025,
        transmission: initialCar?.transmission ?? 'Automatic',
        fuel_type: initialCar?.fuel_type ?? 'Bensin',
        seats: initialCar?.seats ?? 7,
        price_per_day: initialCar?.price_per_day ?? 450000,
        with_driver_price: initialCar?.with_driver_price ?? 150000,
        status: (initialCar?.status ?? 'available') as CarStatus,
        image_url: initialCar?.image_url ?? '',
        description:
            initialCar !== null
                ? (initialCar.description ?? '')
                : 'Unit terawat dan siap digunakan.',
        features_text:
            initialCar !== null
                ? (initialCar.features ?? []).join(', ')
                : 'AC Double Blower, Bluetooth Audio, Kamera Parkir, Keyless',
    });

    const existingModels = useMemo(() => {
        const map = new Map<string, Car>();
        cars.forEach((car) => {
            if (!map.has(car.name)) {
                map.set(car.name, car);
            }
        });
        return Array.from(map.values()).sort((a, b) =>
            a.name.localeCompare(b.name),
        );
    }, [cars]);

    const editingModelUnits = useMemo(() => {
        if (!editingCar || !editingCar.name) return [];
        const carList = Array.isArray(cars) ? cars : [];
        return carList.filter(
            (c) =>
                c &&
                c.name &&
                c.name.trim().toLowerCase() ===
                    editingCar.name.trim().toLowerCase(),
        );
    }, [cars, editingCar]);

    const applyExistingModel = (target: Car) => {
        form.setData((prev) => ({
            ...prev,
            name: target.name,
            brand: target.brand,
            category: target.category,
            year: target.year,
            transmission: target.transmission,
            fuel_type: target.fuel_type,
            seats: target.seats,
            price_per_day: target.price_per_day,
            with_driver_price: target.with_driver_price,
            image_url: target.image_url ?? '',
            description: target.description ?? '',
            features_text: (target.features ?? []).join(', '),
        }));
    };

    const handleToggleSameModel = (checked: boolean) => {
        setIsSameModelUnit(checked);
        if (checked && existingModels.length > 0) {
            const first = existingModels[0];
            setSelectedModelName(first.name);
            applyExistingModel(first);
        } else {
            setSelectedModelName('');
        }
    };

    const handleSelectModel = (modelName: string) => {
        setSelectedModelName(modelName);
        const target = existingModels.find((m) => m.name === modelName);
        if (target) {
            applyExistingModel(target);
        }
    };

    const handleSwitchEditingUnit = (targetCar: Car) => {
        setEditingCar(targetCar);
        setIsEditingPlateText(false);
        form.setData({
            name: targetCar.name,
            brand: targetCar.brand,
            category: targetCar.category,
            license_plate: targetCar.license_plate,
            year: targetCar.year,
            transmission: targetCar.transmission,
            fuel_type: targetCar.fuel_type,
            seats: targetCar.seats,
            price_per_day: targetCar.price_per_day,
            with_driver_price: targetCar.with_driver_price,
            status: targetCar.status,
            image_url: targetCar.image_url ?? '',
            description: targetCar.description ?? '',
            features_text: (targetCar.features ?? []).join(', '),
        });
        form.clearErrors();
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingCar) {
            form.put(`/fleet/${editingCar.id}`, {
                preserveScroll: true,
                onSuccess: onClose,
            });
        } else {
            form.post('/fleet', {
                preserveScroll: true,
                onSuccess: onClose,
            });
        }
    };

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader className="border-b border-border pb-3">
                    <DialogTitle>
                        {editingCar
                            ? `Edit Armada: ${editingCar.name} (${editingCar.license_plate})`
                            : 'Tambah Armada Mobil Baru'}
                    </DialogTitle>
                    <DialogDescription>
                        Lengkapi spesifikasi, nomor plat, dan tarif sewa harian
                        kendaraan.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="mt-2 space-y-4">
                    {/* Checkbox Tambah Unit Satu Merk Mobil */}
                    {!editingCar && (
                        <div
                            className={`flex items-center gap-2.5 rounded-xl border p-3.5 ${theme.softBox}`}
                        >
                            <input
                                type="checkbox"
                                id="isSameModelUnit"
                                checked={isSameModelUnit}
                                onChange={(e) =>
                                    handleToggleSameModel(e.target.checked)
                                }
                                className={`size-4 rounded border-border ${theme.checkboxAccent}`}
                            />
                            <label
                                htmlFor="isSameModelUnit"
                                className="cursor-pointer text-xs font-semibold text-foreground select-none"
                            >
                                Salin spesifikasi dari model yang sudah ada
                            </label>
                        </div>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5 sm:col-span-2">
                            <Label
                                htmlFor={
                                    isSameModelUnit && !editingCar
                                        ? 'model_dropdown'
                                        : 'name'
                                }
                            >
                                Nama Lengkap Mobil *
                            </Label>
                            {isSameModelUnit && !editingCar ? (
                                <div className="space-y-1.5">
                                    <select
                                        id="model_dropdown"
                                        required
                                        value={selectedModelName}
                                        onChange={(e) =>
                                            handleSelectModel(e.target.value)
                                        }
                                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-1 text-sm font-semibold shadow-xs focus-visible:ring-1 focus-visible:ring-ring"
                                    >
                                        <option value="" disabled>
                                            -- Pilih Model Armada yang Sudah Ada
                                            --
                                        </option>
                                        {existingModels.map((m) => (
                                            <option key={m.id} value={m.name}>
                                                {m.name}
                                            </option>
                                        ))}
                                    </select>
                                    <p className="text-[11px] text-muted-foreground">
                                        Spesifikasi otomatis terisi. Masukkan
                                        plat nomor baru.
                                    </p>
                                </div>
                            ) : (
                                <Input
                                    id="name"
                                    required
                                    value={form.data.name}
                                    onChange={(e) =>
                                        form.setData('name', e.target.value)
                                    }
                                    placeholder="Contoh: Toyota Innova Zenix Hybrid"
                                />
                            )}
                            <InputError message={form.errors.name} />
                        </div>

                        <FleetPlateField
                            editingCar={editingCar}
                            editingModelUnits={editingModelUnits}
                            isEditingPlateText={isEditingPlateText}
                            licensePlate={form.data.license_plate}
                            userRole={userRole}
                            error={form.errors.license_plate}
                            onToggleEditPlateText={() =>
                                setIsEditingPlateText((prev) => !prev)
                            }
                            onSwitchEditingUnit={handleSwitchEditingUnit}
                            onChangeLicensePlate={(value) =>
                                form.setData('license_plate', value)
                            }
                        />

                        <div className="space-y-1.5">
                            <Label htmlFor="brand">Merk Pabrikan</Label>
                            <Input
                                id="brand"
                                required
                                value={form.data.brand}
                                onChange={(e) =>
                                    form.setData('brand', e.target.value)
                                }
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="category">Kategori</Label>
                            <select
                                id="category"
                                value={form.data.category}
                                onChange={(e) =>
                                    form.setData('category', e.target.value)
                                }
                                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs dark:bg-slate-900"
                            >
                                <option value="MPV">MPV</option>
                                <option value="SUV">SUV</option>
                                <option value="City Car">City Car</option>
                                <option value="Sedan">Sedan</option>
                                <option value="EV">EV (Mobil Listrik)</option>
                                <option value="Luxury">Luxury / Minibus</option>
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="transmission">Transmisi</Label>
                            <select
                                id="transmission"
                                value={form.data.transmission}
                                onChange={(e) =>
                                    form.setData('transmission', e.target.value)
                                }
                                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs dark:bg-slate-900"
                            >
                                <option value="Automatic">Automatic</option>
                                <option value="Manual">Manual</option>
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="fuel_type">
                                Jenis BBM / Energi
                            </Label>
                            <select
                                id="fuel_type"
                                value={form.data.fuel_type}
                                onChange={(e) =>
                                    form.setData('fuel_type', e.target.value)
                                }
                                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs dark:bg-slate-900"
                            >
                                <option value="Bensin">Bensin</option>
                                <option value="Diesel">Diesel</option>
                                <option value="Hybrid">Hybrid</option>
                                <option value="Listrik">Listrik</option>
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="year">Tahun Rakitan</Label>
                            <Input
                                id="year"
                                type="number"
                                value={form.data.year}
                                onChange={(e) =>
                                    form.setData('year', Number(e.target.value))
                                }
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="seats">Jumlah Kursi</Label>
                            <Input
                                id="seats"
                                type="number"
                                value={form.data.seats}
                                onChange={(e) =>
                                    form.setData(
                                        'seats',
                                        Number(e.target.value),
                                    )
                                }
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="price_per_day">
                                Harga Sewa / Hari (Rp) *
                            </Label>
                            <Input
                                id="price_per_day"
                                type="number"
                                required
                                value={form.data.price_per_day}
                                onChange={(e) =>
                                    form.setData(
                                        'price_per_day',
                                        Number(e.target.value),
                                    )
                                }
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="with_driver_price">
                                Biaya Tambahan Sopir / Hari (Rp)
                            </Label>
                            <Input
                                id="with_driver_price"
                                type="number"
                                required
                                value={form.data.with_driver_price}
                                onChange={(e) =>
                                    form.setData(
                                        'with_driver_price',
                                        Number(e.target.value),
                                    )
                                }
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="status">Status Unit</Label>
                            <select
                                id="status"
                                value={form.data.status}
                                onChange={(e) =>
                                    form.setData(
                                        'status',
                                        e.target.value as CarStatus,
                                    )
                                }
                                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs dark:bg-slate-900"
                            >
                                <option value="available">Tersedia</option>
                                <option value="rented">Sedang Disewa</option>
                                <option value="maintenance">
                                    Servis / Perawatan
                                </option>
                            </select>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="image_url">
                                URL Foto Mobil (Opsional)
                            </Label>
                            <Input
                                id="image_url"
                                value={form.data.image_url}
                                onChange={(e) =>
                                    form.setData('image_url', e.target.value)
                                }
                                placeholder="https://images.unsplash.com/..."
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="features_text">
                            Fitur Unggulan (Pisahkan dengan koma)
                        </Label>
                        <Input
                            id="features_text"
                            value={form.data.features_text}
                            onChange={(e) =>
                                form.setData('features_text', e.target.value)
                            }
                            placeholder="AC Double Blower, Apple CarPlay, Kamera 360"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="description">Deskripsi Singkat</Label>
                        <Input
                            id="description"
                            value={form.data.description}
                            onChange={(e) =>
                                form.setData('description', e.target.value)
                            }
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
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
                            className={theme.primaryButton}
                        >
                            {form.processing ? 'Menyimpan...' : 'Simpan Armada'}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
