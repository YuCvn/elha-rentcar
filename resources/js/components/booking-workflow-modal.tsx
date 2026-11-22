import { router } from '@inertiajs/react';
import { useState } from 'react';
import { toast } from 'sonner';
import { WorkflowActionFooter } from '@/components/booking-workflow/workflow-action-footer';
import { WorkflowBastSection } from '@/components/booking-workflow/workflow-bast-section';
import { WorkflowCarSelector } from '@/components/booking-workflow/workflow-car-selector';
import { WorkflowCustomerBanner } from '@/components/booking-workflow/workflow-customer-banner';
import { WorkflowDriverSection } from '@/components/booking-workflow/workflow-driver-section';
import { WorkflowIdentitySection } from '@/components/booking-workflow/workflow-identity-section';
import { WorkflowPaymentSection } from '@/components/booking-workflow/workflow-payment-section';
import { WorkflowScheduleSection } from '@/components/booking-workflow/workflow-schedule-section';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    buildWhatsAppUrl,
    calculateDays,
    calculateOvertimeFee,
    getBookingStatusBadge,
    getPaymentStatusBadge,
} from '@/lib/rental-utils';
import { getRoleTheme } from '@/lib/role-theme';
import type { Booking, Car, Driver } from '@/types/rental';

interface BookingWorkflowModalProps {
    booking: Booking;
    userRole: string;
    isReadOnly?: boolean;
    currentUserId?: number;
    cars?: Car[];
    drivers?: Driver[];
    onClose: () => void;
}

