import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    Calendar,
    Car as CarIcon,
    ExternalLink,
    IdCard,
    Plus,
    User,
} from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    formatRupiah,
    getBookingStatusBadge,
    getPaymentStatusBadge,
} from '@/lib/rental-utils';
import type {
    BookingStatus,
    CalendarBookingEvent,
    CalendarCarRow,
    CalendarDayMeta,
} from '@/types/rental';

interface FleetGanttChartProps {
    days: CalendarDayMeta[];
    daysInMonth: number;
    rows: CalendarCarRow[];
    canCreateBooking: boolean;
}

const LANE_HEIGHT = 34;

function getEventBarStyle(ev: CalendarBookingEvent): string {
    if (ev.has_conflict) {
        return 'border-rose-600 bg-rose-600 text-white ring-2 ring-rose-400/70';
    }
    if (ev.is_expired_hold) {
        return 'border-slate-400/60 border-dashed bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400';
    }

    const map: Record<BookingStatus, string> = {
        pending:
            'border-amber-500/50 bg-amber-500 text-white hover:bg-amber-600',
        waiting_admin:
            'border-indigo-500/50 bg-indigo-600 text-white hover:bg-indigo-500',
        confirmed:
            'border-blue-500/50 bg-blue-600 text-white hover:bg-blue-500',
        ongoing:
            'border-emerald-500/50 bg-emerald-600 text-white hover:bg-emerald-500',
        completed:
            'border-slate-400/60 bg-slate-600 text-white hover:bg-slate-500',
        cancelled:
            'border-rose-300 bg-rose-200 text-rose-800 dark:bg-rose-950 dark:text-rose-200',
    };

    return map[ev.status] ?? 'border-slate-500 bg-slate-600 text-white';
}

function getCarStatusDot(status: string): string {
    if (status === 'rented') return 'bg-amber-500';
    if (status === 'maintenance') return 'bg-rose-500';
    return 'bg-emerald-500';
}

