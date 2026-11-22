import {
    Ban,
    CheckCircle2,
    DollarSign,
    FileCheck2,
    KeyRound,
    MessageCircle,
    Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getRoleTheme } from '@/lib/role-theme';
import type { Booking, BookingStatus, PaymentStatus } from '@/types/rental';

interface BookingCardActionsProps {
    booking: Booking;
    userRole: string;
    isReadOnly: boolean;
    waUrl: string;
    onOpenWorkflow: (booking: Booking) => void;
    onAdminConfirm: (bookingId: number) => void;
    onStatusChange: (
        bookingId: number,
        status: BookingStatus | null,
        paymentStatus: PaymentStatus,
    ) => void;
    onDelete: (booking: Booking) => void;
}

export function BookingCardActions({
    booking,
    userRole,
    isReadOnly,
    waUrl,
    onOpenWorkflow,
    onAdminConfirm,
    onStatusChange,
    onDelete,
}: BookingCardActionsProps) {
    const theme = getRoleTheme(userRole);
    const hasAdjacentConfirmButton =
        userRole === 'admin' &&
        !booking.is_locked &&
        booking.status === 'waiting_admin';

    return (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-center gap-2">
                <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="h-8 gap-1.5 border-emerald-500/40 text-xs text-emerald-700 dark:text-emerald-400"
                >
                    <a href={waUrl} target="_blank" rel="noreferrer">
                        <MessageCircle className="size-3.5" />
                        <span>WhatsApp</span>
                    </a>
                </Button>

                <Button
                    size="sm"
                    variant={hasAdjacentConfirmButton ? 'outline' : 'default'}
                    onClick={() => onOpenWorkflow(booking)}
                    className={`h-8 gap-1.5 text-xs ${
                        hasAdjacentConfirmButton
                            ? theme.outlineButton
                            : theme.primaryButton
                    }`}
                >
                    <FileCheck2 className="size-3.5" />
                    <span>
                        {booking.is_locked || isReadOnly || userRole === 'owner'
                            ? 'Detail'
                            : userRole === 'marketing'
                              ? booking.status === 'pending' ||
                                booking.status === 'waiting_admin'
                                  ? 'Verifikasi'
                                  : 'Detail'
                              : 'Periksa'}
                    </span>
                </Button>

                {userRole === 'admin' &&
                    !booking.is_locked &&
                    booking.status === 'waiting_admin' && (
                        <Button
                            size="sm"
                            onClick={() => onAdminConfirm(booking.id)}
                            className="h-8 gap-1.5 bg-blue-600 text-xs text-white shadow-xs hover:bg-blue-500"
                        >
                            <CheckCircle2 className="size-3.5" />
                            <span>Konfirmasi</span>
                        </Button>
                    )}
            </div>

            {userRole === 'admin' && !isReadOnly && (
                <div className="flex flex-wrap items-center gap-2">
                    {/* Status: Confirmed */}
                    {booking.status === 'confirmed' && (
                        <>
                            {booking.payment_status !== 'paid' ? (
                                <>
                                    <Button
                                        size="sm"
                                        onClick={() =>
                                            onStatusChange(
                                                booking.id,
                                                null,
                                                'paid',
                                            )
                                        }
                                        className="h-8 gap-1.5 bg-emerald-600 text-xs text-white shadow-xs hover:bg-emerald-500"
                                    >
                                        <DollarSign className="size-3.5" />
                                        <span>Catat Pelunasan</span>
                                    </Button>
                                    <Button
                                        size="sm"
                                        disabled
                                        className="h-8 cursor-not-allowed gap-1.5 bg-muted text-xs text-muted-foreground opacity-60"
                                        title="Pelunasan harus diselesaikan terlebih dahulu."
                                    >
                                        <KeyRound className="size-3.5" />
                                        <span>Serah Terima (Wajib Lunas)</span>
                                    </Button>
                                </>
                            ) : (
                                <Button
                                    size="sm"
                                    onClick={() =>
                                        onStatusChange(
                                            booking.id,
                                            'ongoing',
                                            'paid',
                                        )
                                    }
                                    className="h-8 gap-1.5 bg-blue-600 text-xs text-white shadow-xs hover:bg-blue-500"
                                >
                                    <KeyRound className="size-3.5" />
                                    <span>Serah Terima Unit</span>
                                </Button>
                            )}

                            {!booking.is_locked && (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                        onStatusChange(
                                            booking.id,
                                            'cancelled',
                                            booking.payment_status,
                                        )
                                    }
                                    className="h-8 gap-1 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                                >
                                    <Ban className="size-3.5" />
                                    <span>Batalkan</span>
                                </Button>
                            )}
                        </>
                    )}

                    {/* Status: Ongoing */}
                    {booking.status === 'ongoing' && (
                        <Button
                            size="sm"
                            onClick={() =>
                                onStatusChange(
                                    booking.id,
                                    'completed',
                                    booking.payment_status,
                                )
                            }
                            className="h-8 gap-1.5 bg-emerald-600 text-xs text-white shadow-xs hover:bg-emerald-500"
                        >
                            <CheckCircle2 className="size-3.5" />
                            <span>Selesai Kembali</span>
                        </Button>
                    )}

                    {/* Status: Completed with unpaid BAST penalty */}
                    {booking.status === 'completed' &&
                        booking.payment_status !== 'paid' && (
                            <Button
                                size="sm"
                                onClick={() =>
                                    onStatusChange(booking.id, null, 'paid')
                                }
                                className="h-8 gap-1.5 bg-emerald-600 text-xs text-white shadow-xs hover:bg-emerald-500"
                            >
                                <DollarSign className="size-3.5" />
                                <span>Catat Pelunasan Denda</span>
                            </Button>
                        )}

                    {/* Status: Waiting Admin - Pembatalan */}
                    {booking.status === 'waiting_admin' && (
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                                onStatusChange(
                                    booking.id,
                                    'cancelled',
                                    booking.payment_status,
                                )
                            }
                            className="h-8 gap-1 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                        >
                            <Ban className="size-3.5" />
                            <span>Batalkan</span>
                        </Button>
                    )}

                    {/* Delete for non-locked bookings that haven't completed/ongoing */}
                    {!booking.is_locked &&
                        booking.status !== 'ongoing' &&
                        booking.status !== 'completed' && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => onDelete(booking)}
                                className="h-8 text-xs text-rose-600 hover:bg-rose-500/10 hover:text-rose-600"
                            >
                                <Trash2 className="mr-1 size-3.5" />
                                Hapus
                            </Button>
                        )}
                </div>
            )}
        </div>
    );
}
