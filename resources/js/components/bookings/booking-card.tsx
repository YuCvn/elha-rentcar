import { Calendar, ExternalLink, MapPin, Phone, User } from 'lucide-react';
import { BookingCardActions } from '@/components/bookings/booking-card-actions';
import { Badge } from '@/components/ui/badge';
import {
    buildWhatsAppUrl,
    formatRupiah,
    getBookingStatusBadge,
    getPaymentStatusBadge,
} from '@/lib/rental-utils';
import { getRoleTheme } from '@/lib/role-theme';
import type { Booking, BookingStatus, PaymentStatus } from '@/types/rental';

interface BookingCardProps {
    booking: Booking;
    userRole: string;
    isReadOnly: boolean;
    onOpenWorkflow: (booking: Booking) => void;
    onAdminConfirm: (bookingId: number) => void;
    onStatusChange: (
        bookingId: number,
        status: BookingStatus | null,
        paymentStatus: PaymentStatus,
    ) => void;
    onDelete: (booking: Booking) => void;
}

export function BookingCard({
    booking,
    userRole,
    isReadOnly,
    onOpenWorkflow,
    onAdminConfirm,
    onStatusChange,
    onDelete,
}: BookingCardProps) {
    const theme = getRoleTheme(userRole);
    const statusBadge = getBookingStatusBadge(booking.status);
    const payBadge = getPaymentStatusBadge(booking.payment_status);
    const waUrl = buildWhatsAppUrl(
        booking.customer_phone,
        `Halo Kak ${booking.customer_name}, kami dari Marketing Elha Rent Car Subang menindaklanjuti pesanan mobil *${booking.car?.name ?? 'Armada Elha'}* (${booking.booking_code}). Mohon kirimkan foto/data KTP, SIM A, KK, konfirmasi jadwal final, serta bukti pembayaran DP/Lunas ya. Terima kasih!`,
    );

    return (
        <div
            className={`rounded-2xl border border-border bg-card p-5 shadow-xs transition ${theme.cardHoverBorder}`}
        >
            <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 md:flex-row md:items-center">
                <div className="flex flex-wrap items-center gap-2.5">
                    <span
                        className={`rounded-lg px-2.5 py-1 font-mono text-sm font-bold ${theme.codePill}`}
                    >
                        {booking.booking_code}
                    </span>
                    <Badge variant="outline" className={statusBadge.className}>
                        {statusBadge.label}
                    </Badge>
                    <Badge variant="outline" className={payBadge.className}>
                        {payBadge.label}
                    </Badge>
                    <Badge variant="outline">
                        {booking.with_driver ? 'Dengan Sopir' : 'Lepas Kunci'}
                    </Badge>
                    {booking.with_driver && (
                        <Badge
                            variant="outline"
                            className={
                                booking.driver
                                    ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                                    : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                            }
                        >
                            {booking.driver
                                ? `Sopir: ${booking.driver.name}`
                                : 'Sopir Belum Ditugaskan'}
                        </Badge>
                    )}
                    {booking.is_locked && (
                        <Badge
                            variant="outline"
                            className="border-purple-500/50 bg-purple-500/10 text-purple-700 dark:text-purple-300"
                        >
                            Terkunci
                        </Badge>
                    )}
                    {booking.user && (
                        <span className="text-xs text-muted-foreground">
                            Staf: <strong>{booking.user.name}</strong>
                        </span>
                    )}
                </div>

                <div className="text-left md:text-right">
                    <span className="text-xs text-muted-foreground">
                        Total Tagihan ({booking.total_days} hari •{' '}
                        {booking.payment_method.toUpperCase()})
                    </span>
                    <p className={`text-xl font-extrabold ${theme.accentText}`}>
                        {formatRupiah(booking.total_price)}
                    </p>
                </div>
            </div>

            <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div>
                    <p className="text-xs text-muted-foreground">Penyewa</p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-semibold">
                        <User className="size-3.5 text-muted-foreground" />
                        {booking.customer_name}
                    </p>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Phone className="size-3" />
                        {booking.customer_phone}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                        {booking.customer_address || 'Alamat belum diisi'}
                    </p>
                </div>

                <div>
                    <p className="text-xs text-muted-foreground">
                        Unit Kendaraan
                    </p>
                    <p className={`mt-0.5 font-semibold ${theme.accentText}`}>
                        {booking.car?.name ?? '-'}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">
                        {booking.car?.license_plate ?? ''}
                    </p>
                </div>

                <div>
                    <p className="text-xs text-muted-foreground">
                        Jadwal & Lokasi
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 font-semibold">
                        <Calendar className="size-3.5 text-muted-foreground" />
                        {booking.start_date} → {booking.end_date} (
                        {booking.total_days} Hr)
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                        <MapPin className="size-3.5 shrink-0 text-muted-foreground" />
                        <span className="truncate">
                            {booking.pickup_location}
                        </span>
                    </p>
                </div>

                <div>
                    <p className="text-xs text-muted-foreground">Dokumen</p>
                    {booking.customer_ktp_number ? (
                        <div className="mt-0.5 space-y-0.5 text-xs">
                            <p>
                                <strong>KTP:</strong>{' '}
                                {booking.customer_ktp_number}
                            </p>
                            <p>
                                <strong>SIM A:</strong>{' '}
                                {booking.customer_sim_number || '-'}
                            </p>
                            <p>
                                <strong>KK:</strong>{' '}
                                {booking.customer_kk_number || '-'}
                            </p>
                        </div>
                    ) : (
                        <p className="mt-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                            Belum diverifikasi
                        </p>
                    )}
                </div>
            </div>

            {(booking.marketing_notes ||
                booking.payment_proof_url ||
                booking.ktp_photo_url) && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/30 px-3.5 py-2 text-xs">
                    <span className="text-muted-foreground">
                        <strong>Catatan Marketing:</strong>{' '}
                        {booking.marketing_notes || '-'}
                    </span>
                    <div className="flex flex-wrap gap-2">
                        {booking.payment_proof_url && (
                            <a
                                href={`/bookings/${booking.id}/documents/payment_proof`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                            >
                                <ExternalLink className="size-3" />
                                <span>Bukti Transaksi</span>
                            </a>
                        )}
                        {booking.ktp_photo_url && (
                            <a
                                href={`/bookings/${booking.id}/documents/ktp`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline dark:text-blue-400"
                            >
                                <ExternalLink className="size-3" />
                                <span>Foto KTP</span>
                            </a>
                        )}
                    </div>
                </div>
            )}

            <BookingCardActions
                booking={booking}
                userRole={userRole}
                isReadOnly={isReadOnly}
                waUrl={waUrl}
                onOpenWorkflow={onOpenWorkflow}
                onAdminConfirm={onAdminConfirm}
                onStatusChange={onStatusChange}
                onDelete={onDelete}
            />
        </div>
    );
}
