<?php

namespace App\Http\Controllers;

use App\Http\Resources\PublicBookingResource;
use App\Models\Booking;
use App\Services\PaymentGatewayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class PaymentController extends Controller
{
    public function __construct(
        private readonly PaymentGatewayService $paymentGateway,
    ) {}

    /**
     * Render official payment instructions, bank transfer / QRIS details, and upload form for a booking.
     */
    public function showInstructions(Request $request, string $bookingCode): Response
    {
        $booking = Booking::query()
            ->with(['car', 'driver'])
            ->where('booking_code', strtoupper(trim($bookingCode)))
            ->firstOrFail();

        return Inertia::render('public/payment-instructions', [
            'booking' => PublicBookingResource::make($booking)->resolve($request),
            'paymentConfig' => $this->paymentGateway->buildInstructionsPayload($booking),
        ]);
    }

    /**
     * Allow guest to upload transfer/QRIS payment proof after verifying their booking WhatsApp number.
     */
    public function uploadProof(Request $request, string $bookingCode): RedirectResponse
    {
        $booking = Booking::query()
            ->where('booking_code', strtoupper(trim($bookingCode)))
            ->firstOrFail();

        if (in_array($booking->status, ['cancelled', 'completed'], true) || $booking->payment_status === 'paid') {
            abort(422, 'Bukti pembayaran tidak dapat diunggah lagi karena pesanan sudah lunas, selesai, atau dibatalkan.');
        }

        /** @var array{customer_phone: string, payment_method: string} $validated */
        $validated = $request->validate([
            'customer_phone' => ['required', 'string', 'min:8', 'max:30'],
            'payment_method' => ['required', 'string', Rule::in(['transfer_bank', 'qris', 'ewallet'])],
            'payment_proof' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ], [
            'customer_phone.required' => 'Masukkan nomor WhatsApp yang Anda gunakan saat memesan untuk verifikasi keamanan.',
            'payment_method.required' => 'Pilih metode pembayaran yang digunakan.',
            'payment_proof.required' => 'Pilih file foto/PDF bukti transfer terlebih dahulu.',
            'payment_proof.mimes' => 'Format file harus JPG, PNG, WEBP, atau PDF.',
            'payment_proof.max' => 'Ukuran file bukti transfer maksimal 5 MB.',
        ]);

        if ($this->normalizeIndonesianPhone($validated['customer_phone']) !== $this->normalizeIndonesianPhone((string) $booking->customer_phone)) {
            throw ValidationException::withMessages([
                'customer_phone' => 'Nomor WhatsApp tidak cocok dengan data pesanan. Masukkan nomor yang sama saat pemesanan.',
            ]);
        }

        /** @var UploadedFile $file */
        $file = $request->file('payment_proof');
        if ($booking->payment_proof_url !== null && $booking->payment_proof_url !== '') {
            Booking::deleteStoredDocumentFile($booking->payment_proof_url);
        }

        $detectedExt = strtolower((string) $file->extension());
        $ext = in_array($detectedExt, ['jpg', 'jpeg', 'png', 'webp', 'pdf'], true) ? $detectedExt : 'jpg';
        $filename = 'bukti_guest_'.now()->format('YmdHis').'_'.Str::random(10).'.'.$ext;

        Storage::disk('local')->putFileAs('bookings', $file, $filename);

        $booking->update([
            'payment_proof_url' => 'bookings/'.$filename,
            'payment_method' => $validated['payment_method'],
        ]);

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Bukti pembayaran untuk {$booking->booking_code} berhasil diunggah! Staf kami akan segera memverifikasi nominal yang masuk.",
        ]);
    }

    /**
     * Initiate online checkout via configured Midtrans Snap or Xendit Invoice API.
     */
    public function createGatewayCheckout(Request $request, string $bookingCode): RedirectResponse|JsonResponse
    {
        $booking = Booking::query()
            ->with('car')
            ->where('booking_code', strtoupper(trim($bookingCode)))
            ->firstOrFail();

        if (in_array($booking->status, ['cancelled', 'completed'], true) || $booking->payment_status === 'paid') {
            abort(422, 'Checkout online tidak tersedia karena pesanan sudah lunas, selesai, atau dibatalkan.');
        }

        /** @var array{customer_phone: string, payment_plan?: string} $validated */
        $validated = $request->validate([
            'customer_phone' => ['required', 'string', 'min:8', 'max:30'],
            'payment_plan' => ['nullable', 'string', Rule::in(['dp', 'full'])],
        ], [
            'customer_phone.required' => 'Masukkan nomor WhatsApp pemesan terlebih dahulu untuk keamanan checkout.',
        ]);

        if ($this->normalizeIndonesianPhone($validated['customer_phone']) !== $this->normalizeIndonesianPhone((string) $booking->customer_phone)) {
            throw ValidationException::withMessages([
                'customer_phone' => 'Nomor WhatsApp tidak cocok dengan data pesanan.',
            ]);
        }

        $checkout = $this->paymentGateway->createGatewayCheckout(
            $booking,
            $validated['payment_plan'] ?? 'dp',
        );

        if ($request->wantsJson() && $request->header('X-Inertia') === null) {
            return response()->json([
                'status' => 'success',
                'data' => $checkout,
            ]);
        }

        return back()->with('toast', [
            'type' => 'success',
            'message' => "Tautan pembayaran online ({$checkout['payment_reference']}) siap digunakan!",
        ]);
    }

    /**
     * Handle Midtrans payment notification webhook (stateless API endpoint).
     */
    public function midtransWebhook(Request $request): JsonResponse
    {
        /** @var array<string, mixed> $payload */
        $payload = $request->all();
        $booking = $this->paymentGateway->handleMidtransWebhook($payload);

        return response()->json([
            'status' => 'ok',
            'booking_code' => $booking->booking_code,
            'payment_status' => $booking->payment_status,
        ]);
    }

    /**
     * Handle Xendit invoice notification webhook (stateless API endpoint).
     */
    public function xenditWebhook(Request $request): JsonResponse
    {
        /** @var array<string, mixed> $payload */
        $payload = $request->all();
        $callbackToken = $request->header('x-callback-token');
        $booking = $this->paymentGateway->handleXenditWebhook(
            $payload,
            is_string($callbackToken) ? $callbackToken : null,
        );

        return response()->json([
            'status' => 'ok',
            'booking_code' => $booking->booking_code,
            'payment_status' => $booking->payment_status,
        ]);
    }

    private function normalizeIndonesianPhone(string $phone): string
    {
        $digits = preg_replace('/\D/', '', trim($phone)) ?? '';
        if (str_starts_with($digits, '62')) {
            return '0'.substr($digits, 2);
        }

        return $digits;
    }
}