export function FleetGanttChart({
    days,
    daysInMonth,
    rows,
    canCreateBooking,
}: FleetGanttChartProps) {
    const [selectedEvent, setSelectedEvent] = useState<{
        event: CalendarBookingEvent;
        car: CalendarCarRow['car'];
    } | null>(null);

    if (rows.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-12 text-center">
                <CarIcon className="mb-3 size-10 text-muted-foreground" />
                <h3 className="text-base font-bold">
                    Tidak Ada Armada pada Filter Ini
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                    Ubah kata kunci pencarian, kategori, atau status unit untuk
                    menampilkan peta jadwal.
                </p>
            </div>
        );
    }

    return (
        <>
            <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-xs">
                <div className="min-w-[1160px]">
                    {/* Timeline Header Row */}
                    <div className="flex border-b border-border bg-muted/50">
                        <div className="sticky left-0 z-20 flex w-60 shrink-0 items-center border-r border-border bg-card px-4 py-3 text-xs font-bold tracking-wider text-muted-foreground uppercase">
                            Unit Armada
                        </div>

                        <div
                            className="grid flex-1"
                            style={{
                                gridTemplateColumns: `repeat(${daysInMonth}, minmax(30px, 1fr))`,
                            }}
                        >
                            {days.map((d) => (
                                <div
                                    key={d.date}
                                    className={`flex flex-col items-center justify-center border-r border-border/50 py-1.5 text-center last:border-r-0 ${
                                        d.is_today
                                            ? 'bg-blue-600/15 font-extrabold text-blue-700 dark:text-blue-300'
                                            : d.is_weekend
                                              ? 'bg-muted/80 text-muted-foreground'
                                              : 'text-foreground'
                                    }`}
                                >
                                    <span className="text-[10px] font-medium">
                                        {d.weekday}
                                    </span>
                                    <span className="text-xs font-bold">
                                        {d.day}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Car Rows */}
                    <div className="divide-y divide-border">
                        {rows.map((row) => {
                            const rowHeight = Math.max(
                                54,
                                row.lane_count * LANE_HEIGHT + 14,
                            );

                            return (
                                <div
                                    key={row.car.id}
                                    className="flex items-stretch hover:bg-muted/20"
                                >
                                    {/* Sticky Vehicle Metadata Cell */}
                                    <div className="sticky left-0 z-10 flex w-60 shrink-0 flex-col justify-center border-r border-border bg-card px-4 py-2">
                                        <div className="flex items-center gap-2">
                                            <span
                                                className={`size-2 shrink-0 rounded-full ${getCarStatusDot(
                                                    row.car.status,
                                                )}`}
                                            />
                                            <span className="truncate text-xs font-bold text-foreground">
                                                {row.car.name}
                                            </span>
                                        </div>
                                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                                            <span className="font-mono font-semibold text-foreground/80">
                                                {row.car.license_plate}
                                            </span>
                                            <span>•</span>
                                            <span>{row.car.category}</span>
                                        </div>
                                    </div>

                                    {/* Grid Cells + Spanned Booking Bars */}
                                    <div
                                        className="relative flex-1"
                                        style={{ minHeight: `${rowHeight}px` }}
                                    >
                                        {/* Background Day Grid */}
                                        <div
                                            className="grid h-full w-full"
                                            style={{
                                                gridTemplateColumns: `repeat(${daysInMonth}, minmax(30px, 1fr))`,
                                            }}
                                        >
                                            {days.map((d) =>
                                                canCreateBooking &&
                                                row.car.status !==
                                                    'maintenance' ? (
                                                    <Link
                                                        key={d.date}
                                                        href={`/bookings?car_id=${row.car.id}&start_date=${d.date}`}
                                                        title={`Buat booking ${row.car.name} (${row.car.license_plate}) mulai ${d.date}`}
                                                        className={`group flex items-end justify-center border-r border-border/40 pb-1 transition last:border-r-0 hover:bg-blue-500/10 ${
                                                            d.is_today
                                                                ? 'bg-blue-500/10'
                                                                : d.is_weekend
                                                                  ? 'bg-muted/40'
                                                                  : ''
                                                        }`}
                                                    >
                                                        <Plus className="size-3 text-blue-600 opacity-0 transition group-hover:opacity-70" />
                                                    </Link>
                                                ) : (
                                                    <div
                                                        key={d.date}
                                                        className={`border-r border-border/40 last:border-r-0 ${
                                                            d.is_today
                                                                ? 'bg-blue-500/10'
                                                                : d.is_weekend
                                                                  ? 'bg-muted/40'
                                                                  : ''
                                                        }`}
                                                    />
                                                ),
                                            )}
                                        </div>

                                        {/* Spanned Booking Bars Layer */}
                                        {row.events.map((ev) => {
                                            const leftPercent =
                                                ((ev.clamped_start_day - 1) /
                                                    daysInMonth) *
                                                100;
                                            const spanDays =
                                                ev.clamped_end_day -
                                                ev.clamped_start_day +
                                                1;
                                            const widthPercent =
                                                (spanDays / daysInMonth) * 100;
                                            const topPx =
                                                7 + ev.lane * LANE_HEIGHT;

                                            return (
                                                <button
                                                    key={ev.id}
                                                    type="button"
                                                    onClick={() =>
                                                        setSelectedEvent({
                                                            event: ev,
                                                            car: row.car,
                                                        })
                                                    }
                                                    style={{
                                                        left: `calc(${leftPercent}% + 2px)`,
                                                        width: `calc(${widthPercent}% - 4px)`,
                                                        top: `${topPx}px`,
                                                        height: `${LANE_HEIGHT - 6}px`,
                                                    }}
                                                    title={`${ev.booking_code} • ${ev.customer_name} (${ev.start_date} s/d ${ev.end_date})`}
                                                    className={`absolute z-10 flex items-center gap-1.5 overflow-hidden rounded-md border px-2 text-left text-[11px] font-semibold shadow-xs transition ${getEventBarStyle(
                                                        ev,
                                                    )}`}
                                                >
                                                    {ev.continues_before && (
                                                        <span className="shrink-0 font-bold">
                                                            &larr;
                                                        </span>
                                                    )}
                                                    {ev.has_conflict && (
                                                        <AlertTriangle className="size-3 shrink-0" />
                                                    )}
                                                    <span className="truncate">
                                                        {ev.customer_name}
                                                    </span>
                                                    {ev.driver_name && (
                                                        <span className="hidden shrink-0 rounded bg-black/20 px-1 text-[9px] sm:inline">
                                                            {ev.driver_name}
                                                        </span>
                                                    )}
                                                    {ev.continues_after && (
                                                        <span className="ml-auto shrink-0 font-bold">
                                                            &rarr;
                                                        </span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Event Detail Modal */}
            <Dialog
                open={selectedEvent !== null}
                onOpenChange={(open) => !open && setSelectedEvent(null)}
            >
                <DialogContent className="sm:max-w-md">
                    {selectedEvent && (
                        <>
                            <DialogHeader>
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                                        {selectedEvent.event.booking_code}
                                    </span>
                                    <Badge
                                        variant="outline"
                                        className={
                                            getBookingStatusBadge(
                                                selectedEvent.event.status,
                                            ).className
                                        }
                                    >
                                        {
                                            getBookingStatusBadge(
                                                selectedEvent.event.status,
                                            ).label
                                        }
                                    </Badge>
                                    <Badge
                                        variant="outline"
                                        className={
                                            getPaymentStatusBadge(
                                                selectedEvent.event
                                                    .payment_status,
                                            ).className
                                        }
                                    >
                                        {
                                            getPaymentStatusBadge(
                                                selectedEvent.event
                                                    .payment_status,
                                            ).label
                                        }
                                    </Badge>
                                </div>
                                <DialogTitle className="mt-1">
                                    {selectedEvent.car.name} (
                                    {selectedEvent.car.license_plate})
                                </DialogTitle>
                                <DialogDescription>
                                    Ringkasan jadwal pemesanan pada peta
                                    kalender armada.
                                </DialogDescription>
                            </DialogHeader>

                            {selectedEvent.event.has_conflict && (
                                <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                                    <span>
                                        <strong>Peringatan Bentrok:</strong>{' '}
                                        Jadwal pesanan ini bertabrakan atau
                                        kurang dari jeda persiapan 2 jam dengan
                                        pesanan lain pada unit yang sama.
                                    </span>
                                </div>
                            )}

                            <div className="space-y-2.5 text-xs">
                                <div className="flex items-center gap-2">
                                    <User className="size-4 text-muted-foreground" />
                                    <span>
                                        Penyewa:{' '}
                                        <strong>
                                            {selectedEvent.event.customer_name}
                                        </strong>{' '}
                                        ({selectedEvent.event.customer_phone})
                                    </span>
                                </div>

                                <div className="flex items-center gap-2">
                                    <Calendar className="size-4 text-muted-foreground" />
                                    <span>
                                        Jadwal:{' '}
                                        <strong>
                                            {selectedEvent.event.start_date} s/d{' '}
                                            {selectedEvent.event.end_date}
                                        </strong>{' '}
                                        ({selectedEvent.event.pickup_time} –{' '}
                                        {selectedEvent.event.return_time} WIB •{' '}
                                        {selectedEvent.event.total_days} Hari)
                                    </span>
                                </div>

                                <div className="flex items-center gap-2">
                                    <IdCard className="size-4 text-muted-foreground" />
                                    <span>
                                        Layanan:{' '}
                                        <strong>
                                            {selectedEvent.event.with_driver
                                                ? selectedEvent.event
                                                      .driver_name
                                                    ? `Dengan Sopir (${selectedEvent.event.driver_name})`
                                                    : 'Dengan Sopir (Belum Ditugaskan)'
                                                : 'Lepas Kunci'}
                                        </strong>
                                    </span>
                                </div>

                                <div className="rounded-xl border border-border bg-muted/40 p-3 font-semibold">
                                    Total Tagihan:{' '}
                                    <span className="text-blue-600 dark:text-blue-400">
                                        {formatRupiah(
                                            selectedEvent.event.total_price,
                                        )}
                                    </span>
                                </div>
                            </div>

                            <div className="flex justify-end gap-2 border-t border-border pt-3">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setSelectedEvent(null)}
                                >
                                    Tutup
                                </Button>
                                <Button
                                    asChild
                                    className="gap-1.5 bg-blue-600 text-white hover:bg-blue-500"
                                >
                                    <Link
                                        href={`/bookings?search=${selectedEvent.event.booking_code}`}
                                    >
                                        <ExternalLink className="size-4" />
                                        <span>Kelola Transaksi</span>
                                    </Link>
                                </Button>
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