export function BookingWorkflowModal({
    booking,
    userRole,
    isReadOnly = false,
    currentUserId,
    cars = [],
    drivers = [],
    onClose,
}: BookingWorkflowModalProps) {
    const isLocked = Boolean(
        booking.is_locked ||
        (booking.confirmed_by_admin_at && booking.payment_status === 'paid'),
    );
    const isOwnerRole = userRole === 'owner';
    const isDifferentMarketing =
        userRole === 'marketing' &&
        booking.user_id !== null &&
        currentUserId !== undefined &&
        booking.user_id !== currentUserId;

    const canVerifyStatus =
        booking.status === 'pending' || booking.status === 'waiting_admin';
    const canEdit =
        !isLocked &&
        !isOwnerRole &&
        !isReadOnly &&
        !isDifferentMarketing &&
        canVerifyStatus;

    const [selectedCarId, setSelectedCarId] = useState<number>(booking.car_id);
    const [ktpNumber, setKtpNumber] = useState(
        booking.customer_ktp_number ?? booking.customer_identity_number ?? '',
    );
    const [simNumber, setSimNumber] = useState(
        booking.customer_sim_number ?? '',
    );
    const [kkNumber, setKkNumber] = useState(booking.customer_kk_number ?? '');
    const [address, setAddress] = useState(booking.customer_address ?? '');
    const [startDate, setStartDate] = useState(booking.start_date.slice(0, 10));
    const [endDate, setEndDate] = useState(booking.end_date.slice(0, 10));
    const [pickupTime, setPickupTime] = useState(
        booking.pickup_time ?? '08:00',
    );
    const [returnTime, setReturnTime] = useState(
        booking.return_time ?? '08:00',
    );
    const [withDriver, setWithDriver] = useState(booking.with_driver);
    const [pickupLocation, setPickupLocation] = useState(
        booking.pickup_location || 'Kantor Elha Rent Car Subang',
    );
    const [returnLocation, setReturnLocation] = useState(
        booking.return_location || 'Kantor Elha Rent Car Subang',
    );
    const [paymentMethod, setPaymentMethod] = useState(
        booking.payment_method || 'transfer_bank',
    );
    const [dpAmount, setDpAmount] = useState(
        booking.dp_amount ? String(booking.dp_amount) : '',
    );
    const [marketingNotes, setMarketingNotes] = useState(
        booking.marketing_notes ?? '',
    );

    const [ktpPhoto, setKtpPhoto] = useState<File | null>(null);
    const [simPhoto, setSimPhoto] = useState<File | null>(null);
    const [kkPhoto, setKkPhoto] = useState<File | null>(null);
    const [paymentProof, setPaymentProof] = useState<File | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

    const totalDays = calculateDays(startDate, endDate, pickupTime, returnTime);
    const selectedCar = cars.find((c) => c.id === selectedCarId) ?? booking.car;
    const carRate = selectedCar?.price_per_day ?? booking.car_price_per_day;
    const driverRate = selectedCar?.with_driver_price ?? 150000;
    const overtimeFee = calculateOvertimeFee(
        startDate,
        endDate,
        pickupTime,
        returnTime,
        carRate,
    );
    const finalTotal =
        carRate * totalDays +
        (withDriver ? driverRate * totalDays : 0) +
        overtimeFee;

    const availableCarOptions =
        cars.length > 0
            ? cars.filter(
                  (c) =>
                      c.status === 'available' ||
                      c.id === booking.car_id ||
                      c.id === selectedCarId,
              )
            : booking.car
              ? [booking.car]
              : [];

    const currentCarName = selectedCar?.name ?? 'Armada Elha';
    const currentLicensePlate = selectedCar?.license_plate ?? '';
    const waUrl = buildWhatsAppUrl(
        booking.customer_phone,
        `Halo Kak ${booking.customer_name}, kami dari Tim Marketing Elha Rent Car Subang.\n\nMenindaklanjuti pesanan mobil *${currentCarName}* (Plat: *${currentLicensePlate}*, Kode: *${booking.booking_code}*) untuk tanggal *${startDate}* s/d *${endDate}*.\n\nMohon kirimkan kelengkapan persyaratan berikut untuk verifikasi kami:\n- Foto & Nomor NIK KTP (16 Digit Angka)\n- Foto & Nomor SIM A (12-16 Digit Angka)\n- Foto & Nomor Kartu Keluarga (KK 16 Digit Angka)\n- Konfirmasi jadwal peminjaman final\n- Bukti transfer pembayaran (DP 50% / Lunas)\n\nTerima kasih!`,
    );

    const handleMarketingSubmit = (targetPaymentStatus: 'dp' | 'paid') => {
        if (isOwnerRole) {
            toast.error('Akses Anda hanya untuk melihat data.', {
                duration: 1500,
            });
            return;
        }

        const cleanKtp = ktpNumber.trim().replace(/\D/g, '');
        const cleanSim = simNumber.trim().replace(/\D/g, '');
        const cleanKk = kkNumber.trim().replace(/\D/g, '');

        const clientErrors: Record<string, string> = {};
        if (cleanKtp.length !== 16) {
            clientErrors.customer_ktp_number = `Nomor NIK KTP wajib tepat 16 digit angka (saat ini: ${cleanKtp.length} digit).`;
        }
        if (cleanSim.length < 12 || cleanSim.length > 16) {
            clientErrors.customer_sim_number = `Nomor SIM A wajib 12 hingga 16 digit angka (saat ini: ${cleanSim.length} digit).`;
        }
        if (cleanKk.length !== 16) {
            clientErrors.customer_kk_number = `Nomor Kartu Keluarga (KK) wajib tepat 16 digit angka (saat ini: ${cleanKk.length} digit).`;
        }
        if (!address || address.trim().length < 5) {
            clientErrors.customer_address =
                'Alamat domisili penyewa minimal 5 karakter.';
        }

        if (Object.keys(clientErrors).length > 0) {
            setFieldErrors(clientErrors);
            toast.error(Object.values(clientErrors)[0]);
            return;
        }

        setFieldErrors({});
        setIsSubmitting(true);

        router.post(
            `/bookings/${booking.id}/marketing-verify`,
            {
                car_id: selectedCarId,
                customer_ktp_number: cleanKtp,
                customer_sim_number: cleanSim,
                customer_kk_number: cleanKk,
                customer_address: address.trim(),
                start_date: startDate,
                end_date: endDate,
                pickup_time: pickupTime,
                return_time: returnTime,
                with_driver: withDriver,
                pickup_location: pickupLocation,
                return_location: returnLocation,
                payment_method: paymentMethod,
                payment_status: targetPaymentStatus,
                dp_amount: dpAmount ? Number(dpAmount) : null,
                marketing_notes: marketingNotes,
                ktp_photo: ktpPhoto,
                sim_photo: simPhoto,
                kk_photo: kkPhoto,
                payment_proof: paymentProof,
            },
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => {
                    onClose();
                },
                onError: (errors) => {
                    setFieldErrors(errors);
                },
                onFinish: () => {
                    setIsSubmitting(false);
                },
            },
        );
    };

    const handleAdminConfirm = () => {
        setIsSubmitting(true);
        router.patch(
            `/bookings/${booking.id}/admin-confirm`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    onClose();
                },
                onFinish: () => {
                    setIsSubmitting(false);
                },
            },
        );
    };

    const handleAdminMarkPaid = () => {
        if (isOwnerRole) {
            toast.error('Akses Anda hanya untuk melihat data.', {
                duration: 1500,
            });
            return;
        }

        setIsSubmitting(true);
        router.patch(
            `/bookings/${booking.id}/status`,
            { payment_status: 'paid' },
            {
                preserveScroll: true,
                onSuccess: () => {
                    onClose();
                },
                onFinish: () => {
                    setIsSubmitting(false);
                },
            },
        );
    };

    const handleAdminDispatchOngoing = () => {
        if (isOwnerRole) {
            toast.error('Akses Anda hanya untuk melihat data.', {
                duration: 1500,
            });
            return;
        }

        if (booking.payment_status !== 'paid') {
            toast.error(
                'Pelunasan harus diselesaikan sebelum unit dijalankan.',
            );
            return;
        }
        setIsSubmitting(true);
        router.patch(
            `/bookings/${booking.id}/status`,
            { status: 'ongoing' },
            {
                preserveScroll: true,
                onSuccess: () => {
                    onClose();
                },
                onFinish: () => {
                    setIsSubmitting(false);
                },
            },
        );
    };

    const theme = getRoleTheme(userRole);
    const statusBadge = getBookingStatusBadge(booking.status);
    const paymentBadge = getPaymentStatusBadge(booking.payment_status);

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
                <DialogHeader className="border-b border-border pb-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <span
                            className={`font-mono text-xs font-bold ${theme.accentText}`}
                        >
                            {booking.booking_code}
                        </span>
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
                    <DialogTitle className="mt-1 text-xl font-bold">
                        {userRole === 'marketing' && canEdit
                            ? 'Verifikasi Pesanan'
                            : 'Detail Pesanan'}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground">
                        Unit:{' '}
                        <strong className="text-foreground">
                            {selectedCar?.name ?? 'Armada Elha'} (
                            {selectedCar?.license_plate})
                        </strong>
                    </DialogDescription>
                </DialogHeader>

                <WorkflowCustomerBanner
                    booking={booking}
                    userRole={userRole}
                    isLocked={isLocked}
                    isOwnerRole={isOwnerRole}
                    isDifferentMarketing={isDifferentMarketing}
                    waUrl={waUrl}
                />

                {/* Form Data KTP, SIM, KK, Waktu Peminjaman Final, dan Bukti Transaksi */}
                <div className="mt-4 space-y-5">
                    <InputError message={fieldErrors.car_id} />

                    <WorkflowCarSelector
                        booking={booking}
                        userRole={userRole}
                        selectedCarId={selectedCarId}
                        selectedCar={selectedCar}
                        availableCarOptions={availableCarOptions}
                        carRate={carRate}
                        canEdit={canEdit}
                        onSelectCarId={setSelectedCarId}
                    />

                    <WorkflowIdentitySection
                        userRole={userRole}
                        canEdit={canEdit}
                        ktpNumber={ktpNumber}
                        simNumber={simNumber}
                        kkNumber={kkNumber}
                        address={address}
                        ktpPhoto={ktpPhoto}
                        simPhoto={simPhoto}
                        kkPhoto={kkPhoto}
                        errors={fieldErrors}
                        onChangeKtpNumber={setKtpNumber}
                        onChangeSimNumber={setSimNumber}
                        onChangeKkNumber={setKkNumber}
                        onChangeAddress={setAddress}
                        onChangeKtpPhoto={setKtpPhoto}
                        onChangeSimPhoto={setSimPhoto}
                        onChangeKkPhoto={setKkPhoto}
                    />

                    <WorkflowScheduleSection
                        userRole={userRole}
                        canEdit={canEdit}
                        startDate={startDate}
                        endDate={endDate}
                        pickupTime={pickupTime}
                        returnTime={returnTime}
                        pickupLocation={pickupLocation}
                        returnLocation={returnLocation}
                        withDriver={withDriver}
                        driverRate={driverRate}
                        errors={fieldErrors}
                        onChangeStartDate={(nextStart) => {
                            setStartDate(nextStart);
                            if (nextStart && endDate && nextStart > endDate) {
                                setEndDate(nextStart);
                            }
                        }}
                        onChangeEndDate={setEndDate}
                        onChangePickupTime={setPickupTime}
                        onChangeReturnTime={setReturnTime}
                        onChangePickupLocation={setPickupLocation}
                        onChangeReturnLocation={setReturnLocation}
                        onChangeWithDriver={setWithDriver}
                    />

                    <WorkflowPaymentSection
                        userRole={userRole}
                        canEdit={canEdit}
                        paymentMethod={paymentMethod}
                        dpAmount={dpAmount}
                        marketingNotes={marketingNotes}
                        totalDays={totalDays}
                        withDriver={withDriver}
                        overtimeFee={overtimeFee}
                        finalTotal={finalTotal}
                        errors={fieldErrors}
                        onChangePaymentMethod={setPaymentMethod}
                        onChangeDpAmount={setDpAmount}
                        onChangePaymentProof={setPaymentProof}
                        onChangeMarketingNotes={setMarketingNotes}
                    />

                    {booking.with_driver && (
                        <WorkflowDriverSection
                            booking={booking}
                            drivers={drivers}
                            userRole={userRole}
                            isReadOnly={isReadOnly || isOwnerRole}
                        />
                    )}

                    {(booking.status === 'confirmed' ||
                        booking.status === 'ongoing' ||
                        booking.status === 'completed' ||
                        booking.initial_odometer !== null) && (
                        <WorkflowBastSection
                            booking={booking}
                            userRole={userRole}
                            isReadOnly={isReadOnly || isOwnerRole}
                            onSuccess={onClose}
                        />
                    )}

                    <WorkflowActionFooter
                        booking={booking}
                        userRole={userRole}
                        canEdit={canEdit}
                        isLocked={isLocked}
                        isReadOnly={isReadOnly}
                        isSubmitting={isSubmitting}
                        onClose={onClose}
                        onMarketingSubmit={handleMarketingSubmit}
                        onAdminConfirm={handleAdminConfirm}
                        onAdminMarkPaid={handleAdminMarkPaid}
                        onAdminDispatchOngoing={handleAdminDispatchOngoing}
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
}
