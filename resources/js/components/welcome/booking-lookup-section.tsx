import { router } from '@inertiajs/react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    formatRupiah,
    getBookingStatusBadge,
    getPaymentStatusBadge,
} from '@/lib/rental-utils';
import type { Booking } from '@/types/rental';

interface BookingLookupSectionProps {
    lookupCode: string;
    lookedUpBooking: Booking | null;
}

export function BookingLookupSection({
    lookupCode,
    lookedUpBooking,
}: BookingLookupSectionProps) {
    const [bookingCodeInput, setBookingCodeInput] =
        useState<string>(lookupCode);

    const handleLookupSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            '/',
            { code: bookingCodeInput.trim() },
            { preserveScroll: true, preserveState: true },
        );
    };

    return (
        <section
            id="cek-booking"
            className="border-y border-slate-200 bg-white py-12 dark:border-slate-800 dark:bg-slate-900/60"
        >
            <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
                    <div className="mb-6 text-center">
                        <Badge
                            variant="outline"
                            className="mb-2 border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400"
                        >
                            Lacak Pesanan
                        </Badge>
                        <h2 className="text-2xl font-bold">
                            Cek Status Booking
                        </h2>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                            Masukkan kode booking resmi yang Anda terima setelah
                            melakukan pemesanan untuk memantau status verifikasi
                            dan jadwal kendaraan Anda.
                        </p>
                    </div>

                    <form
                        onSubmit={handleLookupSubmit}
                        className="mx-auto flex max-w-lg flex-col gap-3 sm:flex-row"
                    >
                        <Input
                            aria-label="Kode Booking"
                            value={bookingCodeInput}
                            onChange={(e) =>
                                setBookingCodeInput(
                                    e.target.value.toUpperCase(),
                                )
                            }
                            placeholder="Masukkan kode booking (format: ELH-YYYYMM-XXXX)"
                            className="bg-white font-mono uppercase dark:bg-slate-950"
                        />
                        <Button
                            type="submit"
                            className="bg-blue-600 text-white hover:bg-blue-500"
                        >
                            Cek Status
                        </Button>
                    </form>

                    {lookupCode !== '' && !lookedUpBooking && (
                        <div className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-center text-sm text-rose-700 dark:text-rose-300">
                            Kode booking{' '}
                            <span className="font-mono font-bold">
                                {lookupCode}
                            </span>{' '}
                            tidak ditemukan. Pastikan kode sudah benar.
                        </div>
                    )}

                    {lookedUpBooking && (
                        <div className="mt-6 rounded-xl border border-blue-500/30 bg-white p-5 shadow-sm dark:bg-slate-950">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
                                <div>
                                    <span className="text-xs text-slate-500">
                                        Kode Booking Resmi
                                    </span>
                                    <p className="font-mono text-lg font-bold text-blue-600 dark:text-blue-400">
                                        {lookedUpBooking.booking_code}
                                    </p>
                                </div>
                                <div className="flex gap-2">
                                    <Badge
                                        variant="outline"
                                        className={
                                            getBookingStatusBadge(
                                                lookedUpBooking.status,
                                            ).className
                                        }
                                    >
                                        {
                                            getBookingStatusBadge(
                                                lookedUpBooking.status,
                                            ).label
                                        }
                                    </Badge>
                                    <Badge
                                        variant="outline"
                                        className={
                                            getPaymentStatusBadge(
                                                lookedUpBooking.payment_status,
                                            ).className
                                        }
                                    >
                                        {
                                            getPaymentStatusBadge(
                                                lookedUpBooking.payment_status,
                                            ).label
                                        }
                                    </Badge>
                                </div>
                            </div>

                            <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                                <div>
                                    <p className="text-xs text-slate-500">
                                        Penyewa
                                    </p>
                                    <p className="font-semibold">
                                        {lookedUpBooking.customer_name} (
                                        {lookedUpBooking.customer_phone})
                                    </p>
                                </div>
                                <div>
                                    <p className="text-xs text-slate-500">
                                        Unit Mobil
                                    </p>
                                    <p className="font-semibold">
                                        {lookedUpBooking.car?.name} (
                                        {lookedUpBooking.car?.license_plate})
                                    </p>
                                </div>
                                <div>
                                    <p className="text-xs text-slate-500">
                                        Jadwal Sewa (
                                        {lookedUpBooking.total_days} Hari)
                                    </p>
                                    <p className="font-semibold">
                                        {lookedUpBooking.start_date} s/d{' '}
                                        {lookedUpBooking.end_date}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-xs text-slate-500">
                                        Total Biaya (
                                        {lookedUpBooking.with_driver
                                            ? 'Dengan Sopir'
                                            : 'Lepas Kunci'}
                                        )
                                    </p>
                                    <p className="text-base font-extrabold text-blue-600 dark:text-blue-400">
                                        {formatRupiah(
                                            lookedUpBooking.total_price,
                                        )}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
}
