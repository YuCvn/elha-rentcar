import { useForm } from '@inertiajs/react';
import { ImageUp, RotateCcw, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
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
import {
    applyCarImageFallback,
    DEFAULT_CAR_IMAGE,
    getCarImageSrc,
} from '@/lib/rental-utils';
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
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        return () => {
            if (previewUrl) {
                URL.revokeObjectURL(previewUrl);
            }
        };
    }, [previewUrl]);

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
        image_file: null as File | null,
        remove_image: false,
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

    const clearLocalFileSelection = () => {
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
        }
        setPreviewUrl(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
        form.setData('image_file', null);
    };

    const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] ?? null;
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
        }
        if (file) {
            setPreviewUrl(URL.createObjectURL(file));
            form.setData((prev) => ({
                ...prev,
                image_file: file,
                remove_image: false,
            }));
        } else {
            setPreviewUrl(null);
            form.setData('image_file', null);
        }
    };

    const handleResetToDefaultImage = () => {
        clearLocalFileSelection();
        form.setData((prev) => ({
            ...prev,
            image_url: DEFAULT_CAR_IMAGE,
            image_file: null,
            remove_image: true,
        }));
    };

    const applyExistingModel = (target: Car) => {
        clearLocalFileSelection();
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
            image_file: null,
            remove_image: false,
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
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
        }
        setPreviewUrl(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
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
            image_file: null,
            remove_image: false,
            description: targetCar.description ?? '',
            features_text: (targetCar.features ?? []).join(', '),
        });
        form.clearErrors();
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingCar) {
            form.transform((data) => ({
                ...data,
                _method: 'put',
            }));
            form.post(`/fleet/${editingCar.id}`, {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: onClose,
            });
        } else {
            form.transform((data) => data);
            form.post('/fleet', {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: onClose,
            });
        }
    };

    const currentPreviewSrc =
        previewUrl ||
        (form.data.remove_image
            ? DEFAULT_CAR_IMAGE
            : getCarImageSrc(form.data.image_url));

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

                        <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4 sm:col-span-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <Label htmlFor="image_file">
                                    Foto Armada (Upload Langsung)
                                </Label>
                                {editingCar &&
                                    form.data.image_url !==
                                        DEFAULT_CAR_IMAGE && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={handleResetToDefaultImage}
                                            className="h-7 gap-1 text-xs"
                                        >
                                            <RotateCcw className="size-3" />
                                            <span>Reset ke Default Lokal</span>
                                        </Button>
                                    )}
                            </div>

                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                                <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl border border-border bg-slate-900 sm:w-44">
                                    <img
                                        src={currentPreviewSrc}
                                        alt={
                                            form.data.name ||
                                            'Pratinjau foto armada'
                                        }
                                        onError={applyCarImageFallback}
                                        className="size-full object-cover"
                                    />
                                </div>

                                <div className="flex-1 space-y-2.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <label
                                            htmlFor="image_file"
                                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-500/10 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-500/20 dark:text-blue-300"
                                        >
                                            <ImageUp className="size-4" />
                                            <span>
                                                {form.data.image_file
                                                    ? 'Ganti File Foto'
                                                    : 'Pilih Foto dari Perangkat'}
                                            </span>
                                            <input
                                                ref={fileInputRef}
                                                id="image_file"
                                                type="file"
                                                accept="image/jpeg,image/png,image/webp"
                                                onChange={handleImageFileChange}
                                                className="hidden"
                                            />
                                        </label>

                                        {form.data.image_file && (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={
                                                    clearLocalFileSelection
                                                }
                                                className="h-8 gap-1 text-xs"
                                            >
                                                <X className="size-3.5" />
                                                <span>
                                                    Batal (
                                                    {form.data.image_file.name})
                                                </span>
                                            </Button>
                                        )}
                                    </div>
                                    <p className="text-[11px] text-muted-foreground">
                                        Format JPG, PNG, atau WEBP maksimal 4
                                        MB. Disimpan di penyimpanan lokal server
                                        sehingga bebas risiko hotlink mati.
                                    </p>
                                    <InputError
                                        message={form.errors.image_file}
                                    />

                                    <div className="space-y-1 pt-1">
                                        <Label
                                            htmlFor="image_url"
                                            className="text-[11px] text-muted-foreground"
                                        >
                                            Atau Path / URL Foto Alternatif
                                            (Opsional)
                                        </Label>
                                        <Input
                                            id="image_url"
                                            value={form.data.image_url}
                                            onChange={(e) =>
                                                form.setData((prev) => ({
                                                    ...prev,
                                                    image_url: e.target.value,
                                                    remove_image: false,
                                                }))
                                            }
                                            placeholder="/images/cars/default-car.svg"
                                            className="h-8 text-xs"
                                        />
                                        <InputError
                                            message={form.errors.image_url}
                                        />
                                    </div>
                                </div>
                            </div>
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
