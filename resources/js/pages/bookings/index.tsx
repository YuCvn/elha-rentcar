import { Head, router, usePage } from '@inertiajs/react';
import { CalendarX2, Plus, RotateCcw, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { BookingWorkflowModal } from '@/components/booking-workflow-modal';
import { BookingCard } from '@/components/bookings/booking-card';
import {
    type BookingsStats,
    BookingStatusTabs,
} from '@/components/bookings/booking-status-tabs';
import { CreateBookingModal } from '@/components/bookings/create-booking-modal';
import { Button } from '@/components/ui/button';
import { ConfirmActionDialog } from '@/components/ui/confirm-action-dialog';
import { Input } from '@/components/ui/input';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { useSyncedSearch } from '@/hooks/use-synced-search';
import { getRoleTheme } from '@/lib/role-theme';
import type {
    Booking,
    BookingStatus,
    Car,
    Driver,
    PaginationMeta,
    PaymentStatus,
} from '@/types/rental';

interface BookingsPageProps {
    userRole?: string;
    isReadOnly?: boolean;
    currentUserId?: number;
    bookings: Booking[];
    pagination?: PaginationMeta;
    cars: Car[];
    drivers?: Driver[];
    stats: BookingsStats;
    filters?: {
        search?: string;
        status?: string;
    };
}

export default function BookingsIndex({
    userRole = 'admin',
    isReadOnly = false,
    currentUserId,
    bookings,
    pagination,
    cars,
    drivers = [],
    stats,
    filters,
}: BookingsPageProps) {
    const page = usePage();
    const { initialCarId, initialStartDate } = useMemo(() => {
        const query = page.url.split('?')[1] ?? '';
        const params = new URLSearchParams(query);
        const rawCarId = params.get('car_id');
        const parsed = rawCarId ? Number(rawCarId) : NaN;
        const rawStartDate = params.get('start_date');
        const validDate =
            rawStartDate && /^\d{4}-\d{2}-\d{2}$/.test(rawStartDate)
                ? rawStartDate
                : null;
        return {
            initialCarId: Number.isFinite(parsed) && parsed > 0 ? parsed : null,
            initialStartDate: validDate,
        };
    }, [page.url]);

    const theme = getRoleTheme(userRole);
    const [search, setSearch] = useState(filters?.search ?? '');
    const statusFilter = filters?.status ?? 'all';
    const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const { markSearchVisitStart, markSearchVisitFinish } = useSyncedSearch(
        setSearch,
        searchTimeoutRef,
    );
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(() =>
        Boolean(initialCarId && userRole !== 'owner' && !isReadOnly),
    );
    const [activeWorkflowBooking, setActiveWorkflowBooking] =
        useState<Booking | null>(null);
    const [pendingDeleteBooking, setPendingDeleteBooking] =
        useState<Booking | null>(null);

    useEffect(() => {
        return () => {
            if (searchTimeoutRef.current !== null) {
                clearTimeout(searchTimeoutRef.current);
            }
        };
    }, []);

    const navigateWithFilters = (nextSearch: string, nextStatus: string) => {
        const params: Record<string, string> = {};
        if (nextSearch.trim() !== '') {
            params.search = nextSearch.trim();
        }
        if (nextStatus !== 'all') {
            params.status = nextStatus;
        }

        markSearchVisitStart();
        router.get('/bookings', params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            onFinish: markSearchVisitFinish,
        });
    };

    const handleSearchChange = (value: string) => {
        setSearch(value);
        if (searchTimeoutRef.current !== null) {
            clearTimeout(searchTimeoutRef.current);
        }
        searchTimeoutRef.current = setTimeout(() => {
            navigateWithFilters(value, statusFilter);
        }, 300);
    };

    const handleStatusFilterChange = (nextStatus: string) => {
        if (searchTimeoutRef.current !== null) {
            clearTimeout(searchTimeoutRef.current);
        }
        navigateWithFilters(search, nextStatus);
    };

    const handleStatusChange = (
        bookingId: number,
        status: BookingStatus | null,
        paymentStatus: PaymentStatus,
    ) => {
        if (userRole === 'owner') {
            toast.error('Akses Anda hanya untuk melihat data.', {
                duration: 1500,
            });
            return;
        }

        const payload: Record<string, string> = {
            payment_status: paymentStatus,
        };
        if (status !== null) {
            payload.status = status;
        }

        router.patch(`/bookings/${bookingId}/status`, payload, {
            preserveScroll: true,
        });
    };

    const handleAdminConfirm = (bookingId: number) => {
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

    const handleDelete = (booking: Booking) => {
        if (userRole === 'owner') {
            toast.error('Akses Anda hanya untuk melihat data.', {
                duration: 1500,
            });
            return;
        }

        setPendingDeleteBooking(booking);
    };

    const confirmDeleteBooking = () => {
        if (!pendingDeleteBooking) return;
        router.delete(`/bookings/${pendingDeleteBooking.id}`, {
            preserveScroll: true,
            onFinish: () => setPendingDeleteBooking(null),
        });
    };

    return (
        <>
            <Head title="Daftar Transaksi" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">
                            {userRole === 'admin'
                                ? 'Daftar Pesanan'
                                : 'Daftar Transaksi'}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {userRole === 'marketing'
                                ? 'Kelola transaksi Anda dan pesanan baru yang belum ditangani.'
                                : userRole === 'owner'
                                  ? 'Pantau seluruh riwayat transaksi penyewaan kendaraan.'
                                  : 'Konfirmasi pesanan, verifikasi dokumen, dan atur serah terima unit.'}
                        </p>
                    </div>
                    {userRole !== 'owner' && !isReadOnly && (
                        <Button
                            onClick={() => setIsCreateModalOpen(true)}
                            className={`gap-1.5 ${theme.primaryButton}`}
                        >
                            <Plus className="size-4" />
                            <span>
                                {userRole === 'marketing'
                                    ? 'Transaksi Baru'
                                    : 'Input Pesanan'}
                            </span>
                        </Button>
                    )}
                </div>

                <BookingStatusTabs
                    stats={stats}
                    statusFilter={statusFilter}
                    userRole={userRole}
                    onChangeStatusFilter={handleStatusFilterChange}
                />

                {/* Search Box */}
                <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        aria-label="Cari transaksi"
                        value={search}
                        onChange={(e) => handleSearchChange(e.target.value)}
                        placeholder="Cari kode booking, nama penyewa, nomor WA, atau mobil..."
                        className="pl-9"
                    />
                </div>

                {/* Bookings List */}
                {bookings.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-10 text-center">
                        <CalendarX2 className="mb-3 size-10 text-muted-foreground" />
                        <h3 className="text-base font-bold text-foreground">
                            Tidak Ada Transaksi Ditemukan
                        </h3>
                        <p className="mt-1 max-w-md text-xs text-muted-foreground">
                            {search !== '' || statusFilter !== 'all'
                                ? 'Tidak ada pesanan yang cocok dengan filter status atau kata kunci pencarian Anda.'
                                : 'Belum ada transaksi penyewaan kendaraan yang tercatat saat ini.'}
                        </p>
                        {(search !== '' || statusFilter !== 'all') && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    setSearch('');
                                    navigateWithFilters('', 'all');
                                }}
                                className="mt-4 gap-1.5"
                            >
                                <RotateCcw className="size-3.5" />
                                <span>Reset Filter</span>
                            </Button>
                        )}
                    </div>
                ) : (
                    <div className="space-y-4">
                        {bookings.map((booking) => (
                            <BookingCard
                                key={booking.id}
                                booking={booking}
                                userRole={userRole}
                                isReadOnly={isReadOnly}
                                onOpenWorkflow={setActiveWorkflowBooking}
                                onAdminConfirm={handleAdminConfirm}
                                onStatusChange={handleStatusChange}
                                onDelete={handleDelete}
                            />
                        ))}
                    </div>
                )}

                <PaginationBar pagination={pagination} label="transaksi" />
            </div>

            <ConfirmActionDialog
                open={pendingDeleteBooking !== null}
                title="Hapus Transaksi Pesanan"
                description={
                    pendingDeleteBooking
                        ? `Apakah Anda yakin ingin menghapus pesanan ${pendingDeleteBooking.booking_code} atas nama ${pendingDeleteBooking.customer_name}?`
                        : ''
                }
                onConfirm={confirmDeleteBooking}
                onClose={() => setPendingDeleteBooking(null)}
            />

            {activeWorkflowBooking && (
                <BookingWorkflowModal
                    key={activeWorkflowBooking.id}
                    booking={activeWorkflowBooking}
                    userRole={userRole}
                    isReadOnly={isReadOnly}
                    currentUserId={currentUserId}
                    cars={cars}
                    drivers={drivers}
                    onClose={() => setActiveWorkflowBooking(null)}
                />
            )}

            {isCreateModalOpen && (
                <CreateBookingModal
                    cars={cars}
                    initialCarId={initialCarId}
                    initialStartDate={initialStartDate}
                    userRole={userRole}
                    onClose={() => setIsCreateModalOpen(false)}
                />
            )}
        </>
    );
}

BookingsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Pesanan & Booking',
            href: '/bookings',
        },
    ],
};
