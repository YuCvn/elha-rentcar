import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Calendar,
    Car as CarIcon,
    Check,
    CheckCircle2,
    Clock,
    Fuel,
    Gauge,
    Home,
    Info,
    KeyRound,
    LayoutDashboard,
    Mail,
    MapPin,
    MessageCircle,
    Phone,
    RotateCcw,
    Search,
    ShieldCheck,
    Sparkles,
    UserCheck,
    Users,
    X,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import InputError from '@/components/input-error';
import { RoleSwitcher } from '@/components/role-switcher';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    calculateDays,
    formatRupiah,
    getBookingStatusBadge,
    getPaymentStatusBadge,
} from '@/lib/rental-utils';
import { dashboard, login } from '@/routes';
import type { Booking, Car } from '@/types/rental';

export interface CarGroup {
    key: string;
    name: string;
    brand: string;
    category: string;
    year: number;
    transmission: string;
    seats: number;
    fuel_type: string;
    price_per_day: number;
    with_driver_price: number;
    image_url: string | null;
    description: string | null;
    features: string[];
    units: Car[];
    availableUnits: Car[];
    rentedUnits: Car[];
    maintenanceUnits: Car[];
    isAvailable: boolean;
    totalTrips: number;
}

interface WelcomeProps {
    cars: Car[];
    lookupCode: string;
    lookedUpBooking: Booking | null;
    stats: {
        total_cars: number;
        available_cars: number;
        total_trips: number;
        avg_rating: number;
    };
}

