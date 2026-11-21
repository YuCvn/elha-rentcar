import {
    ExternalLink,
    FileCheck2,
    MapPin,
    MessageCircle,
    Phone,
    Printer,
    User,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getRoleTheme } from '@/lib/role-theme';
import type { Booking } from '@/types/rental';

interface WorkflowCustomerBannerProps {
    booking: Booking;
    userRole?: string;
    isLocked: boolean;
    isOwnerRole: boolean;
    isDifferentMarketing: boolean;
    waUrl: string;
}

export function WorkflowCustomerBanner({
    booking,
    userRole = 'admin',
    isLocked,
    isOwnerRole,
    isDifferentMarketing,
    waUrl,
}: WorkflowCustomerBannerProps) {
    const theme = getRoleTheme(userRole);

    return (
        <>
            {isLocked && (
                <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-800 dark:text-rose-300">
                    <strong>Transaksi Terkunci:</strong> Pesanan sudah
                    dikonfirmasi dan lunas sehingga tidak dapat diubah.
                </div>
            )}
            {!isLocked && isOwnerRole && (
                <div className="mt-4 rounded-xl border border-purple-500/40 bg-purple-500/10 p-3 text-xs text-purple-800 dark:text-purple-300">
                    <strong>Mode Baca:</strong> Akun Owner hanya dapat melihat
                    rincian transaksi.
                </div>
            )}
            {!isLocked && isDifferentMarketing && (
                <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                    <strong>Akses Terbatas:</strong> Transaksi ini ditangani
                    oleh staf lain.
                </div>
            )}

            <div className="mt-4 flex flex-col justify-between gap-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 sm:flex-row sm:items-center">
                <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                        <User className="size-4 text-emerald-600" />
                        <span>Penyewa: {booking.customer_name}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                        <Phone className="size-3.5" />
                        <span>No. WhatsApp: {booking.customer_phone}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                        <MapPin className="size-3.5" />
                        <span>
                            Alamat: {booking.customer_address || 'Belum diisi'}
                        </span>
                    </div>
                    {booking.notes && (
                        <p className="text-amber-700 dark:text-amber-400">
                            Catatan: &ldquo;{booking.notes}&rdquo;
                        </p>
                    )}
                </div>

                <Button
                    asChild
                    className="shrink-0 gap-2 bg-emerald-600 text-white hover:bg-emerald-500"
                >
                    <a href={waUrl} target="_blank" rel="noreferrer">
                        <MessageCircle className="size-4" />
                        <span>WhatsApp Penyewa</span>
                    </a>
                </Button>
            </div>

            {/* Existing Uploaded Documents Preview (Visible to Admin, Owner, and Marketing) */}
            {(booking.ktp_photo_url ||
                booking.sim_photo_url ||
                booking.kk_photo_url ||
                booking.payment_proof_url) && (
                <div className={`mt-4 rounded-xl border p-4 ${theme.softBox}`}>
                    <h4
                        className={`mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wider uppercase ${theme.strongText}`}
                    >
                        <FileCheck2 className="size-4" />
                        Lampiran Dokumen & Screenshot Bukti Transaksi
                    </h4>
                    <div className="flex flex-wrap gap-2">
                        {booking.ktp_photo_url && (
                            <a
                                href={`/bookings/${booking.id}/documents/ktp`}
                                target="_blank"
                                rel="noreferrer"
                                className={`inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium ${theme.outlineButton}`}
                            >
                                <ExternalLink className="size-3.5" />
                                <span>Lihat Foto KTP</span>
                            </a>
                        )}
                        {booking.sim_photo_url && (
                            <a
                                href={`/bookings/${booking.id}/documents/sim`}
                                target="_blank"
                                rel="noreferrer"
                                className={`inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium ${theme.outlineButton}`}
                            >
                                <ExternalLink className="size-3.5" />
                                <span>Lihat Foto SIM A</span>
                            </a>
                        )}
                        {booking.kk_photo_url && (
                            <a
                                href={`/bookings/${booking.id}/documents/kk`}
                                target="_blank"
                                rel="noreferrer"
                                className={`inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium ${theme.outlineButton}`}
                            >
                                <ExternalLink className="size-3.5" />
                                <span>Lihat Foto KK</span>
                            </a>
                        )}
                        {booking.payment_proof_url && (
                            <a
                                href={`/bookings/${booking.id}/documents/payment_proof`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                            >
                                <ExternalLink className="size-3.5" />
                                <span>Lihat Screenshot Bukti Transaksi</span>
                            </a>
                        )}
                    </div>
                </div>
            )}

            {/* Cetak Dokumen Resmi: Invoice, Kwitansi & Surat Perjanjian Sewa / BAST */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 p-3.5 text-xs">
                <span className="flex items-center gap-1.5 font-bold text-foreground">
                    <Printer className="size-3.5 text-muted-foreground" />
                    <span>Cetak Dokumen Resmi (PDF):</span>
                </span>
                <div className="flex flex-wrap gap-2">
                    <a
                        href={`/bookings/${booking.id}/print/invoice`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 font-semibold text-foreground hover:bg-muted"
                    >
                        <Printer className="size-3" />
                        <span>Invoice Tagihan</span>
                    </a>
                    <a
                        href={`/bookings/${booking.id}/print/receipt`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 font-semibold text-foreground hover:bg-muted"
                    >
                        <Printer className="size-3" />
                        <span>Kwitansi DP / Lunas</span>
                    </a>
                    <a
                        href={`/bookings/${booking.id}/print/agreement`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2.5 py-1.5 font-semibold text-foreground hover:bg-muted"
                    >
                        <Printer className="size-3" />
                        <span>Perjanjian Sewa &amp; BAST</span>
                    </a>
                </div>
            </div>
        </>
    );
}
