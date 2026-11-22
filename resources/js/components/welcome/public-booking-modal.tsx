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
} from '@/lib/rental-utils';
import type { Car } from '@/types/rental';

interface PublicBookingModalProps {
    initialCar: Car;
    cars: Car[];
    onClose: () => void;
}

export function PublicBookingModal({
    initialCar,
    cars,
    onClose,
}: PublicBookingModalProps) {
    const today = getLocalDateString(0);
    const tomorrow = getLocalDateString(1);

    const [selectedCar, setSelectedCar] = useState<Car>(initialCar);
    const [plateOption, setPlateOption] = useState<'free' | 'specific'>('free');
    const [isZoomOpen, setIsZoomOpen] = useState(false);

    const bookingForm = useForm({
        car_id: initialCar.id,
        customer_name: '',
        customer_phone: '',
        customer_address: '',
        start_date: today,
        end_date: tomorrow,
        pickup_time: '08:00',
        return_time: '08:00',
        with_driver: false,
        pickup_location: 'Kantor Elha Rent Car Subang',
        return_location: 'Kantor Elha Rent Car Subang',
        payment_method: 'transfer_bank' as
            | 'transfer_bank'
            | 'qris'
            | 'ewallet'
            | 'cash',
        notes: '',
        plate_option: 'free' as 'free' | 'specific',
        website: '',
    });

    // Daftar semua unit plat nomor dari jenis model mobil yang sedang dipilih di modal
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

    const totalDays = calculateDays(
        bookingForm.data.start_date,
        bookingForm.data.end_date,
        bookingForm.data.pickup_time,
        bookingForm.data.return_time,
    );
    const overtimeFee = calculateOvertimeFee(
        bookingForm.data.start_date,
        bookingForm.data.end_date,
        bookingForm.data.pickup_time,
        bookingForm.data.return_time,
        selectedCar.price_per_day,
    );
    const baseCarTotal = selectedCar.price_per_day * totalDays;
    const driverTotal = bookingForm.data.with_driver
        ? selectedCar.with_driver_price * totalDays
        : 0;
    const grandTotal = baseCarTotal + driverTotal + overtimeFee;

    const handleBookingSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        bookingForm.post('/bookings/public', {
            preserveScroll: true,
            onSuccess: () => {
                bookingForm.reset('notes');
                onClose();
            },
        });
    };

    const handleSelectFreePlate = () => {
        setPlateOption('free');
        // Jika unit yang sedang aktif bukan available, alihkan ke unit available pertama
        const avail = currentModelUnits.find((u) => u.status === 'available');
        if (avail) {
            setSelectedCar(avail);
        }
        bookingForm.setData((prev) => ({
            ...prev,
            plate_option: 'free',
            ...(avail ? { car_id: avail.id } : {}),
        }));
    };

    const handleSelectSpecificMode = () => {
        setPlateOption('specific');
        bookingForm.setData('plate_option', 'specific');
    };

    const handleSelectSpecificCar = (found: Car) => {
        setSelectedCar(found);
        bookingForm.setData((prev) => ({
            ...prev,
            car_id: found.id,
            plate_option: 'specific',
        }));
    };

    return (
        <>
            <Dialog open onOpenChange={(open) => !open && onClose()}>
                <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader className="border-b border-slate-100 pb-3 dark:border-slate-800">
                        <DialogTitle className="text-xl font-bold">
                            {selectedCar.name}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
                            {selectedCar.brand} • {selectedCar.category} •{' '}
                            {selectedCar.year}
                        </DialogDescription>
                    </DialogHeader>

                    <BookingModalCarSummary
                        car={selectedCar}
                        onOpenZoom={() => setIsZoomOpen(true)}
                    />

                    <form
                        onSubmit={handleBookingSubmit}
                        className="mt-4 space-y-4"
                    >
                        <input
                            type="text"
                            name="website"
                            value={bookingForm.data.website}
                            onChange={(e) =>
                                bookingForm.setData('website', e.target.value)
                            }
                            tabIndex={-1}
                            autoComplete="off"
                            className="hidden"
                            aria-hidden="true"
                        />
                        <InputError message={bookingForm.errors.car_id} />

                        <PlatePreferenceSelector
                            selectedCar={selectedCar}
                            currentModelUnits={currentModelUnits}
                            plateOption={plateOption}
                            cars={cars}
                            onSelectFree={handleSelectFreePlate}
                            onSelectSpecificMode={handleSelectSpecificMode}
                            onSelectSpecificCar={handleSelectSpecificCar}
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
                                    value={bookingForm.data.customer_name}
                                    onChange={(e) =>
                                        bookingForm.setData(
                                            'customer_name',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Masukkan nama lengkap"
                                />
                                <InputError
                                    message={bookingForm.errors.customer_name}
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
                                        value={bookingForm.data.customer_phone}
                                        onChange={(e) =>
                                            bookingForm.setData(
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
                                    message={bookingForm.errors.customer_phone}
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
                                    value={bookingForm.data.customer_address}
                                    onChange={(e) =>
                                        bookingForm.setData(
                                            'customer_address',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Contoh: Jl. Otto Iskandardinata No. 12, Subang"
                                />
                                <InputError
                                    message={
                                        bookingForm.errors.customer_address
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
                                        value={bookingForm.data.start_date}
                                        onChange={(e) => {
                                            const nextStart = e.target.value;
                                            bookingForm.setData((prev) => ({
                                                ...prev,
                                                start_date: nextStart,
                                                end_date:
                                                    nextStart &&
                                                    prev.end_date &&
                                                    nextStart > prev.end_date
                                                        ? nextStart
                                                        : prev.end_date,
                                            }));
                                        }}
                                        className="pl-9"
                                    />
                                </div>
                                <InputError
                                    message={bookingForm.errors.start_date}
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
                                        min={bookingForm.data.start_date}
                                        value={bookingForm.data.end_date}
                                        onChange={(e) =>
                                            bookingForm.setData(
                                                'end_date',
                                                e.target.value,
                                            )
                                        }
                                        className="pl-9"
                                    />
                                </div>
                                <InputError
                                    message={bookingForm.errors.end_date}
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="pickup_time">Jam Ambil *</Label>
                                <Input
                                    id="pickup_time"
                                    type="time"
                                    required
                                    value={bookingForm.data.pickup_time}
                                    onChange={(e) =>
                                        bookingForm.setData(
                                            'pickup_time',
                                            e.target.value,
                                        )
                                    }
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="return_time">
                                    Jam Kembali *
                                </Label>
                                <Input
                                    id="return_time"
                                    type="time"
                                    required
                                    value={bookingForm.data.return_time}
                                    onChange={(e) =>
                                        bookingForm.setData(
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
                                        value={bookingForm.data.pickup_location}
                                        onChange={(e) =>
                                            bookingForm.setData(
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
                                        value={bookingForm.data.return_location}
                                        onChange={(e) =>
                                            bookingForm.setData(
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
                                    value={bookingForm.data.notes}
                                    onChange={(e) =>
                                        bookingForm.setData(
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
                                    checked={bookingForm.data.with_driver}
                                    onChange={(e) =>
                                        bookingForm.setData(
                                            'with_driver',
                                            e.target.checked,
                                        )
                                    }
                                    className="size-4 rounded border-slate-300 text-blue-600"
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
                                {bookingForm.data.with_driver
                                    ? 'Dengan Sopir'
                                    : 'Lepas Kunci'}
                            </Badge>
                        </label>

                        {/* Preferred Payment Method */}
                        <div className="space-y-1.5">
                            <Label htmlFor="public_payment_method">
                                Metode Pembayaran Pilihan
                            </Label>
                            <select
                                id="public_payment_method"
                                value={bookingForm.data.payment_method}
                                onChange={(e) =>
                                    bookingForm.setData(
                                        'payment_method',
                                        e.target.value as
                                            | 'transfer_bank'
                                            | 'qris'
                                            | 'ewallet'
                                            | 'cash',
                                    )
                                }
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                            >
                                <option value="transfer_bank">
                                    Transfer Bank Resmi (BCA / BRI / Mandiri)
                                </option>
                                <option value="qris">
                                    QRIS (Scan Semua E-Wallet &amp; M-Banking)
                                </option>
                                <option value="ewallet">
                                    E-Wallet / Pembayaran Instan Online
                                </option>
                                <option value="cash">
                                    Bayar Tunai di Pool Subang
                                </option>
                            </select>
                        </div>

                        {/* Price Calculation Box */}
                        <div className="rounded-xl border border-blue-500/25 bg-blue-500/5 p-4 text-sm">
                            <div className="flex justify-between py-1">
                                <span className="text-slate-600 dark:text-slate-400">
                                    Sewa Mobil ({totalDays} hari ×{' '}
                                    {formatRupiah(selectedCar.price_per_day)})
                                </span>
                                <span className="font-semibold">
                                    {formatRupiah(baseCarTotal)}
                                </span>
                            </div>
                            {bookingForm.data.with_driver && (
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
                                    <span>Biaya Overtime (10%/jam)</span>
                                    <span className="font-semibold">
                                        {formatRupiah(overtimeFee)}
                                    </span>
                                </div>
                            )}
                            <div className="mt-2 flex items-center justify-between border-t border-blue-500/20 pt-2 text-base font-extrabold text-blue-600 dark:text-blue-400">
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

                            {/* Tombol Pesan Mobil - Dinonaktifkan Hanya Jika Unit Dalam Perawatan */}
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
                                    disabled={bookingForm.processing}
                                    className="gap-1.5 bg-blue-600 text-white shadow-md hover:bg-blue-500"
                                >
                                    <CheckCircle2 className="size-4" />
                                    <span>
                                        {bookingForm.processing
                                            ? 'Mengirim...'
                                            : 'Kirim Pesanan'}
                                    </span>
                                </Button>
                            )}
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {isZoomOpen && selectedCar.image_url && (
                <CarImageLightbox
                    car={selectedCar}
                    onClose={() => setIsZoomOpen(false)}
                />
            )}
        </>
    );
}
