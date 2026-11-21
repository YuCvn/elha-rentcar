import { FileCheck2, MapPin, MessageCircle, Phone } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    buildWhatsAppUrl,
    formatRupiah,
    getPaymentStatusBadge,
} from '@/lib/rental-utils';
import { getRoleTheme } from '@/lib/role-theme';
import type { Booking } from '@/types/rental';

interface MarketingWaitingAdminCardProps {
    waitingAdminBookings: Booking[];
    onOpenBookingModal: (booking: Booking) => void;
}

export function MarketingWaitingAdminCard({
    waitingAdminBookings,
    onOpenBookingModal,
}: MarketingWaitingAdminCardProps) {
    const theme = getRoleTheme('marketing');

    return (
        <div className="rounded-2xl border border-border bg-card shadow-xs">
            <div className="flex items-center justify-between border-b border-border p-5">
                <div>
                    <h3 className="text-base font-bold">
                        Menunggu Konfirmasi Admin ({waitingAdminBookings.length}
                        )
                    </h3>
                    <p className="text-xs text-muted-foreground">
                        Dokumen dan pembayaran sudah dilengkapi.
                    </p>
                </div>
            </div>
            <div className="divide-y divide-border">
                {waitingAdminBookings.length === 0 ? (
                    <div className="p-6 text-center text-xs text-muted-foreground">
                        Tidak ada pesanan dalam antrean konfirmasi.
                    </div>
                ) : (
                    waitingAdminBookings.map((b) => {
                        const waUrl = buildWhatsAppUrl(
                            b.customer_phone,
                            `Halo Kak ${b.customer_name}, laporan verifikasi data pesanan Anda (${b.booking_code}) sudah kami teruskan ke Admin Elha Rent Car untuk konfirmasi unit. Kami akan mengabari Anda segera. Terima kasih!`,
                        );

                        return (
                            <div
                                key={b.id}
                                className="grid grid-cols-1 items-start gap-4 p-5 transition hover:bg-muted/15 lg:grid-cols-[1fr_auto] lg:items-center"
                            >
                                <div className="space-y-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge className="bg-purple-600/20 text-purple-700 dark:text-purple-300">
                                            Menunggu Konfirmasi
                                        </Badge>
                                        <span
                                            className={`font-mono text-xs font-bold ${theme.accentText}`}
                                        >
                                            {b.booking_code}
                                        </span>
                                        <span className="text-sm font-bold text-foreground">
                                            {b.customer_name}
                                        </span>
                                        <Badge
                                            variant="outline"
                                            className={
                                                getPaymentStatusBadge(
                                                    b.payment_status,
                                                ).className
                                            }
                                        >
                                            {
                                                getPaymentStatusBadge(
                                                    b.payment_status,
                                                ).label
                                            }
                                        </Badge>
                                    </div>

                                    <p
                                        className={`text-sm font-semibold ${theme.accentText}`}
                                    >
                                        Mobil: {b.car?.name ?? 'Armada Elha'} (
                                        {b.car?.license_plate}) —{' '}
                                        {b.with_driver
                                            ? 'Dengan Sopir'
                                            : 'Lepas Kunci'}
                                    </p>

                                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                        <span className="inline-flex items-center gap-1 font-medium text-foreground">
                                            <Phone className="size-3.5 text-emerald-600" />
                                            {b.customer_phone}
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                            <MapPin className="size-3.5 text-rose-500" />
                                            Alamat: {b.customer_address || '-'}
                                        </span>
                                        <span>
                                            Jadwal:{' '}
                                            <strong>
                                                {b.start_date} s/d {b.end_date}
                                            </strong>{' '}
                                            ({b.total_days} Hari)
                                        </span>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 text-xs">
                                        <span className="rounded-md bg-muted px-2 py-0.5 font-medium">
                                            NIK KTP:{' '}
                                            <strong>
                                                {b.customer_ktp_number || '-'}
                                            </strong>
                                        </span>
                                        <span className="rounded-md bg-muted px-2 py-0.5 font-medium">
                                            SIM A:{' '}
                                            <strong>
                                                {b.customer_sim_number || '-'}
                                            </strong>
                                        </span>
                                        <span className="rounded-md bg-muted px-2 py-0.5 font-medium">
                                            KK:{' '}
                                            <strong>
                                                {b.customer_kk_number || '-'}
                                            </strong>
                                        </span>
                                        {b.payment_proof_url ? (
                                            <Badge
                                                variant="outline"
                                                className="border-emerald-500 text-emerald-600"
                                            >
                                                Bukti Terlampir
                                            </Badge>
                                        ) : (
                                            <Badge
                                                variant="outline"
                                                className="border-amber-500 text-amber-600"
                                            >
                                                Belum Upload Bukti
                                            </Badge>
                                        )}
                                    </div>

                                    {b.marketing_notes && (
                                        <p className="rounded-lg bg-amber-500/10 px-3 py-1.5 text-xs text-amber-800 dark:text-amber-300">
                                            <strong>Catatan Marketing:</strong>{' '}
                                            {b.marketing_notes}
                                        </p>
                                    )}
                                </div>

                                <div className="flex shrink-0 flex-col gap-4 sm:flex-row sm:items-center lg:w-[410px] lg:justify-end">
                                    <div className="w-32 shrink-0 text-left sm:text-right">
                                        <span className="block text-[11px] font-medium text-muted-foreground">
                                            Total Tagihan Final
                                        </span>
                                        <span className="text-base font-extrabold text-foreground">
                                            {formatRupiah(b.total_price)}
                                        </span>
                                        {b.payment_status === 'dp' && (
                                            <span className="block text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                                DP Masuk:{' '}
                                                {formatRupiah(
                                                    b.total_price * 0.5,
                                                )}
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex w-full shrink-0 flex-col gap-2 sm:w-56">
                                        <Button
                                            asChild
                                            size="sm"
                                            variant="outline"
                                            className="w-full justify-center gap-1.5 text-emerald-600 shadow-xs hover:text-emerald-500"
                                        >
                                            <a
                                                href={waUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex w-full items-center justify-center gap-1.5"
                                            >
                                                <MessageCircle className="size-4 shrink-0" />
                                                <span>WhatsApp</span>
                                            </a>
                                        </Button>

                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                onOpenBookingModal(b)
                                            }
                                            className={`w-full justify-center gap-1.5 shadow-xs ${theme.outlineButton}`}
                                        >
                                            <FileCheck2 className="size-4 shrink-0" />
                                            <span>Ubah Data</span>
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
}
