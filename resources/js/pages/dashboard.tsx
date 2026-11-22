import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { BookingWorkflowModal } from '@/components/booking-workflow-modal';
import { AdminDashboardSection } from '@/components/dashboard/admin-dashboard-section';
import { DashboardHeader } from '@/components/dashboard/dashboard-header';
import { FleetStatusSidebar } from '@/components/dashboard/fleet-status-sidebar';
import { MarketingDashboardSection } from '@/components/dashboard/marketing-dashboard-section';
import { OwnerDashboardSection } from '@/components/dashboard/owner-dashboard-section';
import { RecentTransactionsPanel } from '@/components/dashboard/recent-transactions-panel';
import { dashboard } from '@/routes';
import type { Booking, Car, DashboardStats } from '@/types/rental';

interface DashboardProps {
    userRole?: string;
    stats: DashboardStats;
    recentBookings: Booking[];
    pendingLeads: Booking[];
    waitingAdminBookings?: Booking[];
    topCars: Car[];
    cars: Car[];
}

export default function Dashboard({
    userRole = 'admin',
    stats,
    recentBookings,
    pendingLeads,
    waitingAdminBookings = [],
    topCars,
    cars,
}: DashboardProps) {
    const [activeBookingModal, setActiveBookingModal] =
        useState<Booking | null>(null);
    const [exportMonth, setExportMonth] = useState<string>('all');
    const [exportYear, setExportYear] = useState<string>(
        String(new Date().getFullYear()),
    );
    const [exportTemplate, setExportTemplate] = useState<
        'detailed' | 'financial'
    >('detailed');
    const [exportFormat, setExportFormat] = useState<
        'xlsx' | 'excel' | 'standard'
    >('xlsx');

    const handleQuickAdminConfirm = (bookingId: number) => {
        if (userRole === 'owner') {
            toast.error('Akses Anda hanya untuk melihat data.', {
                duration: 1500,
            });
            return;
        }

        router.patch(
            `/bookings/${bookingId}/admin-confirm`,
            {},
            { preserveScroll: true },
        );
    };

    const handleQuickStatus = (
        bookingId: number,
        status: string,
        paymentStatus: string,
    ) => {
        if (userRole === 'owner') {
            toast.error('Akses Anda hanya untuk melihat data.', {
                duration: 1500,
            });
            return;
        }

        if (status === 'ongoing' && paymentStatus !== 'paid') {
            toast.warning(
                'Pelunasan harus diselesaikan sebelum unit dijalankan.',
                { duration: 2000 },
            );
            return;
        }

        router.patch(
            `/bookings/${bookingId}/status`,
            {
                status,
                payment_status: paymentStatus,
            },
            { preserveScroll: true },
        );
    };

    return (
        <>
            <Head title="Dashboard" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <DashboardHeader
                    userRole={userRole}
                    exportMonth={exportMonth}
                    exportYear={exportYear}
                    exportTemplate={exportTemplate}
                    exportFormat={exportFormat}
                />

                {userRole === 'marketing' && (
                    <MarketingDashboardSection
                        pendingLeads={pendingLeads}
                        waitingAdminBookings={waitingAdminBookings}
                        onOpenBookingModal={setActiveBookingModal}
                    />
                )}

                {userRole === 'admin' && (
                    <AdminDashboardSection
                        stats={stats}
                        waitingAdminBookings={waitingAdminBookings}
                        onOpenBookingModal={setActiveBookingModal}
                        onQuickAdminConfirm={handleQuickAdminConfirm}
                    />
                )}

                {userRole === 'owner' && (
                    <OwnerDashboardSection
                        stats={stats}
                        exportMonth={exportMonth}
                        exportYear={exportYear}
                        exportTemplate={exportTemplate}
                        exportFormat={exportFormat}
                        onExportMonthChange={setExportMonth}
                        onExportYearChange={setExportYear}
                        onExportTemplateChange={setExportTemplate}
                        onExportFormatChange={setExportFormat}
                    />
                )}

                <div className="grid gap-6 lg:grid-cols-12">
                    <RecentTransactionsPanel
                        recentBookings={recentBookings}
                        userRole={userRole}
                        onOpenBookingModal={setActiveBookingModal}
                        onQuickAdminConfirm={handleQuickAdminConfirm}
                        onQuickStatus={handleQuickStatus}
                    />
                    <FleetStatusSidebar
                        userRole={userRole}
                        topCars={topCars}
                        cars={cars}
                    />
                </div>
            </div>

            {activeBookingModal && (
                <BookingWorkflowModal
                    key={activeBookingModal.id}
                    booking={activeBookingModal}
                    userRole={userRole}
                    cars={cars}
                    onClose={() => setActiveBookingModal(null)}
                />
            )}
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dashboard',
            href: dashboard(),
        },
    ],
};
