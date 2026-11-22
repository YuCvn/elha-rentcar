<?php

namespace App\Services;

use App\Models\Booking;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PaymentGatewayService
{
    /**
     * Build safe public payment instructions & gateway metadata for guests.
     *
     * @return array<string, mixed>
     */
    public function buildInstructionsPayload(Booking $booking): array
    {
        $gateway = (string) config('payment.gateway', 'manual');
        $gatewayConfigured = match ($gateway) {
            'midtrans' => trim((string) config('payment.midtrans.server_key', '')) !== '',
            'xendit' => trim((string) config('payment.xendit.secret_key', '')) !== '',
            default => false,
        };

        $dpPercentage = max(10, min(90, (int) config('payment.dp_percentage', 50)));
        $paidAmount = max(0, (int) $booking->paid_amount);
        $remainingBalance = max(0, $booking->total_price - $paidAmount);
        $suggestedDp = max(1, min(
            $remainingBalance,
            (int) round($booking->total_price * $dpPercentage / 100),
        ));

        return [
            'gateway' => $gateway,
            'gateway_configured' => $gatewayConfigured,
            'hold_minutes' => (int) config('payment.hold_minutes', 120),
            'dp_percentage' => $dpPercentage,
            'suggested_dp_amount' => $remainingBalance > 0 ? $suggestedDp : 0,
            'remaining_balance' => $remainingBalance,
            'whatsapp_cs' => (string) config('payment.whatsapp_cs', '6282115332233'),
            'bank_accounts' => config('payment.bank_accounts', []),
            'qris' => config('payment.qris', []),
        ];
    }

    /**
     * Create an online checkout session via configured Midtrans Snap or Xendit Invoice API.
     *
     * @return array{payment_reference: string, payment_checkout_url: string, amount: int}
     */
    public function createGatewayCheckout(Booking $booking, string $paymentPlan = 'dp'): array
    {
        $gateway = (string) config('payment.gateway', 'manual');
        if (! in_array($gateway, ['midtrans', 'xendit'], true)) {
            throw ValidationException::withMessages([
                'gateway' => 'Pembayaran instan otomatis sedang tidak aktif. Silakan gunakan Transfer Bank Resmi atau QRIS Elha Rent Car.',
            ]);
        }

        $remainingBalance = max(0, $booking->total_price - max(0, $booking->paid_amount));
        if ($remainingBalance <= 0 || $booking->payment_status === 'paid') {
            throw ValidationException::withMessages([
                'gateway' => 'Tagihan pesanan ini sudah lunas.',
            ]);
        }

        $dpPercentage = max(10, min(90, (int) config('payment.dp_percentage', 50)));
        $amountToCharge = $paymentPlan === 'full'
            ? $remainingBalance
            : max(1, min($remainingBalance, (int) round($booking->total_price * $dpPercentage / 100)));

        $reference = $booking->booking_code.'-'.strtoupper($paymentPlan).'-'.strtoupper(Str::random(4));
        $itemName = 'Sewa '.$booking->car?->name.' ('.$booking->total_days.' hari)';

        if ($gateway === 'midtrans') {
            $serverKey = trim((string) config('payment.midtrans.server_key', ''));
            if ($serverKey === '') {
                throw ValidationException::withMessages([
                    'gateway' => 'Kredensial Midtrans (MIDTRANS_SERVER_KEY) belum diatur di server. Silakan bayar via Transfer Bank atau QRIS.',
                ]);
            }

            $endpoint = (bool) config('payment.midtrans.is_production', false)
                ? 'https://app.midtrans.com/snap/v1/transactions'
                : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

            $response = Http::withBasicAuth($serverKey, '')
                ->acceptJson()
                ->timeout(15)
                ->post($endpoint, [
                    'transaction_details' => [
                        'order_id' => $reference,
                        'gross_amount' => $amountToCharge,
                    ],
                    'item_details' => [
                        [
                            'id' => (string) $booking->car_id,
                            'price' => $amountToCharge,
                            'quantity' => 1,
                            'name' => mb_substr($itemName, 0, 50),
                        ],
                    ],
                    'customer_details' => [
                        'first_name' => $booking->customer_name,
                        'phone' => $booking->customer_phone,
                    ],
                    'callbacks' => [
                        'finish' => route('public.bookings.payment', ['bookingCode' => $booking->booking_code]),
                    ],
                ]);

            if (! $response->successful()) {
                throw ValidationException::withMessages([
                    'gateway' => 'Gagal membuat sesi pembayaran Midtrans. Silakan gunakan Transfer Bank atau QRIS.',
                ]);
            }

            $body = $response->json();
            $checkoutUrl = is_array($body) && isset($body['redirect_url']) && is_string($body['redirect_url'])
                ? $body['redirect_url']
                : '';

            if ($checkoutUrl === '') {
                throw ValidationException::withMessages([
                    'gateway' => 'Respons Midtrans tidak menyertakan tautan pembayaran.',
                ]);
            }

            $booking->update([
                'payment_gateway' => 'midtrans',
                'payment_reference' => $reference,
                'payment_checkout_url' => $checkoutUrl,
                'payment_gateway_status' => 'pending',
            ]);

            return [
                'payment_reference' => $reference,
                'payment_checkout_url' => $checkoutUrl,
                'amount' => $amountToCharge,
            ];
        }

        // Xendit v2 Invoices
        $secretKey = trim((string) config('payment.xendit.secret_key', ''));
        if ($secretKey === '') {
            throw ValidationException::withMessages([
                'gateway' => 'Kredensial Xendit (XENDIT_SECRET_KEY) belum diatur di server. Silakan bayar via Transfer Bank atau QRIS.',
            ]);
        }

        $response = Http::withBasicAuth($secretKey, '')
            ->acceptJson()
            ->timeout(15)
            ->post('https://api.xendit.co/v2/invoices', [
                'external_id' => $reference,
                'amount' => $amountToCharge,
                'description' => $itemName.' — '.$booking->booking_code,
                'currency' => 'IDR',
                'invoice_duration' => max(900, (int) config('payment.hold_minutes', 120) * 60),
                'success_redirect_url' => route('public.bookings.payment', ['bookingCode' => $booking->booking_code]),
                'failure_redirect_url' => route('public.bookings.payment', ['bookingCode' => $booking->booking_code]),
                'customer' => [
                    'given_names' => $booking->customer_name,
                    'mobile_number' => $booking->customer_phone,
                ],
            ]);

        if (! $response->successful()) {
            throw ValidationException::withMessages([
                'gateway' => 'Gagal membuat invoice Xendit. Silakan gunakan Transfer Bank atau QRIS.',
            ]);
        }

        $body = $response->json();
        $checkoutUrl = is_array($body) && isset($body['invoice_url']) && is_string($body['invoice_url'])
            ? $body['invoice_url']
            : '';

        if ($checkoutUrl === '') {
            throw ValidationException::withMessages([
                'gateway' => 'Respons Xendit tidak menyertakan tautan pembayaran.',
            ]);
        }

        $booking->update([
            'payment_gateway' => 'xendit',
            'payment_reference' => $reference,
            'payment_checkout_url' => $checkoutUrl,
            'payment_gateway_status' => 'pending',
        ]);

        return [
            'payment_reference' => $reference,
            'payment_checkout_url' => $checkoutUrl,
            'amount' => $amountToCharge,
        ];
    }

    /**
     * Verify SHA-512 Midtrans webhook signature and reconcile booking payment atomically.
     *
     * @param  array<string, mixed>  $payload
     */
    public function handleMidtransWebhook(array $payload): Booking
    {
        $serverKey = trim((string) config('payment.midtrans.server_key', ''));
        if ($serverKey === '') {
            abort(403, 'Midtrans webhook server key belum dikonfigurasi.');
        }

        $orderId = (string) ($payload['order_id'] ?? '');
        $statusCode = (string) ($payload['status_code'] ?? '');
        $grossAmountRaw = (string) ($payload['gross_amount'] ?? '');
        $signatureKey = (string) ($payload['signature_key'] ?? '');

        $expectedSignature = hash('sha512', $orderId.$statusCode.$grossAmountRaw.$serverKey);
        if ($orderId === '' || $signatureKey === '' || ! hash_equals($expectedSignature, $signatureKey)) {
            abort(403, 'Signature Midtrans tidak valid.');
        }

        $transactionStatus = strtolower((string) ($payload['transaction_status'] ?? 'pending'));
        $fraudStatus = strtolower((string) ($payload['fraud_status'] ?? 'accept'));
        $grossAmount = (int) round((float) $grossAmountRaw);

        $isSettled = $transactionStatus === 'settlement'
            || ($transactionStatus === 'capture' && $fraudStatus === 'accept');

        return $this->reconcileWebhookBooking(
            reference: $orderId,
            gateway: 'midtrans',
            gatewayStatus: $transactionStatus,
            isSettled: $isSettled,
            amountPaid: $grossAmount,
        );
    }

    /**
     * Verify Xendit callback token and reconcile booking payment atomically.
     *
     * @param  array<string, mixed>  $payload
     */
    public function handleXenditWebhook(array $payload, ?string $callbackToken): Booking
    {
        $expectedToken = trim((string) config('payment.xendit.webhook_token', ''));
        if ($expectedToken === '' || $callbackToken === null || ! hash_equals($expectedToken, $callbackToken)) {
            abort(403, 'Token webhook Xendit tidak valid.');
        }

        $reference = (string) ($payload['external_id'] ?? ($payload['id'] ?? ''));
        if ($reference === '') {
            abort(422, 'Referensi transaksi Xendit tidak ditemukan.');
        }

        $rawStatus = strtoupper((string) ($payload['status'] ?? 'PENDING'));
        $amountPaid = (int) round((float) ($payload['paid_amount'] ?? ($payload['amount'] ?? 0)));
        $isSettled = in_array($rawStatus, ['PAID', 'SETTLED'], true);

        return $this->reconcileWebhookBooking(
            reference: $reference,
            gateway: 'xendit',
            gatewayStatus: strtolower($rawStatus),
            isSettled: $isSettled,
            amountPaid: $amountPaid,
        );
    }

    private function reconcileWebhookBooking(
        string $reference,
        string $gateway,
        string $gatewayStatus,
        bool $isSettled,
        int $amountPaid,
    ): Booking {
        return DB::transaction(function () use ($reference, $gateway, $gatewayStatus, $isSettled, $amountPaid): Booking {
            $booking = Booking::query()
                ->where('payment_reference', $reference)
                ->lockForUpdate()
                ->first();

            if ($booking === null) {
                $bookingCodePrefix = implode('-', array_slice(explode('-', $reference), 0, 3));
                $booking = Booking::query()
                    ->where('booking_code', $bookingCodePrefix)
                    ->lockForUpdate()
                    ->first();
            }

            if ($booking === null) {
                abort(404, 'Transaksi booking untuk referensi pembayaran ini tidak ditemukan.');
            }

            $settledStatuses = ['settlement', 'capture', 'paid', 'settled'];
            $alreadySettledForCurrentRef = $booking->payment_reference === $reference
                && in_array((string) $booking->payment_gateway_status, $settledStatuses, true)
                && $booking->payment_paid_at !== null;

            if ($isSettled && ! $alreadySettledForCurrentRef) {
                $nextPaid = min($booking->total_price, max(0, $booking->paid_amount) + max(0, $amountPaid));
                $nextPaymentStatus = ($nextPaid >= $booking->total_price && $booking->total_price > 0)
                    ? 'paid'
                    : 'dp';

                $booking->update([
                    'payment_gateway' => $gateway,
                    'payment_reference' => $reference,
                    'payment_gateway_status' => $gatewayStatus,
                    'payment_paid_at' => now(),
                    'paid_amount' => $nextPaid,
                    'dp_amount' => $nextPaymentStatus === 'dp' ? $nextPaid : $booking->dp_amount,
                    'payment_status' => $nextPaymentStatus,
                    'status' => $booking->status === 'pending' ? 'waiting_admin' : $booking->status,
                ]);
            } elseif (! $alreadySettledForCurrentRef) {
                $booking->update([
                    'payment_gateway' => $gateway,
                    'payment_gateway_status' => $gatewayStatus,
                ]);
            }

            return $booking->fresh() ?? $booking;
        });
    }
}
