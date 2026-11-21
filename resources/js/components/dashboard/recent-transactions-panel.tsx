import { Link } from '@inertiajs/react';
import { CheckCircle2, PlayCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    formatRupiah,
    getBookingStatusBadge,
    getPaymentStatusBadge,
} from '@/lib/rental-utils';
import { getRoleTheme } from '@/lib/role-theme';
import type { Booking } from '@/types/rental';

interface TransactionActionButtonsProps {
    booking: Booking;
    userRole: string;
    compact?: boolean;
    onOpenBookingModal: (booking: Booking) => void;
    onQuickAdminConfirm: (bookingId: number) => void;
    onQuickStatus: (
        bookingId: number,
        status: string,
        paymentStatus: string,
    ) => void;
}

function TransactionActionButtons({
    booking,
    userRole,
    compact = false,
    onOpenBookingModal,
    onQuickAdminConfirm,
    onQuickStatus,
}: TransactionActionButtonsProps) {
    const heightClass = compact ? 'h-7' : 'h-8';
    const jalanPadding = compact ? 'px-2' : 'px-2.5';
    const theme = getRoleTheme(userRole);

    return (
        <>
            <Button
                size="sm"
                variant="outline"
                className={`${heightClass} px-2.5 text-xs ${theme.outlineButton}`}
                onClick={() => onOpenBookingModal(booking)}
            >
                {userRole === 'marketing' ? 'Verifikasi' : 'Detail'}
            </Button>

            {/* Tombol aksi Admin (Owner dan Marketing tidak melihat tombol ini) */}
            {userRole === 'admin' && booking.status === 'waiting_admin' && (
                <Button
                    size="sm"
                    className={`${heightClass} gap-1 bg-blue-600 px-2.5 text-xs text-white hover:bg-blue-500`}
                    onClick={() => onQuickAdminConfirm(booking.id)}
                >
                    <CheckCircle2 className="size-3.5" />
                    <span>Konfirmasi</span>
                </Button>
            )}

            {userRole === 'admin' && booking.status === 'confirmed' && (
                <Button
                    size="sm"
                    variant="outline"
                    className={`${heightClass} gap-1 ${jalanPadding} text-xs text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40`}
                    onClick={() =>
                        onQuickStatus(
                            booking.id,
                            'ongoing',
                            booking.payment_status,
                        )
                    }
                >
                    <PlayCircle className="size-3.5" />
                    <span>Jalan</span>
                </Button>
            )}
        </>
    );
}

interface RecentTransactionsPanelProps {
    recentBookings: Booking[];
    userRole: string;
    onOpenBookingModal: (booking: Booking) => void;
    onQuickAdminConfirm: (bookingId: number) => void;
    onQuickStatus: (
        bookingId: number,
        status: string,
        paymentStatus: string,
    ) => void;
}

