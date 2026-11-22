import { CheckCircle2, DollarSign, KeyRound, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Booking } from '@/types/rental';

interface WorkflowActionFooterProps {
    booking: Booking;
    userRole: string;
    canEdit: boolean;
    isLocked: boolean;
    isReadOnly: boolean;
    isSubmitting: boolean;
    onClose: () => void;
    onMarketingSubmit: (targetPaymentStatus: 'dp' | 'paid') => void;
    onAdminConfirm: () => void;
    onAdminMarkPaid: () => void;
    onAdminDispatchOngoing: () => void;
}

export function WorkflowActionFooter({
    booking,
    userRole,
    canEdit,
    isLocked,
    isReadOnly,
    isSubmitting,
    onClose,
    onMarketingSubmit,
    onAdminConfirm,
    onAdminMarkPaid,
    onAdminDispatchOngoing,
}: WorkflowActionFooterProps) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
                Tutup
            </Button>

            <div className="flex flex-wrap items-center gap-2">
                {canEdit && userRole === 'marketing' && (
                    <>
                        <Button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => onMarketingSubmit('dp')}
                            className="gap-1.5 bg-orange-600 text-white hover:bg-orange-500"
                        >
                            <CheckCircle2 className="size-4" />
                            <span>
                                {booking.status === 'waiting_admin'
                                    ? 'Simpan (DP)'
                                    : 'Tandai DP'}
                            </span>
                        </Button>

                        <Button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => onMarketingSubmit('paid')}
                            className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-500"
                        >
                            <CheckCircle2 className="size-4" />
                            <span>
                                {booking.status === 'waiting_admin'
                                    ? 'Simpan (Lunas)'
                                    : 'Tandai Lunas'}
                            </span>
                        </Button>
                    </>
                )}

                {userRole === 'admin' &&
                    !isLocked &&
                    booking.status === 'waiting_admin' && (
                        <Button
                            type="button"
                            disabled={isSubmitting}
                            onClick={onAdminConfirm}
                            className="gap-1.5 bg-blue-600 text-white hover:bg-blue-500"
                        >
                            <ShieldCheck className="size-4" />
                            <span>Konfirmasi Pesanan</span>
                        </Button>
                    )}

                {userRole === 'admin' &&
                    !isReadOnly &&
                    booking.status === 'confirmed' && (
                        <div className="flex flex-wrap items-center gap-2">
                            {booking.payment_status !== 'paid' ? (
                                <>
                                    <Button
                                        type="button"
                                        disabled={isSubmitting}
                                        onClick={onAdminMarkPaid}
                                        className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-500"
                                    >
                                        <DollarSign className="size-4" />
                                        <span>Catat Pelunasan</span>
                                    </Button>
                                    <Button
                                        type="button"
                                        disabled
                                        className="cursor-not-allowed gap-1.5 bg-muted text-muted-foreground opacity-60"
                                        title="Pelunasan harus diselesaikan terlebih dahulu."
                                    >
                                        <KeyRound className="size-4" />
                                        <span>Serah Terima (Wajib Lunas)</span>
                                    </Button>
                                </>
                            ) : (
                                <Button
                                    type="button"
                                    disabled={isSubmitting}
                                    onClick={onAdminDispatchOngoing}
                                    className="gap-1.5 bg-blue-600 text-white hover:bg-blue-500"
                                >
                                    <KeyRound className="size-4" />
                                    <span>Serah Terima Unit</span>
                                </Button>
                            )}
                        </div>
                    )}

                {userRole === 'admin' &&
                    !isReadOnly &&
                    booking.status === 'completed' &&
                    booking.payment_status !== 'paid' && (
                        <Button
                            type="button"
                            disabled={isSubmitting}
                            onClick={onAdminMarkPaid}
                            className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-500"
                        >
                            <DollarSign className="size-4" />
                            <span>Catat Pelunasan Denda</span>
                        </Button>
                    )}
            </div>
        </div>
    );
}
