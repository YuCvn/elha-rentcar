<?php

namespace App\Http\Requests\Rental;

use App\Models\Booking;
use Carbon\Carbon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreInternalBookingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', Booking::class) ?? false;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('customer_phone')) {
            $cleanPhone = preg_replace('/[\s\-]/', '', (string) $this->input('customer_phone'));
            $this->merge(['customer_phone' => $cleanPhone]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'car_id' => ['required', 'integer', 'exists:cars,id'],
            'plate_option' => ['nullable', 'string', Rule::in(['free', 'any', 'specific'])],
            'customer_name' => ['required', 'string', 'min:3', 'max:120'],
            'customer_phone' => ['required', 'string', 'regex:/^(?:\+62|62|0)8[0-9]{8,12}$/'],
            'customer_email' => ['nullable', 'email', 'max:120'],
            'customer_address' => ['nullable', 'string', 'min:5', 'max:500'],
            'customer_identity_number' => ['nullable', 'string', 'regex:/^[0-9]{16}$/'],
            'start_date' => ['required', 'date', 'after_or_equal:today'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'pickup_time' => ['nullable', 'date_format:H:i'],
            'return_time' => ['nullable', 'date_format:H:i'],
            'with_driver' => ['nullable', 'boolean'],
            'pickup_location' => ['nullable', 'string', 'max:200'],
            'return_location' => ['nullable', 'string', 'max:200'],
            'payment_method' => ['nullable', 'string', Rule::in(['qris', 'transfer_bank', 'ewallet', 'cash'])],
            'payment_status' => ['nullable', 'string', Rule::in(['unpaid', 'dp', 'paid'])],
            'dp_amount' => ['nullable', 'integer', 'min:0'],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'car_id.required' => 'Pilih armada mobil terlebih dahulu.',
            'car_id.exists' => 'Armada yang dipilih tidak ditemukan.',
            'customer_name.required' => 'Nama penyewa wajib diisi.',
            'customer_phone.required' => 'Nomor HP/WhatsApp penyewa wajib diisi.',
            'customer_phone.regex' => 'Format nomor HP tidak valid (gunakan format Indonesia 08xx / 628xx).',
            'customer_address.required' => 'Alamat penyewa wajib diisi.',
            'customer_address.min' => 'Alamat penyewa minimal 5 karakter.',
            'start_date.after_or_equal' => 'Tanggal mulai sewa tidak boleh lebih awal dari hari ini.',
            'end_date.after_or_equal' => 'Tanggal kembali harus sama atau setelah tanggal mulai.',
            'pickup_time.date_format' => 'Format jam ambil harus HH:MM.',
            'return_time.date_format' => 'Format jam kembali harus HH:MM.',
        ];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->hasAny(['start_date', 'end_date'])) {
                    return;
                }

                $startRaw = $this->input('start_date');
                $endRaw = $this->input('end_date');

                if (! is_string($startRaw) || ! is_string($endRaw) || $startRaw === '' || $endRaw === '') {
                    return;
                }

                $start = Carbon::parse($startRaw)->startOfDay();
                $end = Carbon::parse($endRaw)->startOfDay();

                if ($start->diffInDays($end) > 365) {
                    $validator->errors()->add(
                        'end_date',
                        'Durasi sewa per transaksi maksimal 365 hari.',
                    );
                }
            },
        ];
    }
}
