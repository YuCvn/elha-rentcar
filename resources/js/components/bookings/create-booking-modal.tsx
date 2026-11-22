import { useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Calendar,
    CheckCircle2,
    MapPin,
    Phone,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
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
import { BookingModalCarSummary } from '@/components/welcome/booking-modal-car-summary';
import { CarImageLightbox } from '@/components/welcome/car-image-lightbox';
import { PlatePreferenceSelector } from '@/components/welcome/plate-preference-selector';
import {
    calculateDays,
    calculateOvertimeFee,
    formatRupiah,
    getLocalDateString,
    groupCarsByModel,
} from '@/lib/rental-utils';
import { getRoleTheme } from '@/lib/role-theme';
import type { Car } from '@/types/rental';

interface CreateBookingModalProps {
    cars: Car[];
    initialCarId?: number | null;
    initialStartDate?: string | null;
    userRole?: string;
    onClose: () => void;
}

export function CreateBookingModal({
    cars,
    initialCarId = null,
    initialStartDate = null,
    userRole = 'admin',
    onClose,
}: CreateBookingModalProps) {
    const theme = getRoleTheme(userRole);
    const today = getLocalDateString(0);
    const resolvedStartDate =
        initialStartDate && initialStartDate >= today
            ? initialStartDate
            : today;
    const resolvedEndDate = (() => {
        const [yr, mo, dy] = resolvedStartDate.split('-').map(Number);
        const dt = new Date(yr, (mo || 1) - 1, dy || 1);
        dt.setDate(dt.getDate() + 1);
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const d = String(dt.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    })();

    const carGroups = useMemo(() => groupCarsByModel(cars), [cars]);

    const defaultCar = useMemo(() => {
        if (initialCarId) {
            const matched = cars.find((c) => c.id === initialCarId);
            if (matched) {
                return matched;
            }
        }
        return cars.find((c) => c.status === 'available') ?? cars[0] ?? null;
    }, [cars, initialCarId]);

    const [selectedCar, setSelectedCar] = useState<Car | null>(defaultCar);
    const [plateOption, setPlateOption] = useState<'free' | 'specific'>('free');
    const [isZoomOpen, setIsZoomOpen] = useState(false);

    const form = useForm({
        car_id: defaultCar?.id ?? 0,
        customer_name: '',
        customer_phone: '',
        customer_address: '',
        start_date: resolvedStartDate,
        end_date: resolvedEndDate,
        pickup_time: '08:00',
        return_time: '08:00',
        with_driver: false,
        pickup_location: 'Kantor Elha Rent Car Subang',
        return_location: 'Kantor Elha Rent Car Subang',
        notes: '',
    });

    const currentModelUnits = useMemo(() => {
        if (!selectedCar || !selectedCar.name) return [];
        const carList = Array.isArray(cars) ? cars : [];
        return carList.filter(
            (c) =>
                c &&
                c.name &&
                c.name.trim().toLowerCase() ===
                    selectedCar.name.trim().toLowerCase(),
        );
    }, [cars, selectedCar]);

    const selectedGroupKey = selectedCar
        ? selectedCar.name.trim().toLowerCase()
        : '';

    const totalDays = calculateDays(
        form.data.start_date,
        form.data.end_date,
        form.data.pickup_time,
        form.data.return_time,
    );
    const overtimeFee = calculateOvertimeFee(
        form.data.start_date,
        form.data.end_date,
        form.data.pickup_time,
        form.data.return_time,
        selectedCar?.price_per_day ?? 0,
    );
    const baseCarTotal = selectedCar
        ? selectedCar.price_per_day * totalDays
        : 0;
    const driverTotal =
        selectedCar && form.data.with_driver
            ? selectedCar.with_driver_price * totalDays
            : 0;
    const grandTotal = baseCarTotal + driverTotal + overtimeFee;

    const handleModelChange = (groupKey: string) => {
        const group = carGroups.find((g) => g.key === groupKey);
        if (!group) return;
        const target = group.availableUnits[0] ?? group.units[0];
        if (!target) return;

        setSelectedCar(target);
        setPlateOption('free');
        setIsZoomOpen(false);
        form.setData('car_id', target.id);
    };

    const handleSelectFreePlate = () => {
        setPlateOption('free');
        const avail = currentModelUnits.find((u) => u.status === 'available');
        if (avail) {
            setSelectedCar(avail);
            form.setData('car_id', avail.id);
        }
    };

    const handleSelectSpecificMode = () => {
        setPlateOption('specific');
    };

    const handleSelectSpecificCar = (found: Car) => {
        setSelectedCar(found);
        form.setData('car_id', found.id);
    };

    const handleCreateBooking = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/bookings', {
            preserveScroll: true,
            onSuccess: () => {
                form.reset(
                    'customer_name',
                    'customer_phone',
                    'customer_address',
                    'notes',
                );
                onClose();
            },
        });
    };

    return (
        <>
            <Dialog open onOpenChange={(open) => !open && onClose()}>
                <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader className="border-b border-slate-100 pb-3 dark:border-slate-800">
                        <DialogTitle className="text-xl font-bold">
                            {selectedCar
                                ? selectedCar.name
                                : 'Input Transaksi Baru'}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
                            {selectedCar
                                ? `${selectedCar.brand} • ${selectedCar.category} • ${selectedCar.year}`
                                : 'Pilih unit kendaraan untuk transaksi baru'}
                        </DialogDescription>
                    </DialogHeader>

                    {!selectedCar ? (
                        <div className="mt-4 space-y-4">
                            <p className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                                Belum ada unit kendaraan yang tersedia untuk
                                dibuatkan transaksi.
                            </p>
                            <div className="flex justify-end">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={onClose}
                                >
                                    Tutup
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* Selector Model Mobil */}
                            <div className="mt-4 space-y-1.5">
                                <Label htmlFor="model_select">
                                    Pilih Model Kendaraan *
                                </Label>
                                <select
                                    id="model_select"
                                    value={selectedGroupKey}
                                    onChange={(e) =>
                                        handleModelChange(e.target.value)
                                    }
                                    className="flex h-10 w-full rounded-md border border-input bg-white px-3 py-1 text-sm font-medium shadow-xs focus-visible:ring-1 focus-visible:ring-ring dark:bg-slate-900"
                                >
                                    {carGroups.map((group) => (
                                        <option
                                            key={group.key}
                                            value={group.key}
                                        >
                                            {group.name} —{' '}
                                            {formatRupiah(group.price_per_day)}
                                            /hari ({
                                                group.availableUnits.length
                                            }{' '}
                                            siap)
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <BookingModalCarSummary
                                car={selectedCar}
                                userRole={userRole}
                                onOpenZoom={() => setIsZoomOpen(true)}
                            />

                            <form
                                onSubmit={handleCreateBooking}
                                className="mt-4 space-y-4"
                            >
                                <InputError message={form.errors.car_id} />

                                <PlatePreferenceSelector
                                    selectedCar={selectedCar}
                                    currentModelUnits={currentModelUnits}
                                    plateOption={plateOption}
                                    cars={cars}
                                    userRole={userRole}
                                    onSelectFree={handleSelectFreePlate}
                                    onSelectSpecificMode={
                                        handleSelectSpecificMode
                                    }
                                    onSelectSpecificCar={
                                        handleSelectSpecificCar
                                    }
                                />

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="customer_name">
                                            Nama Lengkap *
                                        </Label>
                                        <Input
                                            id="customer_name"
                                            required
                                            minLength={3}
                                            maxLength={100}
                                            value={form.data.customer_name}
                                            onChange={(e) =>
                                                form.setData(
                                                    'customer_name',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Masukkan nama lengkap penyewa"
                                        />
                                        <InputError
                                            message={form.errors.customer_name}
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="customer_phone">
                                            Nomor WhatsApp *
                                        </Label>
                                        <div className="relative">
                                            <Phone className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                                            <Input
                                                id="customer_phone"
                                                required
                                                type="tel"
                                                inputMode="tel"
                                                minLength={10}
                                                maxLength={15}
                                                pattern="^(08|\+628|628)[0-9]{8,12}$"
                                                title="Nomor WhatsApp harus valid diawali 08 atau +628 dengan 10-14 digit angka"
                                                value={form.data.customer_phone}
                                                onChange={(e) =>
                                                    form.setData(
                                                        'customer_phone',
                                                        e.target.value.replace(
                                                            /[^0-9+]/g,
                                                            '',
                                                        ),
                                                    )
                                                }
                                                placeholder="Contoh: 082115332233"
                                                className="pl-9"
                                            />
                                        </div>
                                        <span className="text-[11px] text-muted-foreground">
                                            Format: 08xx-xxxx-xxxx (10-14 digit)
                                        </span>
                                        <InputError
                                            message={form.errors.customer_phone}
                                        />
                                    </div>

                                    <div className="space-y-1.5 sm:col-span-2">
                                        <Label htmlFor="customer_address">
                                            Alamat Domisili *
                                        </Label>
                                        <Input
                                            id="customer_address"
                                            required
                                            minLength={5}
                                            maxLength={255}
                                            value={form.data.customer_address}
                                            onChange={(e) =>
                                                form.setData(
                                                    'customer_address',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Contoh: Jl. Otto Iskandardinata No. 12, Subang"
                                        />
                                        <InputError
                                            message={
                                                form.errors.customer_address
                                            }
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="start_date">
                                            Tanggal Mulai *
                                        </Label>
                                        <div className="relative">
                                            <Calendar className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                                            <Input
                                                id="start_date"
                                                type="date"
                                                required
                                                min={today}
                                                value={form.data.start_date}
                                                onChange={(e) => {
                                                    const nextStart =
                                                        e.target.value;
                                                    form.setData((prev) => ({
                                                        ...prev,
                                                        start_date: nextStart,
                                                        end_date:
                                                            nextStart &&
                                                            prev.end_date &&
                                                            nextStart >
                                                                prev.end_date
                                                                ? nextStart
                                                                : prev.end_date,
                                                    }));
                                                }}
                                                className="pl-9"
                                            />
                                        </div>
                                        <InputError
                                            message={form.errors.start_date}
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="end_date">
                                            Tanggal Selesai *
                                        </Label>
                                        <div className="relative">
                                            <Calendar className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                                            <Input
                                                id="end_date"
                                                type="date"
                                                required
                                                min={form.data.start_date}
                                                value={form.data.end_date}
                                                onChange={(e) =>
                                                    form.setData(
                                                        'end_date',
                                                        e.target.value,
                                                    )
                                                }
                                                className="pl-9"
                                            />
                                        </div>
                                        <InputError
                                            message={form.errors.end_date}
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="create_pickup_time">
                                            Jam Ambil *
                                        </Label>
                                        <Input
                                            id="create_pickup_time"
                                            type="time"
                                            required
                                            value={form.data.pickup_time}
                                            onChange={(e) =>
                                                form.setData(
                                                    'pickup_time',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="create_return_time">
                                            Jam Kembali *
                                        </Label>
                                        <Input
                                            id="create_return_time"
                                            type="time"
                                            required
                                            value={form.data.return_time}
                                            onChange={(e) =>
                                                form.setData(
                                                    'return_time',
                                                    e.target.value,
                                                )
                                            }
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="pickup_location">
                                            Lokasi Pengambilan *
                                        </Label>
                                        <div className="relative">
                                            <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                                            <Input
                                                id="pickup_location"
                                                required
                                                value={
                                                    form.data.pickup_location
                                                }
                                                onChange={(e) =>
                                                    form.setData(
                                                        'pickup_location',
                                                        e.target.value,
                                                    )
                                                }
                                                className="pl-9"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="return_location">
                                            Lokasi Pengembalian *
                                        </Label>
                                        <div className="relative">
                                            <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                                            <Input
                                                id="return_location"
                                                required
                                                value={
                                                    form.data.return_location
                                                }
                                                onChange={(e) =>
                                                    form.setData(
                                                        'return_location',
                                                        e.target.value,
                                                    )
                                                }
                                                className="pl-9"
                                            />
                                        </div>
                                    </div>

                                    <div className="space-y-1.5 sm:col-span-2">
                                        <Label htmlFor="notes">
                                            Catatan (Opsional)
                                        </Label>
                                        <Input
                                            id="notes"
                                            value={form.data.notes}
                                            onChange={(e) =>
                                                form.setData(
                                                    'notes',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Contoh: Jemput jam 08.00 pagi di Stasiun Pagadenbaru"
                                        />
                                    </div>
                                </div>

                                {/* Driver Option */}
                                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                                    <div className="flex items-center gap-3">
                                        <input
                                            type="checkbox"
                                            checked={form.data.with_driver}
                                            onChange={(e) =>
                                                form.setData(
                                                    'with_driver',
                                                    e.target.checked,
                                                )
                                            }
                                            className={`size-4 rounded border-slate-300 ${theme.checkboxAccent}`}
                                        />
                                        <div>
                                            <p className="text-sm font-semibold">
                                                Gunakan Jasa Sopir Profesional
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                Tambahan{' '}
                                                {formatRupiah(
                                                    selectedCar.with_driver_price,
                                                )}{' '}
                                                / hari
                                            </p>
                                        </div>
                                    </div>
                                    <Badge variant="outline">
                                        {form.data.with_driver
                                            ? 'Dengan Sopir'
                                            : 'Lepas Kunci'}
                                    </Badge>
                                </label>

                                {/* Price Calculation Box */}
                                <div
                                    className={`rounded-xl border p-4 text-sm ${theme.softBox}`}
                                >
                                    <div className="flex justify-between py-1">
                                        <span className="text-slate-600 dark:text-slate-400">
                                            Sewa Mobil ({totalDays} hari ×{' '}
                                            {formatRupiah(
                                                selectedCar.price_per_day,
                                            )}
                                            )
                                        </span>
                                        <span className="font-semibold">
                                            {formatRupiah(baseCarTotal)}
                                        </span>
                                    </div>
                                    {form.data.with_driver && (
                                        <div className="flex justify-between py-1">
                                            <span className="text-slate-600 dark:text-slate-400">
                                                Biaya Sopir ({totalDays} hari ×{' '}
                                                {formatRupiah(
                                                    selectedCar.with_driver_price,
                                                )}
                                                )
                                            </span>
                                            <span className="font-semibold">
                                                {formatRupiah(driverTotal)}
                                            </span>
                                        </div>
                                    )}
                                    {overtimeFee > 0 && (
                                        <div className="flex justify-between py-1 text-amber-700 dark:text-amber-400">
                                            <span>
                                                Biaya Overtime (10%/jam)
                                            </span>
                                            <span className="font-semibold">
                                                {formatRupiah(overtimeFee)}
                                            </span>
                                        </div>
                                    )}
                                    <div
                                        className={`mt-2 flex items-center justify-between border-t border-current/15 pt-2 text-base font-extrabold ${theme.accentText}`}
                                    >
                                        <span>Estimasi Total Biaya</span>
                                        <span>{formatRupiah(grandTotal)}</span>
                                    </div>
                                </div>

                                <div className="flex justify-end gap-2 pt-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={onClose}
                                    >
                                        Batal
                                    </Button>

                                    {plateOption === 'specific' &&
                                    selectedCar.status === 'maintenance' ? (
                                        <Button
                                            type="button"
                                            disabled
                                            className="cursor-not-allowed gap-1.5 bg-slate-400 text-white opacity-80 dark:bg-slate-700"
                                        >
                                            <AlertTriangle className="size-4" />
                                            <span>Unit Dalam Perawatan</span>
                                        </Button>
                                    ) : plateOption === 'free' &&
                                      !currentModelUnits.some(
                                          (u) => u.status !== 'maintenance',
                                      ) ? (
                                        <Button
                                            type="button"
                                            disabled
                                            className="cursor-not-allowed gap-1.5 bg-slate-400 text-white opacity-80 dark:bg-slate-700"
                                        >
                                            <AlertTriangle className="size-4" />
                                            <span>Unit Dalam Perawatan</span>
                                        </Button>
                                    ) : (
                                        <Button
                                            type="submit"
                                            disabled={form.processing}
                                            className={`gap-1.5 shadow-md ${theme.primaryButton}`}
                                        >
                                            <CheckCircle2 className="size-4" />
                                            <span>
                                                {form.processing
                                                    ? 'Menyimpan...'
                                                    : 'Simpan Transaksi'}
                                            </span>
                                        </Button>
                                    )}
                                </div>
                            </form>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            {isZoomOpen && selectedCar?.image_url && (
                <CarImageLightbox
                    car={selectedCar}
                    onClose={() => setIsZoomOpen(false)}
                />
            )}
        </>
    );
}
