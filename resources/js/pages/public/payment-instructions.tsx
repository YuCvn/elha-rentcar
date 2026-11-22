import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Building2,
    Car as CarIcon,
    CheckCircle2,
    Clock,
    Copy,
    CreditCard,
    ExternalLink,
    MessageCircle,
    QrCode,
    ShieldCheck,
    Upload,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import InputError from '@/components/input-error';
import { RoleSwitcher } from '@/components/role-switcher';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    buildWhatsAppUrl,
    formatRupiah,
    getBookingStatusBadge,
    getPaymentStatusBadge,
} from '@/lib/rental-utils';
import type { Booking, PaymentInstructionsConfig } from '@/types/rental';

interface PaymentInstructionsProps {
    booking: Booking;
    paymentConfig: PaymentInstructionsConfig;
}

type PaymentTab = 'transfer_bank' | 'qris' | 'gateway';

function formatCountdown(remainingSeconds: number): string {
    if (remainingSeconds <= 0) {
        return 'Masa hold telah berakhir';
    }
    const hrs = Math.floor(remainingSeconds / 3600);
    const mins = Math.floor((remainingSeconds % 3600) / 60);
    const secs = remainingSeconds % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function PaymentInstructions({
    booking,
    paymentConfig,
}: PaymentInstructionsProps) {
    const initialTab: PaymentTab =
        booking.payment_method === 'qris'
            ? 'qris'
            : booking.payment_method === 'ewallet' &&
                paymentConfig.gateway_configured
              ? 'gateway'
              : 'transfer_bank';

    const [activeTab, setActiveTab] = useState<PaymentTab>(initialTab);
    const [nowMs, setNowMs] = useState<number>(() => Date.now());

    useEffect(() => {
        if (!booking.payment_expires_at || booking.payment_status === 'paid') {
            return;
        }
        const timer = window.setInterval(() => {
            setNowMs(Date.now());
        }, 1000);
        return () => window.clearInterval(timer);
    }, [booking.payment_expires_at, booking.payment_status]);

    const expiresAtMs = booking.payment_expires_at
        ? new Date(booking.payment_expires_at).getTime()
        : null;
    const remainingSeconds =
        expiresAtMs !== null
            ? Math.max(0, Math.floor((expiresAtMs - nowMs) / 1000))
            : null;

    const proofForm = useForm<{
        customer_phone: string;
        payment_method: 'transfer_bank' | 'qris' | 'ewallet';
        payment_proof: File | null;
    }>({
        customer_phone: '',
        payment_method:
            booking.payment_method === 'qris'
                ? 'qris'
                : booking.payment_method === 'ewallet'
                  ? 'ewallet'
                  : 'transfer_bank',
        payment_proof: null,
    });

    const gatewayForm = useForm<{
        customer_phone: string;
        payment_plan: 'dp' | 'full';
    }>({
        customer_phone: '',
        payment_plan: 'dp',
    });

    const copyText = (text: string, label: string) => {
        void navigator.clipboard
            ?.writeText(text)
            .then(() => {
                toast.success(`${label} (${text}) disalin.`);
            })
            .catch(() => {
                toast.info(`Silakan salin manual: ${text}`);
            });
    };

    const handleProofSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        proofForm.post(`/bookings/payment/${booking.booking_code}/proof`, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                proofForm.setData('payment_proof', null);
            },
        });
    };

    const handleGatewayCheckout = (plan: 'dp' | 'full') => {
        gatewayForm.transform((data) => ({
            ...data,
            payment_plan: plan,
        }));
        gatewayForm.post(
            `/bookings/payment/${booking.booking_code}/gateway-checkout`,
            {
                preserveScroll: true,
            },
        );
    };

    const statusBadge = getBookingStatusBadge(booking.status);
    const paymentBadge = getPaymentStatusBadge(booking.payment_status);
    const paidAmount = booking.paid_amount ?? 0;
    const remainingBalance = paymentConfig.remaining_balance;
    const suggestedDp = paymentConfig.suggested_dp_amount;

    const csWaUrl = buildWhatsAppUrl(
        paymentConfig.whatsapp_cs,
        `Halo Tim Elha Rent Car Subang, saya ingin konfirmasi pembayaran pesanan:\nKode Booking: *${booking.booking_code}*\nMobil: ${booking.car?.name ?? '-'}\nJadwal: ${booking.start_date} s/d ${booking.end_date}\nTotal Tagihan: ${formatRupiah(booking.total_price)}`,
    );

    const isPaidOrClosed =
        booking.payment_status === 'paid' ||
        booking.status === 'cancelled' ||
        booking.status === 'completed';

    return (
        <>
            <Head
                title={`Pembayaran ${booking.booking_code} - Elha Rent Car`}
            />

            <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
                <RoleSwitcher />

                <header className="border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
                    <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
                        <div className="flex items-center gap-3">
                            <Button
                                asChild
                                variant="outline"
                                size="sm"
                                className="gap-1.5"
                            >
                                <Link
                                    href={`/?code=${booking.booking_code}#cek-booking`}
                                >
                                    <ArrowLeft className="size-4" />
                                    <span>Beranda</span>
                                </Link>
                            </Button>
                            <div>
                                <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                                    Elha Rent Car Subang
                                </p>
                                <h1 className="text-base font-bold sm:text-lg">
                                    Instruksi Pembayaran Resmi
                                </h1>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Badge
                                variant="outline"
                                className={statusBadge.className}
                            >
                                {statusBadge.label}
                            </Badge>
                            <Badge
                                variant="outline"
                                className={paymentBadge.className}
                            >
                                {paymentBadge.label}
                            </Badge>
                        </div>
                    </div>
                </header>

                <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
                    {/* Ringkasan Pesanan & Batas Waktu */}
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center dark:border-slate-800">
                            <div>
                                <span className="text-xs font-medium text-slate-500">
                                    Kode Booking Resmi
                                </span>
                                <div className="mt-1 flex items-center gap-2">
                                    <span className="font-mono text-2xl font-black tracking-tight text-blue-600 dark:text-blue-400">
                                        {booking.booking_code}
                                    </span>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            copyText(
                                                booking.booking_code,
                                                'Kode Booking',
                                            )
                                        }
                                        className="h-7 gap-1 px-2 text-xs"
                                    >
                                        <Copy className="size-3" />
                                        <span>Salin</span>
                                    </Button>
                                </div>
                            </div>

                            {remainingSeconds !== null &&
                                !isPaidOrClosed &&
                                booking.status === 'pending' && (
                                    <div
                                        className={`flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-xs ${
                                            remainingSeconds === 0
                                                ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                                : 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                                        }`}
                                    >
                                        <Clock className="size-4 shrink-0" />
                                        <div>
                                            <p className="font-bold">
                                                Batas Waktu Hold Unit (
                                                {paymentConfig.hold_minutes}{' '}
                                                menit)
                                            </p>
                                            <p className="font-mono text-sm font-extrabold">
                                                {formatCountdown(
                                                    remainingSeconds,
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                )}
                        </div>

                        <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                            <div>
                                <p className="text-xs text-slate-500">
                                    Penyewa &amp; Kontak
                                </p>
                                <p className="mt-0.5 font-bold">
                                    {booking.customer_name}
                                </p>
                                <p className="font-mono text-xs text-slate-500">
                                    {booking.customer_phone}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-slate-500">
                                    Armada Dipilih
                                </p>
                                <p className="mt-0.5 flex items-center gap-1.5 font-bold">
                                    <CarIcon className="size-4 text-blue-500" />
                                    <span>{booking.car?.name ?? '-'}</span>
                                </p>
                                <p className="font-mono text-xs text-slate-500">
                                    {booking.car?.license_plate ?? ''}{' '}
                                    {booking.with_driver
                                        ? booking.driver_name
                                            ? `• Sopir: ${booking.driver_name}`
                                            : '• Dengan Sopir'
                                        : '• Lepas Kunci'}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-slate-500">
                                    Jadwal Sewa ({booking.total_days} Hari)
                                </p>
                                <p className="mt-0.5 font-bold">
                                    {booking.start_date} s/d {booking.end_date}
                                </p>
                                <p className="text-xs text-slate-500">
                                    Jam {booking.pickup_time ?? '08:00'} –{' '}
                                    {booking.return_time ?? '08:00'} WIB
                                </p>
                            </div>

                            <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-3">
                                <div className="flex justify-between text-xs text-slate-500">
                                    <span>Total Tagihan</span>
                                    <span className="font-bold text-slate-800 dark:text-slate-200">
                                        {formatRupiah(booking.total_price)}
                                    </span>
                                </div>
                                <div className="mt-1 flex justify-between text-xs text-slate-500">
                                    <span>Sudah Masuk</span>
                                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                        {formatRupiah(paidAmount)}
                                    </span>
                                </div>
                                <div className="mt-1.5 flex justify-between border-t border-blue-500/20 pt-1.5 text-sm font-black text-blue-700 dark:text-blue-300">
                                    <span>Sisa Tagihan</span>
                                    <span>
                                        {formatRupiah(remainingBalance)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {booking.payment_status === 'paid' && (
                            <div className="mt-5 flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-800 dark:text-emerald-300">
                                <CheckCircle2 className="size-5 shrink-0" />
                                <div>
                                    <p className="font-bold">
                                        Pembayaran Sudah Lunas Terverifikasi!
                                    </p>
                                    <p className="text-xs">
                                        Terima kasih. Tim kami telah mencatat
                                        pelunasan untuk kode booking{' '}
                                        {booking.booking_code}.
                                    </p>
                                </div>
                            </div>
                        )}
                    </section>

                    {!isPaidOrClosed && (
                        <div className="grid gap-6 lg:grid-cols-12">
                            {/* Kolom Kiri: Metode Transfer Bank / QRIS / Payment Gateway */}
                            <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
                                <div>
                                    <h2 className="text-lg font-bold">
                                        Pilih Kanal Pembayaran
                                    </h2>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        Anda dapat membayar DP minimal{' '}
                                        <strong>
                                            {paymentConfig.dp_percentage}% (
                                            {formatRupiah(suggestedDp)})
                                        </strong>{' '}
                                        untuk mengunci jadwal unit, atau
                                        langsung melunasi{' '}
                                        <strong>
                                            {formatRupiah(remainingBalance)}
                                        </strong>
                                        .
                                    </p>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setActiveTab('transfer_bank')
                                        }
                                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                                            activeTab === 'transfer_bank'
                                                ? 'border-blue-600 bg-blue-600 text-white'
                                                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                                        }`}
                                    >
                                        <Building2 className="size-4" />
                                        <span>Transfer Bank Resmi</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('qris')}
                                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                                            activeTab === 'qris'
                                                ? 'border-blue-600 bg-blue-600 text-white'
                                                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                                        }`}
                                    >
                                        <QrCode className="size-4" />
                                        <span>QRIS Resmi</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('gateway')}
                                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                                            activeTab === 'gateway'
                                                ? 'border-blue-600 bg-blue-600 text-white'
                                                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                                        }`}
                                    >
                                        <CreditCard className="size-4" />
                                        <span>
                                            Pembayaran Instan (VA / E-Wallet)
                                        </span>
                                    </button>
                                </div>

                                {activeTab === 'transfer_bank' && (
                                    <div className="space-y-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-500/20 bg-blue-500/5 p-3 text-xs">
                                            <span>
                                                Nominal Pilihan Transfer:
                                            </span>
                                            <div className="flex flex-wrap gap-2">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        copyText(
                                                            String(suggestedDp),
                                                            'Nominal DP 50%',
                                                        )
                                                    }
                                                    className="h-7 gap-1 text-xs"
                                                >
                                                    <Copy className="size-3" />
                                                    <span>
                                                        Salin DP:{' '}
                                                        {formatRupiah(
                                                            suggestedDp,
                                                        )}
                                                    </span>
                                                </Button>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        copyText(
                                                            String(
                                                                remainingBalance,
                                                            ),
                                                            'Nominal Lunas',
                                                        )
                                                    }
                                                    className="h-7 gap-1 text-xs"
                                                >
                                                    <Copy className="size-3" />
                                                    <span>
                                                        Salin Lunas:{' '}
                                                        {formatRupiah(
                                                            remainingBalance,
                                                        )}
                                                    </span>
                                                </Button>
                                            </div>
                                        </div>

                                        {paymentConfig.bank_accounts.map(
                                            (acc) => (
                                                <div
                                                    key={acc.bank}
                                                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-950"
                                                >
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <Badge className="bg-blue-600 text-white">
                                                                Bank {acc.bank}
                                                            </Badge>
                                                            <span className="text-xs text-slate-500">
                                                                {acc.branch}
                                                            </span>
                                                        </div>
                                                        <p className="mt-1.5 font-mono text-lg font-black tracking-wide">
                                                            {acc.account_number}
                                                        </p>
                                                        <p className="text-xs text-slate-600 dark:text-slate-400">
                                                            a.n.{' '}
                                                            <strong>
                                                                {
                                                                    acc.account_holder
                                                                }
                                                            </strong>
                                                        </p>
                                                    </div>

                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() =>
                                                            copyText(
                                                                acc.account_number.replace(
                                                                    /-/g,
                                                                    '',
                                                                ),
                                                                `No. Rekening ${acc.bank}`,
                                                            )
                                                        }
                                                        className="gap-1.5"
                                                    >
                                                        <Copy className="size-3.5" />
                                                        <span>Salin Rek.</span>
                                                    </Button>
                                                </div>
                                            ),
                                        )}
                                    </div>
                                )}

                                {activeTab === 'qris' && (
                                    <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50 p-6 text-center dark:border-slate-800 dark:bg-slate-950">
                                        <p className="text-sm font-extrabold tracking-wide uppercase">
                                            {paymentConfig.qris.merchant_name}
                                        </p>
                                        <p className="mt-0.5 font-mono text-xs text-slate-500">
                                            NMID: {paymentConfig.qris.nmid}
                                        </p>

                                        {paymentConfig.qris.image_url ? (
                                            <img
                                                src={
                                                    paymentConfig.qris.image_url
                                                }
                                                alt="QRIS Resmi Elha Rent Car Subang"
                                                className="mt-4 h-56 w-56 rounded-xl border border-slate-200 bg-white object-contain p-2"
                                            />
                                        ) : (
                                            <div className="mt-4 flex flex-col items-center rounded-2xl border-2 border-dashed border-blue-500/40 bg-white p-6 dark:bg-slate-900">
                                                <QrCode className="size-28 text-slate-800 dark:text-slate-200" />
                                                <span className="mt-2 rounded-full bg-blue-600/10 px-3 py-0.5 text-[11px] font-bold text-blue-700 dark:text-blue-300">
                                                    QRIS Statis Merchant Resmi
                                                </span>
                                                <p className="mt-2 max-w-xs text-xs text-slate-500">
                                                    Minta gambar QRIS dinamis
                                                    atau verifikasi nominal via
                                                    WhatsApp CS Elha Subang
                                                    sebelum melakukan scan.
                                                </p>
                                            </div>
                                        )}

                                        <p className="mt-4 max-w-md text-xs text-slate-600 dark:text-slate-400">
                                            Mendukung pembayaran dari BCA
                                            Mobile, Livin&apos; Mandiri, BRImo,
                                            GoPay, OVO, DANA, &amp; ShopeePay.
                                            Pastikan nama merchant tertera{' '}
                                            <strong>
                                                {
                                                    paymentConfig.qris
                                                        .merchant_name
                                                }
                                            </strong>{' '}
                                            lalu unggah screenshot bukti bayar
                                            di panel sebelah.
                                        </p>
                                    </div>
                                )}

                                {activeTab === 'gateway' && (
                                    <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-950">
                                        {booking.payment_checkout_url && (
                                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs">
                                                <div>
                                                    <p className="font-bold text-emerald-800 dark:text-emerald-300">
                                                        Tautan Checkout Aktif (
                                                        {
                                                            booking.payment_reference
                                                        }
                                                        )
                                                    </p>
                                                    <p className="text-slate-600 dark:text-slate-400">
                                                        Status Gateway:{' '}
                                                        <strong className="uppercase">
                                                            {booking.payment_gateway_status ??
                                                                'pending'}
                                                        </strong>
                                                    </p>
                                                </div>
                                                <Button
                                                    asChild
                                                    size="sm"
                                                    className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-500"
                                                >
                                                    <a
                                                        href={
                                                            booking.payment_checkout_url
                                                        }
                                                        target="_blank"
                                                        rel="noreferrer"
                                                    >
                                                        <ExternalLink className="size-4" />
                                                        <span>
                                                            Lanjutkan Bayar
                                                        </span>
                                                    </a>
                                                </Button>
                                            </div>
                                        )}

                                        {paymentConfig.gateway_configured ? (
                                            <div className="space-y-3">
                                                <div className="flex items-center gap-2 text-xs font-bold text-blue-700 dark:text-blue-300">
                                                    <ShieldCheck className="size-4" />
                                                    <span>
                                                        Gateway Aktif:{' '}
                                                        {paymentConfig.gateway.toUpperCase()}
                                                    </span>
                                                </div>
                                                <div className="space-y-1.5">
                                                    <Label htmlFor="gateway_phone">
                                                        Verifikasi Nomor
                                                        WhatsApp Pemesan *
                                                    </Label>
                                                    <Input
                                                        id="gateway_phone"
                                                        value={
                                                            gatewayForm.data
                                                                .customer_phone
                                                        }
                                                        onChange={(e) =>
                                                            gatewayForm.setData(
                                                                'customer_phone',
                                                                e.target.value,
                                                            )
                                                        }
                                                        placeholder="Contoh: 081299887766"
                                                    />
                                                    <InputError
                                                        message={
                                                            gatewayForm.errors
                                                                .customer_phone
                                                        }
                                                    />
                                                    <InputError
                                                        message={
                                                            (
                                                                gatewayForm.errors as Record<
                                                                    string,
                                                                    string
                                                                >
                                                            ).gateway
                                                        }
                                                    />
                                                </div>

                                                <div className="flex flex-wrap gap-2">
                                                    <Button
                                                        type="button"
                                                        disabled={
                                                            gatewayForm.processing
                                                        }
                                                        onClick={() =>
                                                            handleGatewayCheckout(
                                                                'dp',
                                                            )
                                                        }
                                                        className="gap-1.5 bg-amber-600 text-white hover:bg-amber-500"
                                                    >
                                                        <CreditCard className="size-4" />
                                                        <span>
                                                            Bayar DP{' '}
                                                            {
                                                                paymentConfig.dp_percentage
                                                            }
                                                            % (
                                                            {formatRupiah(
                                                                suggestedDp,
                                                            )}
                                                            )
                                                        </span>
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        disabled={
                                                            gatewayForm.processing
                                                        }
                                                        onClick={() =>
                                                            handleGatewayCheckout(
                                                                'full',
                                                            )
                                                        }
                                                        className="gap-1.5 bg-blue-600 text-white hover:bg-blue-500"
                                                    >
                                                        <CreditCard className="size-4" />
                                                        <span>
                                                            Bayar Lunas (
                                                            {formatRupiah(
                                                                remainingBalance,
                                                            )}
                                                            )
                                                        </span>
                                                    </Button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                                                <p className="font-bold text-slate-800 dark:text-slate-200">
                                                    Gateway Pembayaran Otomatis
                                                    (Midtrans / Xendit) Belum
                                                    Diaktifkan
                                                </p>
                                                <p>
                                                    Saat ini Elha Rent Car
                                                    Subang menggunakan
                                                    verifikasi langsung melalui{' '}
                                                    <strong>
                                                        Transfer Bank Resmi
                                                    </strong>{' '}
                                                    atau{' '}
                                                    <strong>QRIS Resmi</strong>{' '}
                                                    tanpa biaya admin tambahan.
                                                    Setelah transfer, silakan
                                                    unggah bukti pembayaran pada
                                                    formulir di samping.
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </section>

                            {/* Kolom Kanan: Upload Bukti Transfer & Konfirmasi WA */}
                            <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
                                <div>
                                    <h2 className="text-lg font-bold">
                                        Unggah Bukti Pembayaran
                                    </h2>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        Bukti transfer langsung masuk ke panel
                                        Marketing &amp; Admin secara privat
                                        untuk mempercepat konfirmasi jadwal.
                                    </p>
                                </div>

                                {booking.has_payment_proof && (
                                    <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-800 dark:text-emerald-300">
                                        <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                                        <div>
                                            <p className="font-bold">
                                                Bukti Pembayaran Sudah Diterima
                                            </p>
                                            <p>
                                                Tim Marketing/Admin sedang
                                                memverifikasi mutasi masuk. Anda
                                                tetap bisa mengganti file bukti
                                                bila ada tambahan pelunasan.
                                            </p>
                                        </div>
                                    </div>
                                )}

                                <form
                                    onSubmit={handleProofSubmit}
                                    className="space-y-4"
                                >
                                    <div className="space-y-1.5">
                                        <Label htmlFor="proof_phone">
                                            Verifikasi Nomor WhatsApp Pemesan *
                                        </Label>
                                        <Input
                                            id="proof_phone"
                                            required
                                            value={
                                                proofForm.data.customer_phone
                                            }
                                            onChange={(e) =>
                                                proofForm.setData(
                                                    'customer_phone',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Masukkan nomor WA saat pesan (08xx)"
                                        />
                                        <InputError
                                            message={
                                                proofForm.errors.customer_phone
                                            }
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="proof_method">
                                            Metode yang Digunakan *
                                        </Label>
                                        <select
                                            id="proof_method"
                                            value={
                                                proofForm.data.payment_method
                                            }
                                            onChange={(e) =>
                                                proofForm.setData(
                                                    'payment_method',
                                                    e.target.value as
                                                        | 'transfer_bank'
                                                        | 'qris'
                                                        | 'ewallet',
                                                )
                                            }
                                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                                        >
                                            <option value="transfer_bank">
                                                Transfer Bank (BCA / BRI /
                                                Mandiri)
                                            </option>
                                            <option value="qris">
                                                QRIS Elha Rent Car
                                            </option>
                                            <option value="ewallet">
                                                E-Wallet (GoPay / OVO / DANA)
                                            </option>
                                        </select>
                                        <InputError
                                            message={
                                                proofForm.errors.payment_method
                                            }
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="proof_file">
                                            Foto / Screenshot / PDF Bukti *
                                        </Label>
                                        <Input
                                            id="proof_file"
                                            type="file"
                                            required
                                            accept="image/*,.pdf"
                                            onChange={(e) =>
                                                proofForm.setData(
                                                    'payment_proof',
                                                    e.target.files?.[0] ?? null,
                                                )
                                            }
                                        />
                                        <InputError
                                            message={
                                                proofForm.errors.payment_proof
                                            }
                                        />
                                    </div>

                                    <Button
                                        type="submit"
                                        disabled={proofForm.processing}
                                        className="w-full gap-2 bg-blue-600 text-white hover:bg-blue-500"
                                    >
                                        <Upload className="size-4" />
                                        <span>
                                            {proofForm.processing
                                                ? 'Mengunggah...'
                                                : 'Kirim Bukti Pembayaran'}
                                        </span>
                                    </Button>
                                </form>

                                <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                                    <Button
                                        asChild
                                        variant="outline"
                                        className="w-full gap-2 border-emerald-500/40 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-400"
                                    >
                                        <a
                                            href={csWaUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            <MessageCircle className="size-4" />
                                            <span>
                                                Konfirmasi Langsung ke WhatsApp
                                                CS
                                            </span>
                                        </a>
                                    </Button>
                                </div>
                            </section>
                        </div>
                    )}
                </main>
            </div>
        </>
    );
}