export default function Welcome({
    cars,
    lookupCode,
    lookedUpBooking,
    stats,
}: WelcomeProps) {
    const page = usePage<{
        auth?: { user?: { name?: string; email?: string } | null };
    }>();
    const user = page.props.auth?.user;

    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string>('all');
    const [selectedTransmission, setSelectedTransmission] =
        useState<string>('all');
    const [selectedStatus, setSelectedStatus] = useState<string>('all');
    const [plateOption, setPlateOption] = useState<'free' | 'specific'>('free');
    const [bookingCodeInput, setBookingCodeInput] =
        useState<string>(lookupCode);
    const [selectedCar, setSelectedCar] = useState<Car | null>(null);
    const [isZoomOpen, setIsZoomOpen] = useState(false);
    const [zoomScale, setZoomScale] = useState(1);

    const bookingForm = useForm({
        car_id: 0,
        customer_name: '',
        customer_phone: '',
        customer_address: '',
        start_date: today,
        end_date: tomorrow,
        with_driver: false,
        pickup_location: 'Kantor Elha Rent Car Subang',
        return_location: 'Kantor Elha Rent Car Subang',
        notes: '',
        plate_option: 'free' as 'free' | 'specific',
    });

    const categories = [
        'all',
        'MPV',
        'SUV',
        'City Car',
        'Sedan',
        'EV',
        'Luxury',
    ];

    // Kelompokkan armada berdasarkan model mobil unik (nama mobil) agar di katalog tidak muncul kartu duplikat
    const carGroups = useMemo<CarGroup[]>(() => {
        const map = new Map<string, CarGroup>();
        const carList = Array.isArray(cars) ? cars : [];

        carList.forEach((car) => {
            if (!car || !car.name) return;
            const key = car.name.trim().toLowerCase();
            if (!map.has(key)) {
                map.set(key, {
                    key,
                    name: car.name,
                    brand: car.brand || '',
                    category: car.category || 'MPV',
                    year: car.year || 2024,
                    transmission: car.transmission || 'Manual',
                    seats: car.seats || 7,
                    fuel_type: car.fuel_type || 'Bensin',
                    price_per_day: car.price_per_day || 0,
                    with_driver_price: car.with_driver_price || 0,
                    image_url: car.image_url || null,
                    description: car.description || '',
                    features: Array.isArray(car.features) ? car.features : [],
                    units: [],
                    availableUnits: [],
                    rentedUnits: [],
                    maintenanceUnits: [],
                    isAvailable: false,
                    totalTrips: 0,
                });
            }

            const group = map.get(key)!;
            group.units.push(car);
            if (car.status === 'available') {
                group.availableUnits.push(car);
            } else if (car.status === 'rented') {
                group.rentedUnits.push(car);
            } else if (car.status === 'maintenance') {
                group.maintenanceUnits.push(car);
            }
            group.totalTrips += car.total_trips || 0;
            if (!group.image_url && car.image_url) {
                group.image_url = car.image_url;
            }
        });

        map.forEach((group) => {
            group.isAvailable = group.availableUnits.length > 0;
        });

        return Array.from(map.values());
    }, [cars]);

    const filteredGroups = useMemo(() => {
        const query = (search || '').toLowerCase().trim();
        return carGroups.filter((group) => {
            const matchesSearch =
                !query ||
                group.name.toLowerCase().includes(query) ||
                group.brand.toLowerCase().includes(query) ||
                group.units.some((u) =>
                    (u.license_plate || '').toLowerCase().includes(query),
                );

            const matchesCategory =
                selectedCategory === 'all' ||
                group.category === selectedCategory;

            const matchesTransmission =
                selectedTransmission === 'all' ||
                group.transmission === selectedTransmission;

            const matchesStatus =
                selectedStatus === 'all' ||
                (selectedStatus === 'available' &&
                    group.availableUnits.length > 0) ||
                (selectedStatus === 'rented' &&
                    group.availableUnits.length === 0 &&
                    group.rentedUnits.length > 0) ||
                (selectedStatus === 'maintenance' &&
                    group.availableUnits.length === 0 &&
                    group.maintenanceUnits.length > 0);

            return (
                matchesSearch &&
                matchesCategory &&
                matchesTransmission &&
                matchesStatus
            );
        });
    }, [
        carGroups,
        search,
        selectedCategory,
        selectedTransmission,
        selectedStatus,
    ]);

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

    const openBookingModal = (car: Car) => {
        // Jika unit yang diklik bukan 'available', coba carikan unit yang 'available' dari model ini
        const sameModelAvailable = cars.find(
            (c) =>
                c.name.trim().toLowerCase() === car.name.trim().toLowerCase() &&
                c.status === 'available',
        );
        const targetCar = sameModelAvailable ?? car;

        setSelectedCar(targetCar);
        setPlateOption('free');
        setZoomScale(1);
        setIsZoomOpen(false);
        bookingForm.setData({
            ...bookingForm.data,
            car_id: targetCar.id,
            plate_option: 'free',
        });
    };

    const closeBookingModal = () => {
        setSelectedCar(null);
    };

    const totalDays = calculateDays(
        bookingForm.data.start_date,
        bookingForm.data.end_date,
    );
    const baseCarTotal = selectedCar
        ? selectedCar.price_per_day * totalDays
        : 0;
    const driverTotal =
        selectedCar && bookingForm.data.with_driver
            ? selectedCar.with_driver_price * totalDays
            : 0;
    const grandTotal = baseCarTotal + driverTotal;

    const handleBookingSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        bookingForm.post('/bookings/public', {
            preserveScroll: true,
            onSuccess: () => {
                setSelectedCar(null);
                bookingForm.reset('notes');
            },
        });
    };

    const handleLookupSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            '/',
            { code: bookingCodeInput.trim() },
            { preserveScroll: true, preserveState: true },
        );
    };

    return (
        <>
            <Head title="Elha Rent Car Subang - Rental Mobil Murah & Terpercaya" />

            <div className="min-h-screen bg-slate-50 pb-20 text-slate-900 md:pb-0 dark:bg-slate-950 dark:text-slate-100">
                {/* 4 User Roles Switcher Bar */}
                <RoleSwitcher />

                {/* Top Navigation Bar */}
                <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
                    <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
                        <div className="flex items-center gap-3">
                            <div className="flex size-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md shadow-blue-600/25">
                                <CarIcon className="size-6" />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="text-lg font-bold tracking-tight">
                                        Elha RentCar
                                    </span>
                                    <Badge
                                        variant="outline"
                                        className="hidden border-emerald-500/30 bg-emerald-500/10 text-[11px] text-emerald-700 sm:inline-flex dark:text-emerald-400"
                                    >
                                        Subang • 24 Jam
                                    </Badge>
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Rental Mobil Subang • Lepas Kunci & Plus
                                    Driver
                                </p>
                            </div>
                        </div>

                        <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
                            <a
                                href="#beranda"
                                className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                            >
                                Beranda
                            </a>
                            <a
                                href="#katalog"
                                className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                            >
                                Armada
                            </a>
                            <a
                                href="#services"
                                className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                            >
                                Services
                            </a>
                            <a
                                href="#cek-booking"
                                className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                            >
                                Cek Booking
                            </a>
                            <a
                                href="#kontak"
                                className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                            >
                                Kontak
                            </a>
                        </nav>

                        <div className="flex items-center gap-2.5">
                            <a
                                href="https://wa.me/6282115332233?text=Halo%20Admin%20Elha%20Rent%20Car%20Subang"
                                target="_blank"
                                rel="noreferrer"
                                className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 lg:inline-flex dark:text-emerald-400"
                            >
                                <Phone className="size-3.5 text-emerald-600" />
                                <span>+6282115332233</span>
                            </a>
                            {user ? (
                                <Button asChild size="sm" className="gap-1.5">
                                    <Link href={dashboard()}>
                                        <LayoutDashboard className="size-4" />
                                        <span>Panel Staf</span>
                                    </Link>
                                </Button>
                            ) : (
                                <Button asChild variant="outline" size="sm">
                                    <Link href={login()}>Login Staf</Link>
                                </Button>
                            )}
                        </div>
                    </div>
                </header>

                {/* Hero Section */}
                <section
                    id="beranda"
                    className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 py-14 text-white sm:py-20 dark:border-slate-800"
                >
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                        <div className="grid items-center gap-10 lg:grid-cols-12">
                            <div className="space-y-6 lg:col-span-7">
                                <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/15 px-3.5 py-1.5 text-xs font-medium text-blue-200">
                                    <Sparkles className="size-3.5 text-blue-400" />
                                    <span>
                                        Armada Tahun Muda 2024–2026 • Lepas
                                        Kunci & Driver Subang
                                    </span>
                                </div>

                                <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl lg:leading-[1.15]">
                                    Sewa Mobil Nyaman, Cepat, &{' '}
                                    <span className="bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent">
                                        Transparan
                                    </span>
                                </h1>

                                <p className="max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                                    Pilih mobil keluarga, SUV mewah, hingga
                                    mobil listrik bebas ganjil-genap. Tersedia
                                    layanan lepas kunci 24 jam atau dengan sopir
                                    profesional.
                                </p>

                                <div className="flex flex-wrap gap-3">
                                    <Button
                                        asChild
                                        size="lg"
                                        className="bg-blue-600 text-white hover:bg-blue-500"
                                    >
                                        <a href="#katalog">
                                            Pilih Mobil Sekarang
                                        </a>
                                    </Button>
                                    <Button
                                        asChild
                                        size="lg"
                                        variant="outline"
                                        className="border-slate-700 bg-slate-800/70 text-white hover:bg-slate-800"
                                    >
                                        <a href="#cek-booking">
                                            Cek Pesanan Saya
                                        </a>
                                    </Button>
                                </div>

                                {/* Key Metrics */}
                                <div className="grid grid-cols-2 gap-4 pt-4 sm:grid-cols-4">
                                    <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur">
                                        <p className="text-2xl font-bold text-white">
                                            {stats.total_cars} Unit
                                        </p>
                                        <p className="text-xs text-slate-300">
                                            Total Armada Terawat
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur">
                                        <p className="text-2xl font-bold text-emerald-400">
                                            {stats.available_cars} Siap
                                        </p>
                                        <p className="text-xs text-slate-300">
                                            Tersedia Hari Ini
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur">
                                        <p className="text-2xl font-bold text-amber-400">
                                            100%
                                        </p>
                                        <p className="text-xs text-slate-300">
                                            Unit Terawat & Legal
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur">
                                        <p className="text-2xl font-bold text-cyan-300">
                                            {stats.total_trips} Trip
                                        </p>
                                        <p className="text-xs text-slate-300">
                                            Perjalanan Sukses
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Quick Highlight Card */}
                            <div className="lg:col-span-5">
                                <div className="rounded-2xl border border-white/15 bg-white/10 p-6 shadow-2xl backdrop-blur-md">
                                    <div className="mb-4 flex items-center justify-between">
                                        <div>
                                            <span className="text-xs font-semibold tracking-wider text-blue-300 uppercase">
                                                Keunggulan Elha RentCar
                                            </span>
                                            <h2 className="text-xl font-bold text-white">
                                                Mengapa Sewa di Sini?
                                            </h2>
                                        </div>
                                        <ShieldCheck className="size-8 text-blue-400" />
                                    </div>

                                    <div className="space-y-3.5 text-sm">
                                        <div className="flex items-start gap-3 rounded-xl bg-slate-900/60 p-3.5">
                                            <KeyRound className="mt-0.5 size-5 shrink-0 text-emerald-400" />
                                            <div>
                                                <p className="font-semibold text-white">
                                                    Bisa Lepas Kunci 24 Jam
                                                </p>
                                                <p className="text-xs text-slate-300">
                                                    Proses verifikasi KTP & SIM
                                                    A cepat tanpa ribet.
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-start gap-3 rounded-xl bg-slate-900/60 p-3.5">
                                            <UserCheck className="mt-0.5 size-5 shrink-0 text-cyan-400" />
                                            <div>
                                                <p className="font-semibold text-white">
                                                    Opsi Sopir Profesional
                                                </p>
                                                <p className="text-xs text-slate-300">
                                                    Sopir ramah, hafal rute
                                                    dalam & luar kota.
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-start gap-3 rounded-xl bg-slate-900/60 p-3.5">
                                            <Phone className="mt-0.5 size-5 shrink-0 text-emerald-400" />
                                            <div>
                                                <p className="font-semibold text-white">
                                                    Hotline 24 Jam & CS Subang
                                                </p>
                                                <p className="text-xs text-slate-300">
                                                    +6282115332233 • Respon
                                                    cepat via WhatsApp & Gmail
                                                    resmi.
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Services Section */}
                <section
                    id="services"
                    className="border-b border-slate-200 bg-slate-50/70 py-14 sm:py-16 dark:border-slate-800 dark:bg-slate-900/40"
                >
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                        <div className="mb-10 text-center">
                            <Badge
                                variant="outline"
                                className="mb-2.5 border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400"
                            >
                                Layanan Rental Mobil Subang
                            </Badge>
                            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                                Services & Layanan Unggulan
                            </h2>
                            <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
                                Fleksibilitas opsi sewa harian hingga bulanan
                                untuk kenyamanan perjalanan pribadi, keluarga,
                                dinas kantor, maupun penjemputan stasiun.
                            </p>
                        </div>

                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                                <div className="mb-3.5 flex size-11 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                                    <KeyRound className="size-5" />
                                </div>
                                <h3 className="text-base font-bold text-foreground">
                                    Sewa Lepas Kunci
                                </h3>
                                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                                    Bebas berkendara 24 jam dengan privasi
                                    maksimal. Persyaratan KTP, SIM A, & KK mudah
                                    diverifikasi via WhatsApp.
                                </p>
                            </div>

                            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                                <div className="mb-3.5 flex size-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                    <UserCheck className="size-5" />
                                </div>
                                <h3 className="text-base font-bold text-foreground">
                                    Sewa dengan Sopir
                                </h3>
                                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                                    Perjalanan santai dan aman didampingi sopir
                                    profesional Elha yang ramah, tepat waktu,
                                    dan hafal jalan.
                                </p>
                            </div>

                            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                                <div className="mb-3.5 flex size-11 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                                    <MapPin className="size-5" />
                                </div>
                                <h3 className="text-base font-bold text-foreground">
                                    Antar Jemput & Drop Off
                                </h3>
                                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                                    Layanan jemput di Stasiun Pagadenbaru
                                    Subang, Bandara Kertajati (BIJB), atau
                                    Soekarno-Hatta kapan saja.
                                </p>
                            </div>

                            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                                <div className="mb-3.5 flex size-11 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                    <ShieldCheck className="size-5" />
                                </div>
                                <h3 className="text-base font-bold text-foreground">
                                    Sewa Korporasi & Dinas
                                </h3>
                                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                                    Kontrak mingguan dan bulanan khusus
                                    operasional perusahaan & proyek dengan unit
                                    pengganti jika dibutuhkan.
                                </p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Fleet Catalog Section */}
                <section
                    id="katalog"
                    className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8"
                >
                    <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
                        <div>
                            <span className="text-xs font-bold tracking-wider text-blue-600 uppercase dark:text-blue-400">
                                Armada Pilihan Terbaik
                            </span>
                            <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                                Katalog Mobil Siap Jalan
                            </h2>
                            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                                Klik tombol{' '}
                                <span className="font-semibold">
                                    Sewa Sekarang
                                </span>{' '}
                                pada mobil pilihan Anda untuk menghitung biaya
                                otomatis.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            {categories.map((cat) => (
                                <button
                                    key={cat}
                                    type="button"
                                    onClick={() => setSelectedCategory(cat)}
                                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                                        selectedCategory === cat
                                            ? 'bg-blue-600 text-white shadow-sm'
                                            : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                                    }`}
                                >
                                    {cat === 'all' ? 'Semua Kategori' : cat}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Filter Bar */}
                    <div className="mb-8 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
                        <div className="relative sm:col-span-6">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari nama mobil, merk (Toyota, Honda, Hyundai), atau plat nomor..."
                                className="pl-9"
                            />
                        </div>

                        <div className="sm:col-span-3">
                            <select
                                value={selectedTransmission}
                                onChange={(e) =>
                                    setSelectedTransmission(e.target.value)
                                }
                                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none dark:bg-slate-900"
                            >
                                <option value="all">Semua Transmisi</option>
                                <option value="Automatic">
                                    Automatic (Matic)
                                </option>
                                <option value="Manual">Manual</option>
                            </select>
                        </div>

                        <div className="sm:col-span-3">
                            <select
                                value={selectedStatus}
                                onChange={(e) =>
                                    setSelectedStatus(e.target.value)
                                }
                                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm font-medium shadow-xs focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none dark:bg-slate-900"
                            >
                                <option value="all">Semua Status Unit</option>
                                <option value="available">
                                    🟢 Siap Sewa (Tersedia)
                                </option>
                                <option value="rented">
                                    🔵 Sedang Digunakan (Jalan)
                                </option>
                                <option value="maintenance">
                                    🟠 Dalam Perawatan (Bengkel)
                                </option>
                            </select>
                        </div>
                    </div>

                    {/* Cars Grid - 1 Kartu Unik per Model Kendaraan (Tidak Ada Duplikasi Merk) */}
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {filteredGroups.map((group) => {
                            return (
                                <div
                                    key={group.key}
                                    className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
                                >
                                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                                        {group.image_url ? (
                                            <img
                                                src={group.image_url}
                                                alt={group.name}
                                                className="size-full object-cover transition duration-500 group-hover:scale-105"
                                                loading="lazy"
                                            />
                                        ) : (
                                            <div className="flex size-full items-center justify-center">
                                                <CarIcon className="size-12 text-slate-400" />
                                            </div>
                                        )}

                                        <div className="absolute top-3 left-3 flex gap-1.5">
                                            <Badge
                                                variant="outline"
                                                className="border-slate-900/20 bg-slate-900/75 text-white backdrop-blur-sm"
                                            >
                                                {group.category}
                                            </Badge>
                                            <Badge
                                                variant="outline"
                                                className="border-slate-900/20 bg-white/90 text-slate-900 backdrop-blur-sm"
                                            >
                                                {group.year}
                                            </Badge>
                                        </div>

                                        <div className="absolute top-3 right-3">
                                            {group.isAvailable ? (
                                                <Badge
                                                    variant="outline"
                                                    className="border-emerald-500/40 bg-emerald-500/90 font-bold text-white shadow-xs backdrop-blur-sm"
                                                >
                                                    🟢{' '}
                                                    {
                                                        group.availableUnits
                                                            .length
                                                    }{' '}
                                                    Unit Siap
                                                </Badge>
                                            ) : group.rentedUnits.length > 0 ? (
                                                <Badge
                                                    variant="outline"
                                                    className="border-blue-500/40 bg-blue-600/90 font-bold text-white shadow-xs backdrop-blur-sm"
                                                >
                                                    🔵 Sedang Digunakan
                                                </Badge>
                                            ) : (
                                                <Badge
                                                    variant="outline"
                                                    className="border-amber-500/40 bg-amber-600/90 font-bold text-white shadow-xs backdrop-blur-sm"
                                                >
                                                    🟠 Dalam Perawatan
                                                </Badge>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex flex-1 flex-col p-5">
                                        {/* Status Plat & Unit yang dimiliki model ini */}
                                        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-100 pb-2.5 text-xs dark:border-slate-800">
                                            <div className="flex flex-wrap items-center gap-1">
                                                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                                    Armada ({group.units.length}
                                                    ):
                                                </span>
                                                {group.units.map((unit) => (
                                                    <span
                                                        key={unit.id}
                                                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold transition ${
                                                            unit.status ===
                                                            'available'
                                                                ? 'border-emerald-400/60 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                                                : unit.status ===
                                                                    'rented'
                                                                  ? 'border-blue-400/60 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                                                                  : 'border-amber-400/60 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                                        }`}
                                                        title={`Plat: ${unit.license_plate} (${unit.status === 'available' ? 'Tersedia Siap Jalan' : unit.status === 'rented' ? 'Sedang Dipakai Pelanggan' : 'Dalam Perawatan'})`}
                                                    >
                                                        {unit.license_plate}
                                                    </span>
                                                ))}
                                            </div>
                                            <span className="font-medium text-slate-500 dark:text-slate-400">
                                                {group.totalTrips} trip
                                            </span>
                                        </div>

                                        <h3 className="line-clamp-1 text-base font-bold text-slate-900 dark:text-white">
                                            {group.name}
                                        </h3>

                                        <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                                            {group.description}
                                        </p>

                                        {/* Specs */}
                                        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs dark:bg-slate-800/60">
                                            <div className="flex flex-col items-center gap-1 text-center">
                                                <Gauge className="size-3.5 text-blue-600 dark:text-blue-400" />
                                                <span className="font-medium">
                                                    {group.transmission}
                                                </span>
                                            </div>
                                            <div className="flex flex-col items-center gap-1 text-center">
                                                <Users className="size-3.5 text-blue-600 dark:text-blue-400" />
                                                <span className="font-medium">
                                                    {group.seats} Kursi
                                                </span>
                                            </div>
                                            <div className="flex flex-col items-center gap-1 text-center">
                                                <Fuel className="size-3.5 text-blue-600 dark:text-blue-400" />
                                                <span className="font-medium">
                                                    {group.fuel_type}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Features tags */}
                                        {group.features &&
                                            group.features.length > 0 && (
                                                <div className="mt-3 flex flex-wrap gap-1">
                                                    {group.features
                                                        .slice(0, 3)
                                                        .map((feat) => (
                                                            <span
                                                                key={feat}
                                                                className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                                            >
                                                                {feat}
                                                            </span>
                                                        ))}
                                                </div>
                                            )}

                                        <div className="mt-auto pt-5">
                                            <div className="flex items-end justify-between border-t border-slate-100 pt-3.5 dark:border-slate-800">
                                                <div>
                                                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                                        Harga Sewa / Hari
                                                    </span>
                                                    <p className="text-lg font-extrabold text-blue-600 dark:text-blue-400">
                                                        {formatRupiah(
                                                            group.price_per_day,
                                                        )}
                                                    </p>
                                                </div>

                                                {group.isAvailable ? (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        onClick={() =>
                                                            openBookingModal(
                                                                group
                                                                    .availableUnits[0] ||
                                                                    group
                                                                        .units[0],
                                                            )
                                                        }
                                                        className="bg-blue-600 font-semibold text-white shadow-sm hover:bg-blue-500"
                                                    >
                                                        Sewa Sekarang
                                                    </Button>
                                                ) : group.rentedUnits.length >
                                                  0 ? (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        disabled
                                                        variant="outline"
                                                        className="cursor-not-allowed border-blue-500/30 bg-blue-500/10 font-semibold text-blue-600 opacity-90 dark:text-blue-400"
                                                    >
                                                        Sedang Digunakan
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        disabled
                                                        variant="outline"
                                                        className="cursor-not-allowed border-amber-500/30 bg-amber-500/10 font-semibold text-amber-600 opacity-90 dark:text-amber-400"
                                                    >
                                                        Dalam Perawatan
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>

                {/* Booking Status Lookup Section */}
                <section
                    id="cek-booking"
                    className="border-y border-slate-200 bg-white py-12 dark:border-slate-800 dark:bg-slate-900/60"
                >
                    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
                            <div className="mb-6 text-center">
                                <Badge
                                    variant="outline"
                                    className="mb-2 border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400"
                                >
                                    Real-Time Tracker
                                </Badge>
                                <h2 className="text-2xl font-bold">
                                    Cek Status Pesanan / Kode Booking
                                </h2>
                                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                                    Masukkan Kode Booking Anda (contoh:{' '}
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setBookingCodeInput(
                                                'ELH-202611-001',
                                            )
                                        }
                                        className="font-mono font-semibold text-blue-600 underline dark:text-blue-400"
                                    >
                                        ELH-202611-001
                                    </button>{' '}
                                    atau{' '}
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setBookingCodeInput(
                                                'ELH-202611-002',
                                            )
                                        }
                                        className="font-mono font-semibold text-blue-600 underline dark:text-blue-400"
                                    >
                                        ELH-202611-002
                                    </button>
                                    )
                                </p>
                            </div>

                            <form
                                onSubmit={handleLookupSubmit}
                                className="mx-auto flex max-w-lg flex-col gap-3 sm:flex-row"
                            >
                                <Input
                                    value={bookingCodeInput}
                                    onChange={(e) =>
                                        setBookingCodeInput(
                                            e.target.value.toUpperCase(),
                                        )
                                    }
                                    placeholder="Contoh: ELH-202611-001"
                                    className="bg-white font-mono uppercase dark:bg-slate-950"
                                />
                                <Button
                                    type="submit"
                                    className="bg-blue-600 text-white hover:bg-blue-500"
                                >
                                    Cek Status
                                </Button>
                            </form>

                            {lookupCode !== '' && !lookedUpBooking && (
                                <div className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-center text-sm text-rose-700 dark:text-rose-300">
                                    Kode booking{' '}
                                    <span className="font-mono font-bold">
                                        {lookupCode}
                                    </span>{' '}
                                    tidak ditemukan. Pastikan kode sudah benar.
                                </div>
                            )}

                            {lookedUpBooking && (
                                <div className="mt-6 rounded-xl border border-blue-500/30 bg-white p-5 shadow-sm dark:bg-slate-950">
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
                                        <div>
                                            <span className="text-xs text-slate-500">
                                                Kode Booking Resmi
                                            </span>
                                            <p className="font-mono text-lg font-bold text-blue-600 dark:text-blue-400">
                                                {lookedUpBooking.booking_code}
                                            </p>
                                        </div>
                                        <div className="flex gap-2">
                                            <Badge
                                                variant="outline"
                                                className={
                                                    getBookingStatusBadge(
                                                        lookedUpBooking.status,
                                                    ).className
                                                }
                                            >
                                                {
                                                    getBookingStatusBadge(
                                                        lookedUpBooking.status,
                                                    ).label
                                                }
                                            </Badge>
                                            <Badge
                                                variant="outline"
                                                className={
                                                    getPaymentStatusBadge(
                                                        lookedUpBooking.payment_status,
                                                    ).className
                                                }
                                            >
                                                {
                                                    getPaymentStatusBadge(
                                                        lookedUpBooking.payment_status,
                                                    ).label
                                                }
                                            </Badge>
                                        </div>
                                    </div>

                                    <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                                        <div>
                                            <p className="text-xs text-slate-500">
                                                Penyewa
                                            </p>
                                            <p className="font-semibold">
                                                {lookedUpBooking.customer_name}{' '}
                                                (
                                                {lookedUpBooking.customer_phone}
                                                )
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-slate-500">
                                                Unit Mobil
                                            </p>
                                            <p className="font-semibold">
                                                {lookedUpBooking.car?.name} (
                                                {
                                                    lookedUpBooking.car
                                                        ?.license_plate
                                                }
                                                )
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-slate-500">
                                                Jadwal Sewa (
                                                {lookedUpBooking.total_days}{' '}
                                                Hari)
                                            </p>
                                            <p className="font-semibold">
                                                {lookedUpBooking.start_date} s/d{' '}
                                                {lookedUpBooking.end_date}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-slate-500">
                                                Total Biaya (
                                                {lookedUpBooking.with_driver
                                                    ? 'Dengan Sopir'
                                                    : 'Lepas Kunci'}
                                                )
                                            </p>
                                            <p className="text-base font-extrabold text-blue-600 dark:text-blue-400">
                                                {formatRupiah(
                                                    lookedUpBooking.total_price,
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                {/* Kontak & Layanan Resmi Section */}
                <section
                    id="kontak"
                    className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"
                >
                    <div className="rounded-3xl border border-blue-500/20 bg-gradient-to-br from-blue-600/10 via-slate-900/40 to-emerald-600/10 p-6 sm:p-10">
                        <div className="mb-8 max-w-3xl">
                            <Badge className="mb-3 bg-blue-600 text-white">
                                Kontak & Layanan Resmi
                            </Badge>
                            <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                                Hubungi Layanan Rental Mobil Subang
                            </h2>
                            <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
                                Butuh sewa mobil mendadak, konsultasi armada,
                                atau penjemputan khusus di Stasiun Pagadenbaru &
                                Bandara? Hubungi kami langsung melalui WhatsApp,
                                Telepon, maupun Gmail resmi.
                            </p>
                        </div>

                        <div className="grid gap-6 md:grid-cols-3">
                            {/* Card 1: WhatsApp & Phone */}
                            <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-6 shadow-xs">
                                <div>
                                    <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                        <Phone className="size-6" />
                                    </div>
                                    <h3 className="text-lg font-bold text-foreground">
                                        Hotline & WhatsApp 24 Jam
                                    </h3>
                                    <p className="mt-1 font-mono text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                                        +62 821-1533-2233
                                    </p>
                                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                                        Respon cepat untuk booking kilat, cek
                                        ketersediaan mobil hari ini, atau
                                        bantuan darurat di jalan.
                                    </p>
                                </div>
                                <div className="mt-5 flex flex-col gap-2">
                                    <Button
                                        asChild
                                        className="w-full gap-2 bg-emerald-600 text-white hover:bg-emerald-500"
                                    >
                                        <a
                                            href="https://wa.me/6282115332233?text=Halo%20Admin%20Elha%20Rent%20Car%20Subang,%20saya%20ingin%20tanya%20sewa%20mobil"
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            <MessageCircle className="size-4" />
                                            <span>Chat WhatsApp Langsung</span>
                                        </a>
                                    </Button>
                                    <Button
                                        asChild
                                        variant="outline"
                                        className="w-full gap-2"
                                    >
                                        <a href="tel:+6282115332233">
                                            <Phone className="size-4" />
                                            <span>Telepon Seluler</span>
                                        </a>
                                    </Button>
                                </div>
                            </div>

                            {/* Card 2: Gmail / Email Resmi */}
                            <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-6 shadow-xs">
                                <div>
                                    <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
                                        <Mail className="size-6" />
                                    </div>
                                    <h3 className="text-lg font-bold text-foreground">
                                        Gmail & Penawaran Resmi
                                    </h3>
                                    <p className="mt-1 font-mono text-base font-bold break-all text-blue-600 dark:text-blue-400">
                                        elhasubang@gmail.com
                                    </p>
                                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                                        Kirim permintaan sewa korporat, instansi
                                        pemerintahan, sewa bulanan, proposal
                                        kemitraan, atau invoice resmi.
                                    </p>
                                </div>
                                <div className="mt-5">
                                    <Button
                                        asChild
                                        variant="outline"
                                        className="w-full gap-2 border-blue-500/30 text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/30"
                                    >
                                        <a href="mailto:elhasubang@gmail.com?subject=Permintaan%20Sewa%20Mobil%20Elha%20Subang">
                                            <Mail className="size-4" />
                                            <span>Kirim Email / Surat</span>
                                        </a>
                                    </Button>
                                </div>
                            </div>

                            {/* Card 3: Lokasi & Jam Operasional */}
                            <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-6 shadow-xs">
                                <div>
                                    <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                                        <MapPin className="size-6" />
                                    </div>
                                    <h3 className="text-lg font-bold text-foreground">
                                        Pool Armada Subang
                                    </h3>
                                    <p className="mt-1 text-sm font-semibold text-foreground">
                                        Subang Kota, Pagaden & Pamanukan
                                    </p>
                                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                                        Melayani serah terima unit di pool atau
                                        antar-jemput ke Stasiun Pagadenbaru,
                                        Hotel, Kantor, hingga Tol Cipali.
                                    </p>
                                </div>
                                <div className="mt-5 rounded-xl border border-border/50 bg-muted/40 p-3 text-center text-xs text-muted-foreground">
                                    <p className="font-semibold text-foreground">
                                        Jam Operasional: 24 Jam Non-Stop
                                    </p>
                                    <p className="mt-0.5 text-[11px]">
                                        Senin – Minggu termasuk Hari Libur
                                        Nasional
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Footer Info Strip */}
                        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row">
                            <p>
                                © 2026 PT Elha Rent Car Subang. Seluruh hak
                                cipta dilindungi.
                            </p>
                            <p className="flex items-center gap-3 font-medium">
                                <span>Hotline: +6282115332233</span>
                                <span>•</span>
                                <span>Gmail: elhasubang@gmail.com</span>
                            </p>
                        </div>
                    </div>
                </section>

                {/* Mobile Bottom Bar for Public Storefront */}
                <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-slate-200 bg-white/95 py-2 backdrop-blur md:hidden dark:border-slate-800 dark:bg-slate-900/95">
                    <a
                        href="#beranda"
                        className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-400"
                    >
                        <Home className="size-5" />
                        <span>Beranda</span>
                    </a>
                    <a
                        href="#katalog"
                        className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-blue-600 dark:text-blue-400"
                    >
                        <CarIcon className="size-5" />
                        <span>Armada</span>
                    </a>
                    <a
                        href="#services"
                        className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-400"
                    >
                        <Sparkles className="size-5" />
                        <span>Services</span>
                    </a>
                    <a
                        href="#cek-booking"
                        className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-400"
                    >
                        <Clock className="size-5" />
                        <span>Booking</span>
                    </a>
                    <a
                        href="#kontak"
                        className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400"
                    >
                        <Phone className="size-5" />
                        <span>Kontak</span>
                    </a>
                </nav>
            </div>

            {/* Instant Booking Modal (Calon Pembeli -> Marketing) */}
            {selectedCar && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-4">
                    <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6 dark:border-slate-800 dark:bg-slate-900">
                        {/* Modal Header */}
                        <div className="flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                            <div>
                                <Badge className="mb-1 bg-blue-600 text-white">
                                    Form Pesan Mobil (Calon Pembeli)
                                </Badge>
                                <h3 className="text-xl font-bold">
                                    {selectedCar.name}
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Model {selectedCar.brand} •{' '}
                                    {selectedCar.category} • {selectedCar.year}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closeBookingModal}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                            >
                                <X className="size-5" />
                            </button>
                        </div>

                        {/* Foto Mobil dengan Tombol Perbesar / Zoom */}
                        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-inner dark:border-slate-800">
                            <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-950">
                                {selectedCar.image_url ? (
                                    <img
                                        src={selectedCar.image_url}
                                        alt={selectedCar.name}
                                        className="size-full cursor-pointer object-cover transition duration-300 hover:scale-102"
                                        onClick={() => {
                                            setIsZoomOpen(true);
                                            setZoomScale(1);
                                        }}
                                        title="Klik untuk memperbesar foto (Zoom)"
                                    />
                                ) : (
                                    <div className="flex size-full items-center justify-center text-slate-500">
                                        <CarIcon className="size-16" />
                                    </div>
                                )}

                                <div className="absolute top-3 left-3 flex gap-1.5">
                                    <Badge
                                        variant="outline"
                                        className="border-slate-900/40 bg-slate-900/80 text-white backdrop-blur-sm"
                                    >
                                        {selectedCar.category}
                                    </Badge>
                                    <Badge
                                        variant="outline"
                                        className="border-slate-900/40 bg-white/95 font-bold text-slate-900 backdrop-blur-sm"
                                    >
                                        {selectedCar.year}
                                    </Badge>
                                </div>

                                {selectedCar.image_url && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsZoomOpen(true);
                                            setZoomScale(1);
                                        }}
                                        className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-black/75 px-3 py-1.5 text-xs font-semibold text-white shadow-md backdrop-blur-md transition hover:bg-black/90"
                                    >
                                        <ZoomIn className="size-3.5" />
                                        <span>🔍 Perbesar Foto (Zoom)</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Bagian Deskripsi Lengkap & Spesifikasi Kendaraan */}
                        <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                            <div className="flex items-center justify-between border-b border-slate-200/80 pb-2 dark:border-slate-700">
                                <h4 className="text-xs font-bold tracking-wider text-slate-800 uppercase dark:text-slate-200">
                                    Deskripsi & Spesifikasi Unit
                                </h4>
                                <span className="text-xs font-extrabold text-blue-600 dark:text-blue-400">
                                    {formatRupiah(selectedCar.price_per_day)} /
                                    hari
                                </span>
                            </div>

                            {/* Teks Deskripsi Lengkap yang dapat dibaca jelas */}
                            <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                                <p className="mb-1 font-semibold text-slate-900 dark:text-white">
                                    Keterangan Mobil:
                                </p>
                                <p>
                                    {selectedCar.description ||
                                        'Unit kendaraan dalam kondisi prima, wangi, bersih, terawat, dan siap menemani perjalanan keluarga, bisnis, atau liburan Anda.'}
                                </p>
                            </div>

                            {/* Grid 4 Spesifikasi Utama */}
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900">
                                    <Gauge className="size-4 shrink-0 text-blue-600 dark:text-blue-400" />
                                    <div>
                                        <p className="text-[10px] text-slate-500">
                                            Transmisi
                                        </p>
                                        <p className="font-bold">
                                            {selectedCar.transmission}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900">
                                    <Users className="size-4 shrink-0 text-blue-600 dark:text-blue-400" />
                                    <div>
                                        <p className="text-[10px] text-slate-500">
                                            Kapasitas
                                        </p>
                                        <p className="font-bold">
                                            {selectedCar.seats} Kursi
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900">
                                    <Fuel className="size-4 shrink-0 text-blue-600 dark:text-blue-400" />
                                    <div>
                                        <p className="text-[10px] text-slate-500">
                                            Bahan Bakar
                                        </p>
                                        <p className="font-bold">
                                            {selectedCar.fuel_type}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900">
                                    <Calendar className="size-4 shrink-0 text-blue-600 dark:text-blue-400" />
                                    <div>
                                        <p className="text-[10px] text-slate-500">
                                            Tahun Unit
                                        </p>
                                        <p className="font-bold">
                                            {selectedCar.year}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Daftar Fitur / Fasilitas Lengkap */}
                            {selectedCar.features &&
                                selectedCar.features.length > 0 && (
                                    <div className="space-y-1.5 pt-1">
                                        <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                                            Fasilitas & Fitur Terpasang:
                                        </p>
                                        <div className="flex flex-wrap gap-1.5">
                                            {selectedCar.features.map(
                                                (feat) => (
                                                    <span
                                                        key={feat}
                                                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                                                    >
                                                        <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                                                        {feat}
                                                    </span>
                                                ),
                                            )}
                                        </div>
                                    </div>
                                )}
                        </div>

                        <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                            <strong>Alur Pemesanan:</strong> Isi formulir di
                            bawah ini. Pesanan Anda akan langsung masuk ke
                            notifikasi <strong>Marketing Elha Subang</strong>{' '}
                            dan tim kami akan segera menghubungi WhatsApp Anda
                            untuk kelengkapan KTP, SIM, KK, serta konfirmasi
                            pembayaran.
                        </div>

                        <form
                            onSubmit={handleBookingSubmit}
                            className="mt-4 space-y-4"
                        >
                            <InputError message={bookingForm.errors.car_id} />
                            {/* Preferensi Nomor Plat Kendaraan */}
                            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                                <div>
                                    <Label className="text-xs font-bold tracking-wider text-slate-700 uppercase dark:text-slate-300">
                                        Preferensi Nomor Plat Kendaraan
                                    </Label>
                                    <p className="text-[11px] text-slate-500">
                                        Pilih apakah Anda menyerahkan penentuan
                                        plat ke Tim Marketing atau ingin memilih
                                        plat spesifik unit ini.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setPlateOption('free');
                                            bookingForm.setData(
                                                'plate_option',
                                                'free',
                                            );
                                            // Jika unit yang sedang aktif bukan available, alihkan ke unit available pertama
                                            const avail =
                                                currentModelUnits.find(
                                                    (u) =>
                                                        u.status ===
                                                        'available',
                                                );
                                            if (avail) {
                                                setSelectedCar(avail);
                                                bookingForm.setData(
                                                    'car_id',
                                                    avail.id,
                                                );
                                            }
                                        }}
                                        className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                                            plateOption === 'free'
                                                ? 'border-blue-500 bg-blue-50/80 text-blue-900 ring-2 ring-blue-500/30 dark:bg-blue-950/40 dark:text-blue-200'
                                                : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900'
                                        }`}
                                    >
                                        <div className="flex items-center gap-1.5 text-xs font-bold">
                                            <span>Nomor Plat Bebas</span>
                                            {plateOption === 'free' && (
                                                <Badge className="bg-blue-600 px-1.5 py-0 text-[10px] text-white">
                                                    Dipilih
                                                </Badge>
                                            )}
                                        </div>
                                        <span className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                            Pilihkan unit paling prima & siap
                                            pakai oleh Marketing
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            setPlateOption('specific');
                                            bookingForm.setData(
                                                'plate_option',
                                                'specific',
                                            );
                                        }}
                                        className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                                            plateOption === 'specific'
                                                ? 'border-blue-500 bg-blue-50/80 text-blue-900 ring-2 ring-blue-500/30 dark:bg-blue-950/40 dark:text-blue-200'
                                                : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900'
                                        }`}
                                    >
                                        <div className="flex items-center gap-1.5 text-xs font-bold">
                                            <span>
                                                Pilih Plat Nomor Sendiri
                                            </span>
                                            {plateOption === 'specific' && (
                                                <Badge className="bg-blue-600 px-1.5 py-0 text-[10px] text-white">
                                                    Dipilih
                                                </Badge>
                                            )}
                                        </div>
                                        <span className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                            Tentukan unit dengan nomor plat
                                            spesifik yang Anda inginkan
                                        </span>
                                    </button>
                                </div>

                                {plateOption === 'specific' ? (
                                    <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                                        <Label
                                            htmlFor="specific_plate_select"
                                            className="text-xs font-semibold"
                                        >
                                            Pilih Nomor Plat dari Jenis Mobil{' '}
                                            {selectedCar.name}:
                                        </Label>
                                        <select
                                            id="specific_plate_select"
                                            value={selectedCar.id}
                                            onChange={(e) => {
                                                const targetId = Number(
                                                    e.target.value,
                                                );
                                                const found = cars.find(
                                                    (c) => c.id === targetId,
                                                );
                                                if (found) {
                                                    setSelectedCar(found);
                                                    bookingForm.setData({
                                                        ...bookingForm.data,
                                                        car_id: found.id,
                                                        plate_option:
                                                            'specific',
                                                    });
                                                }
                                            }}
                                            className="flex h-10 w-full rounded-md border border-input bg-white px-3 py-1 font-mono text-xs font-bold shadow-xs focus-visible:ring-1 focus-visible:ring-ring dark:bg-slate-900"
                                        >
                                            {currentModelUnits.map((c) => (
                                                <option key={c.id} value={c.id}>
                                                    Plat {c.license_plate} —{' '}
                                                    {c.status === 'available'
                                                        ? '🟢 Tersedia (Siap Jalan)'
                                                        : c.status === 'rented'
                                                          ? '🔵 Sedang Digunakan (Tidak Bisa Dipesan)'
                                                          : '🟠 Dalam Perawatan (Bengkel)'}
                                                </option>
                                            ))}
                                        </select>

                                        {/* Status Alert Dinamis Berdasarkan Plat yang Dipilih */}
                                        {selectedCar.status === 'rented' ? (
                                            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/50 bg-rose-500/15 p-3.5 text-xs text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/60 dark:text-rose-200">
                                                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-rose-600 dark:text-rose-400" />
                                                <div>
                                                    <p className="text-sm font-bold">
                                                        Mobil dengan Plat Nomor
                                                        Ini Sedang Digunakan
                                                    </p>
                                                    <p className="mt-1 text-xs leading-relaxed">
                                                        Unit{' '}
                                                        <strong>
                                                            {selectedCar.name} (
                                                            {
                                                                selectedCar.license_plate
                                                            }
                                                            )
                                                        </strong>{' '}
                                                        saat ini sedang disewa
                                                        dan digunakan di jalan
                                                        oleh pelanggan lain,
                                                        sehingga{' '}
                                                        <strong>
                                                            TIDAK DAPAT DIPESAN
                                                        </strong>
                                                        . Silakan pilih nomor
                                                        plat lain yang berstatus{' '}
                                                        <em>
                                                            Tersedia (Siap
                                                            Jalan)
                                                        </em>{' '}
                                                        atau beralih ke opsi{' '}
                                                        <strong>
                                                            Nomor Plat Bebas
                                                        </strong>
                                                        .
                                                    </p>
                                                </div>
                                            </div>
                                        ) : selectedCar.status ===
                                          'maintenance' ? (
                                            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/50 bg-amber-500/15 p-3.5 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/60 dark:text-amber-200">
                                                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
                                                <div>
                                                    <p className="text-sm font-bold">
                                                        Mobil Sedang Dalam
                                                        Perawatan
                                                    </p>
                                                    <p className="mt-1 text-xs leading-relaxed">
                                                        Unit{' '}
                                                        <strong>
                                                            {selectedCar.name} (
                                                            {
                                                                selectedCar.license_plate
                                                            }
                                                            )
                                                        </strong>{' '}
                                                        saat ini sedang dalam
                                                        jadwal servis rutin di
                                                        bengkel dan belum siap
                                                        jalan. Silakan pilih
                                                        nomor plat lain yang
                                                        tersedia.
                                                    </p>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-xs text-emerald-800 dark:text-emerald-300">
                                                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                                <p className="font-medium">
                                                    ✓ Unit spesifik siap
                                                    dipesan:{' '}
                                                    <strong>
                                                        {selectedCar.name} (
                                                        {
                                                            selectedCar.license_plate
                                                        }
                                                        )
                                                    </strong>
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="space-y-2 border-t border-slate-200 pt-2 text-[11px] dark:border-slate-700">
                                        {currentModelUnits.some(
                                            (u) => u.status === 'available',
                                        ) ? (
                                            <div className="flex items-start gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 p-2.5 text-blue-800 dark:text-blue-300">
                                                <Info className="mt-0.5 size-4 shrink-0 text-blue-600 dark:text-blue-400" />
                                                <p>
                                                    Tim Marketing Elha akan
                                                    menyiapkan armada{' '}
                                                    <strong>
                                                        {selectedCar.name}
                                                    </strong>{' '}
                                                    dengan kondisi paling prima,
                                                    bersih, dan bahan bakar siap
                                                    pakai untuk jadwal Anda.
                                                </p>
                                            </div>
                                        ) : (
                                            <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-2.5 text-rose-800 dark:text-rose-300">
                                                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                                                <p>
                                                    Seluruh unit armada untuk
                                                    model{' '}
                                                    <strong>
                                                        {selectedCar.name}
                                                    </strong>{' '}
                                                    saat ini sedang
                                                    beroperasi/digunakan.
                                                    Silakan pilih jenis mobil
                                                    lainnya dari katalog.
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="customer_name">
                                        Nama Lengkap Calon Pembeli *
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
                                        placeholder="Masukkan nama lengkap Anda"
                                    />
                                    <InputError
                                        message={
                                            bookingForm.errors.customer_name
                                        }
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="customer_phone">
                                        Nomor WhatsApp Aktif *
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
                                            value={
                                                bookingForm.data.customer_phone
                                            }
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
                                        message={
                                            bookingForm.errors.customer_phone
                                        }
                                    />
                                </div>

                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label htmlFor="customer_address">
                                        Alamat Lengkap Domisili *
                                    </Label>
                                    <Input
                                        id="customer_address"
                                        required
                                        minLength={5}
                                        maxLength={255}
                                        value={
                                            bookingForm.data.customer_address
                                        }
                                        onChange={(e) =>
                                            bookingForm.setData(
                                                'customer_address',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Contoh: Jl. Otto Iskandardinata No. 12, Kec. Subang, Kab. Subang"
                                    />
                                    <InputError
                                        message={
                                            bookingForm.errors.customer_address
                                        }
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="start_date">
                                        Waktu Peminjaman (Mulai) *
                                    </Label>
                                    <div className="relative">
                                        <Calendar className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                                        <Input
                                            id="start_date"
                                            type="date"
                                            required
                                            value={bookingForm.data.start_date}
                                            onChange={(e) =>
                                                bookingForm.setData(
                                                    'start_date',
                                                    e.target.value,
                                                )
                                            }
                                            className="pl-9"
                                        />
                                    </div>
                                    <InputError
                                        message={bookingForm.errors.start_date}
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="end_date">
                                        Waktu Peminjaman (Selesai) *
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
                                    <Label htmlFor="pickup_location">
                                        Lokasi Pengambilan / Jemput *
                                    </Label>
                                    <div className="relative">
                                        <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                                        <Input
                                            id="pickup_location"
                                            required
                                            value={
                                                bookingForm.data.pickup_location
                                            }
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
                                            value={
                                                bookingForm.data.return_location
                                            }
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
                                        Catatan Tambahan (Opsional)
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

                            {/* Price Calculation Box */}
                            <div className="rounded-xl border border-blue-500/25 bg-blue-500/5 p-4 text-sm">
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
                                <div className="mt-2 flex items-center justify-between border-t border-blue-500/20 pt-2 text-base font-extrabold text-blue-600 dark:text-blue-400">
                                    <span>Estimasi Total Biaya</span>
                                    <span>{formatRupiah(grandTotal)}</span>
                                </div>
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={closeBookingModal}
                                >
                                    Batal
                                </Button>

                                {/* Tombol Pesan Mobil - Dinonaktifkan Jika Unit Sedang Digunakan / Perawatan */}
                                {plateOption === 'specific' &&
                                selectedCar.status === 'rented' ? (
                                    <Button
                                        type="button"
                                        disabled
                                        className="cursor-not-allowed gap-1.5 bg-slate-400 text-white opacity-80 dark:bg-slate-700"
                                    >
                                        <AlertTriangle className="size-4" />
                                        <span>
                                            ⛔ Unit Sedang Digunakan (Tidak
                                            Dapat Dipesan)
                                        </span>
                                    </Button>
                                ) : plateOption === 'specific' &&
                                  selectedCar.status === 'maintenance' ? (
                                    <Button
                                        type="button"
                                        disabled
                                        className="cursor-not-allowed gap-1.5 bg-slate-400 text-white opacity-80 dark:bg-slate-700"
                                    >
                                        <AlertTriangle className="size-4" />
                                        <span>
                                            ⛔ Unit Dalam Perawatan (Tidak Dapat
                                            Dipesan)
                                        </span>
                                    </Button>
                                ) : plateOption === 'free' &&
                                  !currentModelUnits.some(
                                      (u) => u.status === 'available',
                                  ) ? (
                                    <Button
                                        type="button"
                                        disabled
                                        className="cursor-not-allowed gap-1.5 bg-slate-400 text-white opacity-80 dark:bg-slate-700"
                                    >
                                        <AlertTriangle className="size-4" />
                                        <span>
                                            ⛔ Semua Unit Model Ini Sedang
                                            Dipakai
                                        </span>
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
                                                ? 'Mengirim ke Marketing...'
                                                : 'Pesan Mobil Sekarang'}
                                        </span>
                                    </Button>
                                )}
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Lightbox Modal: Perbesar Foto Mobil / Zoom Preview */}
            {isZoomOpen && selectedCar?.image_url && (
                <div
                    className="fixed inset-0 z-[70] flex flex-col items-center justify-between bg-black/95 p-4 backdrop-blur-md"
                    onClick={() => setIsZoomOpen(false)}
                >
                    {/* Top bar controls */}
                    <div
                        className="flex w-full max-w-5xl items-center justify-between border-b border-white/10 pb-3 text-white"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center gap-2">
                            <Badge className="bg-blue-600 text-white">
                                Foto Detail
                            </Badge>
                            <span className="text-sm font-bold sm:text-base">
                                {selectedCar.name}
                            </span>
                            <span className="font-mono text-xs text-slate-400">
                                ({selectedCar.license_plate})
                            </span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                    setZoomScale((s) =>
                                        Math.max(0.75, s - 0.25),
                                    )
                                }
                                className="size-8 border-slate-700 bg-slate-800 p-0 text-white hover:bg-slate-700"
                                title="Zoom Out"
                            >
                                <ZoomOut className="size-4" />
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setZoomScale(1)}
                                className="h-8 border-slate-700 bg-slate-800 px-2.5 text-xs text-white hover:bg-slate-700"
                                title="Reset Zoom"
                            >
                                <RotateCcw className="mr-1 size-3" />
                                {Math.round(zoomScale * 100)}%
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                    setZoomScale((s) => Math.min(2.5, s + 0.25))
                                }
                                className="size-8 border-slate-700 bg-slate-800 p-0 text-white hover:bg-slate-700"
                                title="Zoom In"
                            >
                                <ZoomIn className="size-4" />
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setIsZoomOpen(false)}
                                className="ml-2 size-8 border-slate-700 bg-rose-600/80 p-0 text-white hover:bg-rose-600"
                                title="Tutup"
                            >
                                <X className="size-4" />
                            </Button>
                        </div>
                    </div>

                    {/* Centered Image with Zoom Scale */}
                    <div
                        className="flex w-full max-w-5xl flex-1 items-center justify-center overflow-auto p-2"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <img
                            src={selectedCar.image_url}
                            alt={selectedCar.name}
                            style={{
                                transform: `scale(${zoomScale})`,
                                transition: 'transform 0.15s ease',
                            }}
                            className="max-h-[75vh] max-w-full origin-center rounded-xl object-contain shadow-2xl"
                        />
                    </div>

                    {/* Footer instructions */}
                    <div
                        className="pt-2 text-center text-xs text-slate-400"
                        onClick={(e) => e.stopPropagation()}
                    >
                        Gunakan tombol zoom di kanan atas untuk
                        memperbesar/memperkecil gambar, atau klik area luar
                        untuk menutup.
                    </div>
                </div>
            )}
        </>
    );
}
