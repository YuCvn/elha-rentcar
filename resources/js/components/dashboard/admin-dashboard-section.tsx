import {
    CarFront,
    CheckCircle2,
    KeyRound,
    ShieldCheck,
    Wrench,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatRupiah, getPaymentStatusBadge } from '@/lib/rental-utils';
import { getRoleTheme } from '@/lib/role-theme';
import type { Booking, DashboardStats } from '@/types/rental';

interface AdminDashboardSectionProps {
    stats: DashboardStats;
    waitingAdminBookings: Booking[];
    onOpenBookingModal: (booking: Booking) => void;
    onQuickAdminConfirm: (bookingId: number) => void;
}

export function AdminDashboardSection({
    stats,
    waitingAdminBookings,
    onOpenBookingModal,
    onQuickAdminConfirm,
}: AdminDashboardSectionProps) {
    const theme = getRoleTheme('admin');

    return (
        <>
            {/* Kartu Statistik Operasional Admin */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-blue-500/30 bg-blue-500/5 p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold tracking-wider text-blue-700 uppercase dark:text-blue-300">
                            Menunggu Konfirmasi
                        </span>
                        <ShieldCheck className="size-5 text-blue-600" />
                    </div>
                    <p className="mt-3 text-2xl font-extrabold text-blue-700 dark:text-blue-300">
                        {waitingAdminBookings.length} Pesanan
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Sudah diverifikasi Marketing
                    </p>
                </div>

                <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted-foreground">
                            Unit Tersedia
                        </span>
                        <CarFront className="size-5 text-emerald-600" />
                    </div>
                    <p className="mt-3 text-2xl font-bold">
                        {stats.available_cars} / {stats.total_cars} Unit
                    </p>
                    <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
                        Siap jalan hari ini
                    </p>
                </div>

                <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted-foreground">
                            Sedang Disewa
                        </span>
                        <KeyRound className="size-5 text-blue-600" />
                    </div>
                    <p className="mt-3 text-2xl font-bold">
                        {stats.rented_cars} Unit
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Sedang digunakan penyewa
                    </p>
                </div>

                <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted-foreground">
                            Perawatan
                        </span>
                        <Wrench className="size-5 text-amber-600" />
                    </div>
                    <p className="mt-3 text-2xl font-bold">
                        {stats.maintenance_cars} Unit
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Servis berkala
                    </p>
                </div>
            </div>

            {/* Antrean Konfirmasi Admin */}
            <div className="rounded-2xl border-2 border-blue-500/30 bg-card shadow-xs">
                <div className="flex flex-col justify-between gap-2 border-b border-border bg-blue-500/5 p-5 sm:flex-row sm:items-center">
                    <div>
                        <h2 className="text-base font-bold">
                            Antrean Konfirmasi ({waitingAdminBookings.length})
                        </h2>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                            Pesanan yang sudah diverifikasi Marketing.
                        </p>
                    </div>
                </div>

                {waitingAdminBookings.length === 0 ? (
                    <div className="p-8 text-center text-sm text-muted-foreground">
                        Tidak ada pesanan yang menunggu konfirmasi saat ini.
                    </div>
                ) : (
                    <div className="divide-y divide-border">
                        {waitingAdminBookings.map((booking) => (
                            <div
                                key={booking.id}
                                className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center"
                            >
                                <div className="space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-mono text-xs font-bold text-blue-600">
                                            {booking.booking_code}
                                        </span>
                                        <span className="text-base font-bold">
                                            {booking.customer_name}
                                        </span>
                                        <Badge
                                            variant="outline"
                                            className={
                                                getPaymentStatusBadge(
                                                    booking.payment_status,
                                                ).className
                                            }
                                        >
                                            {
                                                getPaymentStatusBadge(
                                                    booking.payment_status,
                                                ).label
                                            }
                                        </Badge>
                                    </div>

                                    <p className="text-sm font-semibold text-blue-600 dark:text-blue-400">
                                        Unit: {booking.car?.name} (
                                        {booking.car?.license_plate}) • Final:{' '}
                                        {booking.start_date} s/d{' '}
                                        {booking.end_date} ({booking.total_days}{' '}
                                        Hari)
                                    </p>

                                    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                                        <span>
                                            <strong>KTP:</strong>{' '}
                                            {booking.customer_ktp_number || '-'}
                                        </span>
                                        <span>
                                            <strong>SIM A:</strong>{' '}
                                            {booking.customer_sim_number || '-'}
                                        </span>
                                        <span>
                                            <strong>KK:</strong>{' '}
                                            {booking.customer_kk_number || '-'}
                                        </span>
                                        <span>
                                            <strong>Alamat:</strong>{' '}
                                            {booking.customer_address || '-'}
                                        </span>
                                    </div>

                                    {booking.marketing_notes && (
                                        <p className="rounded-lg bg-amber-500/10 px-3 py-1.5 text-xs text-amber-800 dark:text-amber-300">
                                            <strong>Laporan Marketing:</strong>{' '}
                                            {booking.marketing_notes}
                                        </p>
                                    )}
                                </div>

                                <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center lg:items-center">
                                    <div className="min-w-[125px] text-left sm:text-right">
                                        <span className="block text-[11px] text-muted-foreground">
                                            Total Tagihan Final
                                        </span>
                                        <span className="text-base font-extrabold text-emerald-600">
                                            {formatRupiah(booking.total_price)}
                                        </span>
                                    </div>

                                    <div className="flex min-w-[220px] flex-col gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() =>
                                                onOpenBookingModal(booking)
                                            }
                                            className={`w-full justify-center ${theme.outlineButton}`}
                                        >
                                            Lihat Dokumen
                                        </Button>

                                        <Button
                                            size="sm"
                                            onClick={() =>
                                                onQuickAdminConfirm(booking.id)
                                            }
                                            className={`w-full justify-center gap-1.5 ${theme.primaryButton}`}
                                        >
                                            <CheckCircle2 className="size-4" />
                                            <span>Konfirmasi</span>
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </>
    );
}