export function RecentTransactionsPanel({
    recentBookings,
    userRole,
    onOpenBookingModal,
    onQuickAdminConfirm,
    onQuickStatus,
}: RecentTransactionsPanelProps) {
    const theme = getRoleTheme(userRole);

    return (
        <div className="rounded-2xl border border-border/80 bg-card shadow-xs lg:col-span-8">
            <div className="flex items-center justify-between border-b border-border p-4 sm:p-5">
                <div>
                    <h2 className="text-base font-bold">Daftar Transaksi</h2>
                </div>
                <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className={theme.outlineButton}
                >
                    <Link href="/bookings">Lihat Semua</Link>
                </Button>
            </div>

            {/* Tampilan Khusus Mobile / Layar Responsif (Card View) */}
            <div className="divide-y divide-border md:hidden">
                {recentBookings.length === 0 ? (
                    <div className="p-6 text-center text-xs text-muted-foreground">
                        Belum ada data transaksi.
                    </div>
                ) : (
                    recentBookings.map((booking) => {
                        const bBadge = getBookingStatusBadge(booking.status);
                        const pBadge = getPaymentStatusBadge(
                            booking.payment_status,
                        );

                        return (
                            <div key={booking.id} className="space-y-3 p-4">
                                {/* Header Card: Kode Booking & Status Badges */}
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                    <span
                                        className={`font-mono text-xs font-bold ${theme.accentText}`}
                                    >
                                        {booking.booking_code}
                                    </span>
                                    <div className="flex flex-wrap gap-1">
                                        <Badge
                                            variant="outline"
                                            className={`${bBadge.className} px-1.5 py-0 text-[10px]`}
                                        >
                                            {bBadge.label}
                                        </Badge>
                                        <Badge
                                            variant="outline"
                                            className={`${pBadge.className} px-1.5 py-0 text-[10px]`}
                                        >
                                            {pBadge.label}
                                        </Badge>
                                    </div>
                                </div>

                                {/* Data Pembeli & Mobil */}
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                    <div className="space-y-0.5">
                                        <p className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                            Penyewa
                                        </p>
                                        <p className="truncate font-semibold text-foreground">
                                            {booking.customer_name}
                                        </p>
                                        <p className="text-[11px] text-muted-foreground">
                                            {booking.customer_phone}
                                        </p>
                                    </div>
                                    <div className="space-y-0.5">
                                        <p className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                            Unit & Jadwal
                                        </p>
                                        <p
                                            className={`truncate font-semibold ${theme.accentText}`}
                                        >
                                            {booking.car?.name ?? '-'}
                                        </p>
                                        <p className="truncate text-[11px] text-muted-foreground">
                                            {booking.start_date} (
                                            {booking.total_days} hr)
                                        </p>
                                    </div>
                                </div>

                                {/* Dokumen Verifikasi (KTP, SIM, KK) */}
                                <div className="rounded-xl border border-border/60 bg-muted/30 p-2.5 text-xs">
                                    <p className="mb-1 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                        Data Verifikasi
                                    </p>
                                    {booking.customer_ktp_number ? (
                                        <div className="space-y-0.5 text-[11px]">
                                            <p>
                                                <span className="text-muted-foreground">
                                                    KTP:
                                                </span>{' '}
                                                <span className="font-mono font-semibold">
                                                    {
                                                        booking.customer_ktp_number
                                                    }
                                                </span>
                                            </p>
                                            <p>
                                                <span className="text-muted-foreground">
                                                    SIM A:
                                                </span>{' '}
                                                <span className="font-mono font-semibold">
                                                    {booking.customer_sim_number ||
                                                        '-'}
                                                </span>
                                            </p>
                                            <p>
                                                <span className="text-muted-foreground">
                                                    KK:
                                                </span>{' '}
                                                <span className="font-mono font-semibold">
                                                    {booking.customer_kk_number ||
                                                        '-'}
                                                </span>
                                            </p>
                                        </div>
                                    ) : (
                                        <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                                            Belum diverifikasi
                                        </span>
                                    )}
                                </div>

                                {/* Footer Card: Total Tagihan & Tombol Aksi */}
                                <div className="flex items-center justify-between border-t border-border/50 pt-2.5">
                                    <div>
                                        <span className="text-[10px] text-muted-foreground">
                                            Total Tagihan
                                        </span>
                                        <p className="text-sm font-extrabold text-foreground">
                                            {formatRupiah(booking.total_price)}
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                        <TransactionActionButtons
                                            booking={booking}
                                            userRole={userRole}
                                            onOpenBookingModal={
                                                onOpenBookingModal
                                            }
                                            onQuickAdminConfirm={
                                                onQuickAdminConfirm
                                            }
                                            onQuickStatus={onQuickStatus}
                                        />
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Tampilan Desktop Table (Layar md ke atas) */}
            <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground uppercase">
                        <tr>
                            <th className="px-4 py-3">Kode & Penyewa</th>
                            <th className="px-4 py-3">Armada & Jadwal</th>
                            <th className="px-4 py-3">Dokumen (KTP/SIM/KK)</th>
                            <th className="px-4 py-3">Total & Status</th>
                            <th className="px-4 py-3 text-right">Aksi</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                        {recentBookings.length === 0 ? (
                            <tr>
                                <td
                                    colSpan={5}
                                    className="px-4 py-8 text-center text-xs text-muted-foreground"
                                >
                                    Belum ada data transaksi terbaru.
                                </td>
                            </tr>
                        ) : (
                            recentBookings.map((booking) => {
                                const bBadge = getBookingStatusBadge(
                                    booking.status,
                                );
                                const pBadge = getPaymentStatusBadge(
                                    booking.payment_status,
                                );

                                return (
                                    <tr
                                        key={booking.id}
                                        className="hover:bg-muted/30"
                                    >
                                        <td className="px-4 py-3.5">
                                            <p
                                                className={`font-mono text-xs font-bold ${theme.accentText}`}
                                            >
                                                {booking.booking_code}
                                            </p>
                                            <p className="font-semibold">
                                                {booking.customer_name}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {booking.customer_phone}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <p className="font-medium">
                                                {booking.car?.name ?? '-'}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {booking.start_date} s/d{' '}
                                                {booking.end_date} (
                                                {booking.total_days} hr)
                                            </p>
                                        </td>
                                        <td className="px-4 py-3.5 text-xs">
                                            {booking.customer_ktp_number ? (
                                                <div className="space-y-0.5">
                                                    <p>
                                                        KTP:{' '}
                                                        {
                                                            booking.customer_ktp_number
                                                        }
                                                    </p>
                                                    <p>
                                                        SIM:{' '}
                                                        {booking.customer_sim_number ||
                                                            '-'}
                                                    </p>
                                                    <p>
                                                        KK:{' '}
                                                        {booking.customer_kk_number ||
                                                            '-'}
                                                    </p>
                                                </div>
                                            ) : (
                                                <span className="text-amber-600 dark:text-amber-400">
                                                    Belum diverifikasi
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <p className="font-bold">
                                                {formatRupiah(
                                                    booking.total_price,
                                                )}
                                            </p>
                                            <div className="mt-1 flex flex-wrap gap-1">
                                                <Badge
                                                    variant="outline"
                                                    className={`${bBadge.className} text-[10px]`}
                                                >
                                                    {bBadge.label}
                                                </Badge>
                                                <Badge
                                                    variant="outline"
                                                    className={`${pBadge.className} text-[10px]`}
                                                >
                                                    {pBadge.label}
                                                </Badge>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5 text-right">
                                            <div className="flex justify-end gap-1.5">
                                                <TransactionActionButtons
                                                    booking={booking}
                                                    userRole={userRole}
                                                    compact
                                                    onOpenBookingModal={
                                                        onOpenBookingModal
                                                    }
                                                    onQuickAdminConfirm={
                                                        onQuickAdminConfirm
                                                    }
                                                    onQuickStatus={
                                                        onQuickStatus
                                                    }
                                                />
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
