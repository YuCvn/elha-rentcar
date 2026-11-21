import { Head, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { RoleSwitcher } from '@/components/role-switcher';
import { BookingLookupSection } from '@/components/welcome/booking-lookup-section';
import { FleetCatalogSection } from '@/components/welcome/fleet-catalog-section';
import { PublicBookingModal } from '@/components/welcome/public-booking-modal';
import {
    WelcomeContactFooter,
    WelcomeMobileNav,
} from '@/components/welcome/welcome-contact-footer';
import { WelcomeHeader } from '@/components/welcome/welcome-header';
import {
    WelcomeHero,
    type WelcomeStats,
} from '@/components/welcome/welcome-hero';
import { WelcomeServices } from '@/components/welcome/welcome-services';
import type { Booking, Car } from '@/types/rental';

export type { CarGroup } from '@/types/rental';

interface WelcomeProps {
    cars: Car[];
    lookupCode: string;
    lookedUpBooking: Booking | null;
    stats: WelcomeStats;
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

    const [bookingModalCar, setBookingModalCar] = useState<Car | null>(null);

    const openBookingModal = (car: Car) => {
        // Jika unit yang diklik bukan 'available', coba carikan unit yang 'available' dari model ini
        const sameModelAvailable = cars.find(
            (c) =>
                c.name.trim().toLowerCase() === car.name.trim().toLowerCase() &&
                c.status === 'available',
        );
        setBookingModalCar(sameModelAvailable ?? car);
    };

    return (
        <>
            <Head title="Elha Rent Car Subang - Rental Mobil Murah & Terpercaya" />

            <div className="min-h-screen bg-slate-50 pb-20 text-slate-900 md:pb-0 dark:bg-slate-950 dark:text-slate-100">
                <RoleSwitcher />
                <WelcomeHeader user={user} />
                <WelcomeHero stats={stats} />
                <WelcomeServices />
                <FleetCatalogSection
                    cars={cars}
                    onSelectCar={openBookingModal}
                />
                <BookingLookupSection
                    lookupCode={lookupCode}
                    lookedUpBooking={lookedUpBooking}
                />
                <WelcomeContactFooter />
                <WelcomeMobileNav />
            </div>

            {bookingModalCar && (
                <PublicBookingModal
                    key={bookingModalCar.id}
                    initialCar={bookingModalCar}
                    cars={cars}
                    onClose={() => setBookingModalCar(null)}
                />
            )}
        </>
    );
}
