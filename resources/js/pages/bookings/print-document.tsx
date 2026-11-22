import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    ClipboardCheck,
    FileText,
    Printer,
    Receipt,
} from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    formatRupiah,
    getBookingStatusBadge,
    getPaymentStatusBadge,
} from '@/lib/rental-utils';
import type { Booking } from '@/types/rental';

interface PrintDocumentPageProps {
    booking: Booking;
    docType: 'invoice' | 'receipt' | 'agreement';
    serialNumber: string;
    invoiceNumber: string;
    receiptNumber: string;
    agreementNumber: string;
}

export default function PrintDocumentPage({
    booking,
    docType: initialDocType,
    invoiceNumber,
    receiptNumber,
    agreementNumber,
}: PrintDocumentPageProps) {
    const [activeTab, setActiveTab] = useState<
        'invoice' | 'receipt' | 'agreement'
    >(initialDocType);

    const activeSerial =
        activeTab === 'receipt'
            ? receiptNumber
            : activeTab === 'agreement'
              ? agreementNumber
              : invoiceNumber;

    const baseRentalTotal = booking.car_price_per_day * booking.total_days;
    const driverTotal = booking.driver_fee_total || 0;
    const overtimeFee = booking.overtime_fee || 0;
    const penaltyFee = booking.penalty_fee || 0;
    const totalPrice = booking.total_price;
    const paidAmount =
        booking.payment_status === 'unpaid' ||
        booking.payment_status === 'refunded'
            ? 0
            : booking.paid_amount && booking.paid_amount > 0
              ? booking.paid_amount
              : booking.payment_status === 'paid'
                ? totalPrice
                : booking.payment_status === 'dp'
                  ? booking.dp_amount || Math.round(totalPrice * 0.5)
                  : 0;
    const remainingBalance = Math.max(0, totalPrice - paidAmount);

    const isCancelledBooking = booking.status === 'cancelled';
    const isNonCashReceipt =
        isCancelledBooking ||
        booking.payment_status === 'unpaid' ||
        booking.payment_status === 'refunded';

    const receiptPurpose =
        isCancelledBooking && booking.payment_status === 'refunded'
            ? 'Pengembalian Dana (Refund)'
            : isCancelledBooking
              ? 'Arsip Pembatalan'
              : booking.payment_status === 'paid'
                ? 'Pelunasan 100%'
                : booking.payment_status === 'dp'
                  ? 'Pembayaran Uang Muka (DP)'
                  : 'Tagihan (Belum Dibayar)';

    const receiptBillingStatus =
        isCancelledBooking && booking.payment_status === 'refunded'
            ? 'DIBATALKAN — DANA DIKEMBALIKAN (REFUND)'
            : isCancelledBooking
              ? 'DIBATALKAN'
              : booking.payment_status === 'paid'
                ? 'LUNAS'
                : booking.payment_status === 'dp'
                  ? `SUDAH DP (Sisa Pelunasan: ${formatRupiah(remainingBalance)})`
                  : `BELUM DIBAYAR (Total Tagihan: ${formatRupiah(totalPrice)})`;

    const statusBadge = getBookingStatusBadge(booking.status);
    const paymentBadge = getPaymentStatusBadge(booking.payment_status);

    return (
        <>
            <Head title={`Cetak Dokumen ${activeSerial}`} />

            <div className="min-h-screen bg-slate-100 py-6 text-slate-900 print:bg-white print:py-0">
                {/* Action Bar (Hidden when printing to PDF/Paper) */}
                <div className="mx-auto mb-6 flex max-w-4xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs print:hidden">
                    <div className="flex flex-wrap items-center gap-2">
                        <Button asChild variant="outline" size="sm">
                            <Link href="/bookings" className="gap-1.5">
                                <ArrowLeft className="size-4" />
                                <span>Kembali ke Daftar Booking</span>
                            </Link>
                        </Button>

                        <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                            <button
                                type="button"
                                onClick={() => setActiveTab('invoice')}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                    activeTab === 'invoice'
                                        ? 'bg-blue-600 text-white shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                <FileText className="size-3.5" />
                                <span>Invoice Tagihan</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('receipt')}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                    activeTab === 'receipt'
                                        ? 'bg-blue-600 text-white shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                <Receipt className="size-3.5" />
                                <span>Kwitansi Pembayaran</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('agreement')}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                    activeTab === 'agreement'
                                        ? 'bg-blue-600 text-white shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                <ClipboardCheck className="size-3.5" />
                                <span>Perjanjian Sewa &amp; BAST</span>
                            </button>
                        </div>
                    </div>

                    <Button
                        type="button"
                        onClick={() => window.print()}
                        className="gap-1.5 bg-blue-600 text-white hover:bg-blue-500"
                    >
                        <Printer className="size-4" />
                        <span>Cetak / Simpan PDF</span>
                    </Button>
                </div>

                {/* Printable A4 Sheet */}
                <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10 print:max-w-none print:rounded-none print:border-none print:p-4 print:shadow-none">
                    {/* Kop Surat Resmi Elha Rent Car */}
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-5">
                        <div>
                            <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">
                                ELHA RENT CAR SUBANG
                            </h1>
                            <p className="text-xs font-medium text-slate-600">
                                Layanan Sewa Mobil Lepas Kunci, Plus Sopir &amp;
                                Kontrak Korporasi Resmi
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                                Jl. Otto Iskandardinata, Karanganyar, Kec.
                                Subang, Kabupaten Subang, Jawa Barat 41211
                            </p>
                            <p className="text-xs text-slate-500">
                                WhatsApp Resmi: 0821-1533-2233 • Website:
                                www.elha.co.id
                            </p>
                        </div>

                        <div className="text-right">
                            <span className="inline-block rounded-md bg-slate-900 px-3 py-1 font-mono text-xs font-bold text-white uppercase">
                                {activeTab === 'invoice'
                                    ? 'INVOICE TAGIHAN'
                                    : activeTab === 'receipt'
                                      ? 'KWITANSI PEMBAYARAN'
                                      : 'SURAT PERJANJIAN SEWA & BAST'}
                            </span>
                            <p className="mt-2 font-mono text-sm font-bold text-slate-900">
                                No. Seri: {activeSerial}
                            </p>
                            <p className="text-xs text-slate-500">
                                Kode Booking: {booking.booking_code}
                            </p>
                            <p className="text-xs text-slate-500">
                                Tanggal Cetak:{' '}
                                {new Date().toLocaleDateString('id-ID', {
                                    day: '2-digit',
                                    month: 'long',
                                    year: 'numeric',
                                })}
                            </p>
                        </div>
                    </div>

                    {/* 1. TAMPILAN INVOICE TAGIHAN */}
                    {activeTab === 'invoice' && (
                        <div className="mt-6 space-y-6">
                            <div className="grid gap-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
                                <div className="space-y-1">
                                    <p className="font-bold tracking-wider text-slate-500 uppercase">
                                        Ditagihkan Kepada:
                                    </p>
                                    <p className="text-sm font-bold text-slate-900">
                                        {booking.customer_name}
                                    </p>
                                    <p>No. Telepon: {booking.customer_phone}</p>
                                    <p>
                                        Alamat:{' '}
                                        {booking.customer_address || '-'}
                                    </p>
                                    {booking.customer_ktp_number && (
                                        <p>
                                            NIK KTP:{' '}
                                            {booking.customer_ktp_number}
                                        </p>
                                    )}
                                </div>

                                <div className="space-y-1 sm:text-right">
                                    <p className="font-bold tracking-wider text-slate-500 uppercase">
                                        Detail Kendaraan &amp; Jadwal:
                                    </p>
                                    <p className="text-sm font-bold text-slate-900">
                                        {booking.car?.name ?? 'Unit Armada'} (
                                        {booking.car?.license_plate ?? '-'})
                                    </p>
                                    <p>
                                        Jadwal:{' '}
                                        {booking.start_date.slice(0, 10)} (
                                        {booking.pickup_time ?? '08:00'}) s/d{' '}
                                        {booking.end_date.slice(0, 10)} (
                                        {booking.return_time ?? '08:00'})
                                    </p>
                                    <p>
                                        Layanan:{' '}
                                        {booking.with_driver
                                            ? 'Dengan Sopir'
                                            : 'Lepas Kunci'}
                                    </p>
                                    <div className="mt-1 flex gap-1.5 sm:justify-end">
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
                            </div>

                            <table className="w-full border-collapse text-xs">
                                <thead>
                                    <tr className="border-y border-slate-300 bg-slate-100 text-left font-bold">
                                        <th className="p-3">
                                            Deskripsi Layanan
                                        </th>
                                        <th className="p-3 text-center">
                                            Durasi / Kuantitas
                                        </th>
                                        <th className="p-3 text-right">
                                            Tarif Satuan
                                        </th>
                                        <th className="p-3 text-right">
                                            Subtotal
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    <tr>
                                        <td className="p-3">
                                            <p className="font-bold">
                                                Sewa Unit Kendaraan:{' '}
                                                {booking.car?.name} (
                                                {booking.car?.license_plate})
                                            </p>
                                            <p className="text-slate-500">
                                                Periode:{' '}
                                                {booking.start_date.slice(
                                                    0,
                                                    10,
                                                )}{' '}
                                                s/d{' '}
                                                {booking.end_date.slice(0, 10)}
                                            </p>
                                        </td>
                                        <td className="p-3 text-center">
                                            {booking.total_days} Hari
                                        </td>
                                        <td className="p-3 text-right">
                                            {formatRupiah(
                                                booking.car_price_per_day,
                                            )}
                                        </td>
                                        <td className="p-3 text-right font-semibold">
                                            {formatRupiah(baseRentalTotal)}
                                        </td>
                                    </tr>

                                    {booking.with_driver && driverTotal > 0 && (
                                        <tr>
                                            <td className="p-3">
                                                <p className="font-bold">
                                                    Jasa Sopir Profesional
                                                </p>
                                            </td>
                                            <td className="p-3 text-center">
                                                {booking.total_days} Hari
                                            </td>
                                            <td className="p-3 text-right">
                                                {formatRupiah(
                                                    Math.round(
                                                        driverTotal /
                                                            Math.max(
                                                                1,
                                                                booking.total_days,
                                                            ),
                                                    ),
                                                )}
                                            </td>
                                            <td className="p-3 text-right font-semibold">
                                                {formatRupiah(driverTotal)}
                                            </td>
                                        </tr>
                                    )}

                                    {overtimeFee > 0 && (
                                        <tr>
                                            <td className="p-3">
                                                <p className="font-bold">
                                                    Biaya Overtime Jadwal
                                                    Pengembalian (10%/Jam)
                                                </p>
                                            </td>
                                            <td className="p-3 text-center">
                                                Overtime
                                            </td>
                                            <td className="p-3 text-right">
                                                {formatRupiah(overtimeFee)}
                                            </td>
                                            <td className="p-3 text-right font-semibold">
                                                {formatRupiah(overtimeFee)}
                                            </td>
                                        </tr>
                                    )}

                                    {penaltyFee > 0 && (
                                        <tr>
                                            <td className="p-3">
                                                <p className="font-bold">
                                                    Denda Keterlambatan / Klaim
                                                    Kerusakan / Selisih BBM
                                                    (BAST)
                                                </p>
                                                {booking.damage_notes && (
                                                    <p className="text-slate-500">
                                                        Catatan:{' '}
                                                        {booking.damage_notes}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="p-3 text-center">
                                                1 Paket
                                            </td>
                                            <td className="p-3 text-right">
                                                {formatRupiah(penaltyFee)}
                                            </td>
                                            <td className="p-3 text-right font-semibold">
                                                {formatRupiah(penaltyFee)}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>

                            <div className="flex flex-col items-end space-y-1.5 border-t border-slate-300 pt-4 text-xs">
                                <div className="flex w-full max-w-xs justify-between">
                                    <span className="text-slate-600">
                                        Total Tagihan:
                                    </span>
                                    <span className="font-bold">
                                        {formatRupiah(totalPrice)}
                                    </span>
                                </div>
                                <div className="flex w-full max-w-xs justify-between">
                                    <span className="text-slate-600">
                                        Telah Dibayar ({paymentBadge.label}):
                                    </span>
                                    <span className="font-bold text-emerald-700">
                                        {formatRupiah(paidAmount)}
                                    </span>
                                </div>
                                {(booking.security_deposit ?? 0) > 0 && (
                                    <div className="flex w-full max-w-xs justify-between">
                                        <span className="text-slate-600">
                                            Uang Jaminan (Deposit):
                                        </span>
                                        <span className="font-semibold">
                                            {formatRupiah(
                                                booking.security_deposit ?? 0,
                                            )}
                                        </span>
                                    </div>
                                )}
                                <div className="flex w-full max-w-xs justify-between border-t border-slate-300 pt-2 text-sm font-black">
                                    <span>Sisa Tagihan:</span>
                                    <span>
                                        {formatRupiah(remainingBalance)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 2. TAMPILAN KWITANSI PEMBAYARAN */}
                    {activeTab === 'receipt' && (
                        <div className="mt-6 space-y-6">
                            {isNonCashReceipt && (
                                <div className="rounded-lg border border-amber-400 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
                                    Catatan Arsip: Dokumen ini bukan tanda
                                    terima pembayaran sah karena pesanan
                                    berstatus dibatalkan, belum dibayar, atau
                                    sudah dikembalikan (refund).
                                </div>
                            )}
                            <div className="rounded-xl border-2 border-slate-900 p-6 text-xs">
                                <div className="grid gap-3 sm:grid-cols-3">
                                    <div className="font-semibold text-slate-500">
                                        Nomor Seri Kwitansi
                                    </div>
                                    <div className="font-mono font-bold sm:col-span-2">
                                        {receiptNumber}
                                    </div>

                                    <div className="font-semibold text-slate-500">
                                        Telah Terima Dari
                                    </div>
                                    <div className="font-bold sm:col-span-2">
                                        {booking.customer_name} (
                                        {booking.customer_phone})
                                    </div>

                                    <div className="font-semibold text-slate-500">
                                        Untuk Pembayaran
                                    </div>
                                    <div className="sm:col-span-2">
                                        {receiptPurpose} Sewa Kendaraan{' '}
                                        <strong>
                                            {booking.car?.name} (
                                            {booking.car?.license_plate})
                                        </strong>{' '}
                                        selama {booking.total_days} hari (
                                        {booking.start_date.slice(0, 10)} s/d{' '}
                                        {booking.end_date.slice(0, 10)}) — Kode
                                        Booking:{' '}
                                        <strong>{booking.booking_code}</strong>
                                    </div>

                                    <div className="font-semibold text-slate-500">
                                        Metode Pembayaran
                                    </div>
                                    <div className="font-semibold uppercase sm:col-span-2">
                                        {booking.payment_method.replace(
                                            '_',
                                            ' ',
                                        )}
                                    </div>

                                    <div className="font-semibold text-slate-500">
                                        Nominal Diterima
                                    </div>
                                    <div
                                        className={`text-lg font-black sm:col-span-2 ${
                                            isNonCashReceipt
                                                ? 'text-rose-700'
                                                : 'text-emerald-700'
                                        }`}
                                    >
                                        {formatRupiah(paidAmount)}
                                    </div>

                                    <div className="font-semibold text-slate-500">
                                        Status Tagihan
                                    </div>
                                    <div className="font-bold sm:col-span-2">
                                        {receiptBillingStatus}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 3. TAMPILAN SURAT PERJANJIAN SEWA & BAST */}
                    {activeTab === 'agreement' && (
                        <div className="mt-6 space-y-5 text-xs leading-relaxed">
                            <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                                <div>
                                    <p className="font-bold text-slate-900 uppercase">
                                        Pihak Pertama (Pemilik / Pengelola
                                        Rental):
                                    </p>
                                    <p>Nama Instansi: Elha Rent Car Subang</p>
                                    <p>
                                        Petugas Penanggung Jawab:{' '}
                                        {booking.user?.name ??
                                            'Tim Operasional Elha Subang'}
                                    </p>
                                    <p>
                                        Alamat Pool: Jl. Otto Iskandardinata,
                                        Karanganyar, Subang
                                    </p>
                                    {booking.with_driver && (
                                        <p>
                                            Sopir Tugas:{' '}
                                            <strong>
                                                {booking.driver
                                                    ? `${booking.driver.name} (${booking.driver.license_type} • ${booking.driver.license_number})`
                                                    : 'Ditugaskan oleh Operasional'}
                                            </strong>
                                        </p>
                                    )}
                                </div>
                                <div>
                                    <p className="font-bold text-slate-900 uppercase">
                                        Pihak Kedua (Penyewa Kendaraan):
                                    </p>
                                    <p>
                                        Nama Lengkap:{' '}
                                        <strong>{booking.customer_name}</strong>
                                    </p>
                                    <p>
                                        NIK KTP:{' '}
                                        {booking.customer_ktp_number ||
                                            booking.customer_identity_number ||
                                            '-'}
                                    </p>
                                    <p>
                                        No. SIM A:{' '}
                                        {booking.customer_sim_number || '-'} •
                                        No. KK:{' '}
                                        {booking.customer_kk_number || '-'}
                                    </p>
                                    <p>
                                        No. WhatsApp: {booking.customer_phone}
                                    </p>
                                    <p>
                                        Alamat Domisili:{' '}
                                        {booking.customer_address || '-'}
                                    </p>
                                </div>
                            </div>

                            {/* Tabel Checklist BAST */}
                            <div className="rounded-xl border border-slate-300 p-4">
                                <h3 className="mb-2.5 font-bold text-slate-900 uppercase">
                                    Berita Acara Serah Terima &amp; Pengembalian
                                    Unit (BAST)
                                </h3>
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="space-y-1 border-r border-slate-200 pr-2">
                                        <p className="font-bold text-blue-700">
                                            Saat Serah Terima Awal (Check-Out):
                                        </p>
                                        <p>
                                            Unit Kendaraan:{' '}
                                            <strong>
                                                {booking.car?.name} (
                                                {booking.car?.license_plate})
                                            </strong>
                                        </p>
                                        <p>
                                            Waktu Ambil:{' '}
                                            {booking.start_date.slice(0, 10)}{' '}
                                            Pukul{' '}
                                            {booking.pickup_time ?? '08:00'} WIB
                                        </p>
                                        <p>
                                            Odometer Awal:{' '}
                                            <strong>
                                                {booking.initial_odometer !==
                                                    null &&
                                                booking.initial_odometer !==
                                                    undefined
                                                    ? `${booking.initial_odometer.toLocaleString('id-ID')} KM`
                                                    : 'Belum dicatat'}
                                            </strong>
                                        </p>
                                        <p>
                                            Level BBM Awal:{' '}
                                            <strong>
                                                {booking.initial_fuel_level ||
                                                    'Penuh (100%)'}
                                            </strong>
                                        </p>
                                        <p>
                                            Uang Jaminan (Deposit):{' '}
                                            <strong>
                                                {formatRupiah(
                                                    booking.security_deposit ??
                                                        0,
                                                )}
                                            </strong>
                                        </p>
                                        <p>
                                            Catatan Kondisi Awal:{' '}
                                            {booking.handover_notes ||
                                                'Bodi, mesin, ban serep & perlengkapan standar dalam kondisi baik.'}
                                        </p>
                                    </div>

                                    <div className="space-y-1">
                                        <p className="font-bold text-emerald-700">
                                            Saat Pengembalian Unit (Check-In):
                                        </p>
                                        <p>
                                            Waktu Kembali:{' '}
                                            {booking.end_date.slice(0, 10)}{' '}
                                            Pukul{' '}
                                            {booking.return_time ?? '08:00'} WIB
                                        </p>
                                        <p>
                                            Odometer Akhir:{' '}
                                            <strong>
                                                {booking.final_odometer !==
                                                    null &&
                                                booking.final_odometer !==
                                                    undefined
                                                    ? `${booking.final_odometer.toLocaleString('id-ID')} KM`
                                                    : 'Belum dicatat'}
                                            </strong>
                                        </p>
                                        <p>
                                            Level BBM Akhir:{' '}
                                            <strong>
                                                {booking.final_fuel_level ||
                                                    '-'}
                                            </strong>
                                        </p>
                                        <p>
                                            Denda Overtime / Kerusakan:{' '}
                                            <strong>
                                                {formatRupiah(penaltyFee)}
                                            </strong>
                                        </p>
                                        <p>
                                            Catatan Evaluasi Pengembalian:{' '}
                                            {booking.damage_notes || '-'}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Pasal Ketentuan Sewa */}
                            <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-[11px] text-slate-700">
                                <p className="font-bold text-slate-900 uppercase">
                                    Ketentuan &amp; Kesepakatan Sewa Kendaraan:
                                </p>
                                <ol className="list-decimal space-y-1 pl-4">
                                    <li>
                                        Penyewa wajib menjaga keutuhan dan
                                        keamanan kendaraan serta dilarang
                                        memindahtangankan, menggadaikan, atau
                                        menyewakan kembali kendaraan kepada
                                        pihak ketiga.
                                    </li>
                                    <li>
                                        Keterlambatan pengembalian kendaraan
                                        melebihi jam kembali yang disepakati
                                        dikenakan biaya overtime sebesar 10%
                                        dari tarif harian per jam (lebih dari 6
                                        jam dihitung 1 hari penuh).
                                    </li>
                                    <li>
                                        Segala kerusakan fisik bodi/interior,
                                        kehilangan perlengkapan kendaraan, serta
                                        selisih bahan bakar (BBM) saat
                                        pengembalian menjadi tanggung jawab
                                        penuh Pihak Kedua sesuai hasil
                                        pemeriksaan BAST.
                                    </li>
                                </ol>
                            </div>
                        </div>
                    )}

                    {/* Area Tanda Tangan Resmi */}
                    <div className="mt-10 grid grid-cols-2 gap-8 border-t border-slate-200 pt-6 text-center text-xs">
                        <div>
                            <p className="font-semibold text-slate-600">
                                Pihak Pertama,
                            </p>
                            <p className="font-bold text-slate-900">
                                Elha Rent Car Subang
                            </p>
                            <div className="h-16" />
                            <p className="font-bold underline">
                                (
                                {booking.user?.name ?? 'Admin Operasional Elha'}
                                )
                            </p>
                        </div>

                        <div>
                            <p className="font-semibold text-slate-600">
                                Pihak Kedua (Penyewa),
                            </p>
                            <p className="font-bold text-slate-900">
                                Pelanggan / Penyewa
                            </p>
                            <div className="h-16" />
                            <p className="font-bold underline">
                                ({booking.customer_name})
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}

PrintDocumentPage.layout = null;
