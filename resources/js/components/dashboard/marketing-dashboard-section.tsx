import {
    BellRing,
    FileCheck2,
    MapPin,
    MessageCircle,
    Phone,
} from 'lucide-react';
import { MarketingWaitingAdminCard } from '@/components/dashboard/marketing-waiting-admin-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { buildWhatsAppUrl, formatRupiah } from '@/lib/rental-utils';
import { getRoleTheme } from '@/lib/role-theme';
import type { Booking } from '@/types/rental';

interface MarketingDashboardSectionProps {
    pendingLeads: Booking[];
    waitingAdminBookings: Booking[];
    onOpenBookingModal: (booking: Booking) => void;
}

export function MarketingDashboardSection({
    pendingLeads,
    waitingAdminBookings,
    onOpenBookingModal,
}: MarketingDashboardSectionProps) {
    const theme = getRoleTheme('marketing');

    return (
        <>
            {/* Banner Notifikasi Pesanan Baru dari Calon Pembeli */}
            <div className={`rounded-2xl p-5 shadow-xs ${theme.bannerCard}`}>
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-start gap-3.5">
                        <div
                            className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${theme.iconBox}`}
                        >
                            <BellRing className="size-6 animate-bounce" />
                        </div>
                        <div>
                            <h2 className="text-lg font-extrabold text-foreground sm:text-xl">
                                {pendingLeads.length > 0
                                    ? `${pendingLeads.length} Pesanan Baru Menunggu Verifikasi`
                                    : 'Tidak Ada Pesanan Baru'}
                            </h2>
                            <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                                Lengkapi dokumen identitas dan bukti pembayaran
                                penyewa.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="rounded-2xl border border-border bg-card shadow-xs">
                <div className="flex items-center justify-between border-b border-border p-5">
                    <div>
                        <h3 className="text-base font-bold">
                            Pesanan Masuk ({pendingLeads.length})
                        </h3>
                        <p className="text-xs text-muted-foreground">
                            Menunggu verifikasi data dan pembayaran.
                        </p>
                    </div>
                </div>

                {pendingLeads.length === 0 ? (
                    <div className="p-8 text-center text-sm text-muted-foreground">
                        Semua pesanan masuk telah diverifikasi.
                    </div>
                ) : (
                    <div className="divide-y divide-border">
                        {pendingLeads.map((lead) => {
                            const waUrl = buildWhatsAppUrl(
                                lead.customer_phone,
                                `Halo Kak ${lead.customer_name}, kami dari Marketing Elha Rent Car Subang.\n\nKami menerima pesanan baru Anda:\n- Kode: ${lead.booking_code}\n- Unit Kendaraan: ${lead.car?.name ?? '-'}\n- Alamat: ${lead.customer_address ?? '-'}\n- Waktu Sewa: ${lead.start_date} s/d ${lead.end_date} (${lead.total_days} hari)\n- Lokasi: ${lead.pickup_location}\n- Estimasi Biaya: ${formatRupiah(lead.total_price)}\n\nMohon kirimkan foto/data *KTP, SIM A, dan KK*, konfirmasi waktu peminjaman final, serta screenshot *Bukti Transaksi (DP/Lunas)* agar pesanan segera kami proses ke Admin. Terima kasih!`,
                            );

                            return (
                                <div
                                    key={lead.id}
                                    className="grid grid-cols-1 items-start gap-4 p-5 transition hover:bg-muted/20 lg:grid-cols-[1fr_auto] lg:items-center"
                                >
                                    <div className="min-w-0 space-y-1.5">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Badge className="bg-orange-500/15 text-orange-800 dark:text-orange-300">
                                                Pesanan Baru
                                            </Badge>
                                            <span
                                                className={`font-mono text-xs font-bold ${theme.accentText}`}
                                            >
                                                {lead.booking_code}
                                            </span>
                                            <span className="text-sm font-bold text-foreground">
                                                {lead.customer_name}
                                            </span>
                                        </div>

                                        <p
                                            className={`text-sm font-semibold ${theme.accentText}`}
                                        >
                                            {lead.car?.name ?? 'Armada Elha'} (
                                            {lead.car?.license_plate}) •{' '}
                                            {lead.with_driver
                                                ? 'Dengan Sopir'
                                                : 'Lepas Kunci'}
                                        </p>

                                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                            <span className="inline-flex items-center gap-1 font-medium text-foreground">
                                                <Phone className="size-3.5 text-emerald-600" />
                                                {lead.customer_phone}
                                            </span>
                                            <span className="inline-flex items-center gap-1">
                                                <MapPin className="size-3.5 text-rose-500" />
                                                {lead.customer_address || '-'}
                                            </span>
                                            <span>
                                                Jadwal:{' '}
                                                <strong>
                                                    {lead.start_date} s/d{' '}
                                                    {lead.end_date}
                                                </strong>{' '}
                                                ({lead.total_days} Hari)
                                            </span>
                                            <span>
                                                Ambil: {lead.pickup_location}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex shrink-0 flex-col gap-4 sm:flex-row sm:items-center lg:w-[410px] lg:justify-end">
                                        <div className="w-32 shrink-0 text-left sm:text-right">
                                            <span className="block text-[11px] font-medium text-muted-foreground">
                                                Estimasi Biaya
                                            </span>
                                            <span className="text-base font-extrabold text-foreground">
                                                {formatRupiah(lead.total_price)}
                                            </span>
                                        </div>

                                        <div className="flex w-full shrink-0 flex-col gap-2 sm:w-56">
                                            <Button
                                                asChild
                                                size="sm"
                                                className="w-full justify-center gap-1.5 bg-emerald-600 font-semibold text-white shadow-xs hover:bg-emerald-500"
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
                                                onClick={() =>
                                                    onOpenBookingModal(lead)
                                                }
                                                className={`w-full justify-center gap-1.5 font-semibold shadow-xs ${theme.primaryButton}`}
                                            >
                                                <FileCheck2 className="size-4 shrink-0" />
                                                <span>Verifikasi</span>
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <MarketingWaitingAdminCard
                waitingAdminBookings={waitingAdminBookings}
                onOpenBookingModal={onOpenBookingModal}
            />
        </>
    );
}
