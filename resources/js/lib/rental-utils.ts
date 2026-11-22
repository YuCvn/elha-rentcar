import type {
    BookingStatus,
    Car,
    CarGroup,
    CarStatus,
    PaymentStatus,
} from '@/types/rental';

export const DEFAULT_CAR_IMAGE = '/images/cars/default-car.svg';

export function getCarImageSrc(imageUrl?: string | null): string {
    return imageUrl && imageUrl.trim() !== ''
        ? imageUrl.trim()
        : DEFAULT_CAR_IMAGE;
}

export function applyCarImageFallback(
    event: React.SyntheticEvent<HTMLImageElement>,
): void {
    const img = event.currentTarget;
    if (img.dataset.fallbackApplied === '1') {
        return;
    }
    img.dataset.fallbackApplied = '1';
    img.src = DEFAULT_CAR_IMAGE;
}

export function formatRupiah(amount: number): string {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(amount);
}

export function formatWhatsAppNumber(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    if (!digits) {
        return '6282115332233';
    }
    if (digits.startsWith('0')) {
        return `62${digits.slice(1)}`;
    }
    if (digits.startsWith('8')) {
        return `62${digits}`;
    }
    return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
    return `https://wa.me/${formatWhatsAppNumber(phone)}?text=${encodeURIComponent(message)}`;
}

export function groupCarsByModel(cars: Car[]): CarGroup[] {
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
}

export function getLocalDateString(offsetDays = 0): string {
    const date = new Date();
    if (offsetDays !== 0) {
        date.setDate(date.getDate() + offsetDays);
    }
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function parseTimeToMinutes(timeStr?: string): number {
    if (!timeStr || !/^([01]\d|2[0-3]):[0-5]\d$/.test(timeStr)) {
        return 8 * 60;
    }
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + m;
}

export function calculateDays(
    startDate: string,
    endDate: string,
    pickupTime = '08:00',
    returnTime = '08:00',
): number {
    if (!startDate || !endDate) {
        return 1;
    }

    const [sY, sM, sD] = startDate.slice(0, 10).split('-').map(Number);
    const [eY, eM, eD] = endDate.slice(0, 10).split('-').map(Number);
    const startUtc = Date.UTC(sY, (sM || 1) - 1, sD || 1);
    const endUtc = Date.UTC(eY, (eM || 1) - 1, eD || 1);
    const daysDiff = Math.round((endUtc - startUtc) / (1000 * 60 * 60 * 24));

    if (daysDiff <= 0) {
        return 1;
    }

    const excessMinutes = Math.max(
        0,
        parseTimeToMinutes(returnTime) - parseTimeToMinutes(pickupTime),
    );
    const excessHours = Math.ceil(excessMinutes / 60);

    if (excessHours > 6) {
        return daysDiff + 1;
    }

    return daysDiff;
}

export function calculateOvertimeFee(
    startDate: string,
    endDate: string,
    pickupTime = '08:00',
    returnTime = '08:00',
    carPricePerDay = 0,
): number {
    if (!startDate || !endDate || carPricePerDay <= 0) {
        return 0;
    }

    const [sY, sM, sD] = startDate.slice(0, 10).split('-').map(Number);
    const [eY, eM, eD] = endDate.slice(0, 10).split('-').map(Number);
    const startUtc = Date.UTC(sY, (sM || 1) - 1, sD || 1);
    const endUtc = Date.UTC(eY, (eM || 1) - 1, eD || 1);
    const daysDiff = Math.round((endUtc - startUtc) / (1000 * 60 * 60 * 24));

    if (daysDiff <= 0) {
        return 0;
    }

    const excessMinutes = Math.max(
        0,
        parseTimeToMinutes(returnTime) - parseTimeToMinutes(pickupTime),
    );
    const excessHours = Math.ceil(excessMinutes / 60);

    if (excessHours > 0 && excessHours <= 6) {
        return excessHours * Math.round(carPricePerDay * 0.1);
    }

    return 0;
}

export function getCarStatusBadge(status: CarStatus): {
    label: string;
    className: string;
} {
    switch (status) {
        case 'available':
            return {
                label: 'Tersedia',
                className:
                    'bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-400',
            };
        case 'rented':
            return {
                label: 'Disewa',
                className:
                    'bg-blue-500/15 text-blue-700 border-blue-500/30 dark:text-blue-400',
            };
        case 'maintenance':
            return {
                label: 'Perawatan',
                className:
                    'bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-400',
            };
    }
}

export function getBookingStatusBadge(status: BookingStatus): {
    label: string;
    className: string;
} {
    switch (status) {
        case 'pending':
            return {
                label: 'Pesanan Baru',
                className:
                    'bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-400',
            };
        case 'waiting_admin':
            return {
                label: 'Menunggu Konfirmasi',
                className:
                    'bg-purple-500/15 text-purple-700 border-purple-500/30 dark:text-purple-400',
            };
        case 'confirmed':
            return {
                label: 'Terkonfirmasi',
                className:
                    'bg-sky-500/15 text-sky-700 border-sky-500/30 dark:text-sky-400',
            };
        case 'ongoing':
            return {
                label: 'Sedang Jalan',
                className:
                    'bg-indigo-500/15 text-indigo-700 border-indigo-500/30 dark:text-indigo-400',
            };
        case 'completed':
            return {
                label: 'Selesai',
                className:
                    'bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-400',
            };
        case 'cancelled':
            return {
                label: 'Dibatalkan',
                className:
                    'bg-rose-500/15 text-rose-700 border-rose-500/30 dark:text-rose-400',
            };
    }
}

export function getPaymentStatusBadge(status: PaymentStatus): {
    label: string;
    className: string;
} {
    switch (status) {
        case 'unpaid':
            return {
                label: 'Belum Bayar',
                className:
                    'bg-rose-500/15 text-rose-700 border-rose-500/30 dark:text-rose-400',
            };
        case 'dp':
            return {
                label: 'DP',
                className:
                    'bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-400',
            };
        case 'paid':
            return {
                label: 'Lunas',
                className:
                    'bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-400',
            };
        case 'refunded':
            return {
                label: 'Refund',
                className:
                    'bg-slate-500/15 text-slate-700 border-slate-500/30 dark:text-slate-400',
            };
    }
}

export function getUserRoleBadge(role: string): {
    label: string;
    className: string;
} {
    switch (role) {
        case 'owner':
            return {
                label: 'Owner',
                className:
                    'bg-purple-500/15 text-purple-700 border-purple-500/30 dark:text-purple-400',
            };
        case 'marketing':
            return {
                label: 'Marketing',
                className:
                    'bg-orange-500/15 text-orange-700 border-orange-500/30 dark:text-orange-400',
            };
        case 'admin':
            return {
                label: 'Admin',
                className:
                    'bg-blue-500/15 text-blue-700 border-blue-500/30 dark:text-blue-400',
            };
        case 'customer':
            return {
                label: 'Pelanggan',
                className:
                    'bg-slate-500/15 text-slate-700 border-slate-500/30 dark:text-slate-400',
            };
        case 'guest':
            return {
                label: 'Guest',
                className:
                    'bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-400',
            };
        default:
            return {
                label: role,
                className:
                    'bg-slate-500/15 text-slate-700 border-slate-500/30 dark:text-slate-400',
            };
    }
}
