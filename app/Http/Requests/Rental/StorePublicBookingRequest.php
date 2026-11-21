<?php

namespace App\Http\Requests\Rental;

use Carbon\Carbon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StorePublicBookingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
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
            'website' => ['nullable', 'string', 'max:0'],
            'honeypot' => ['nullable', 'string', 'max:0'],
            'car_id' => ['required', 'integer', 'exists:cars,id'],
            'plate_option' => ['nullable', 'string', Rule::in(['free', 'any', 'specific'])],
            'customer_name' => ['required', 'string', 'min:3', 'max:120'],
            'customer_phone' => ['required', 'string', 'regex:/^(?:\+62|62|0)8[0-9]{8,12}$/'],
            'customer_email' => ['nullable', 'email', 'max:120'],
            'customer_address' => ['required', 'string', 'min:5', 'max:500'],
            'start_date' => ['required', 'date', 'after_or_equal:today'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'pickup_time' => ['nullable', 'date_format:H:i'],
            'return_time' => ['nullable', 'date_format:H:i'],
            'with_driver' => ['nullable', 'boolean'],
            'pickup_location' => ['nullable', 'string', 'max:200'],
            'return_location' => ['nullable', 'string', 'max:200'],
            'payment_method' => ['nullable', 'string', Rule::in(['qris', 'transfer_bank', 'ewallet', 'cash'])],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'website.max' => 'Permintaan terdeteksi sebagai aktivitas otomatis.',
            'honeypot.max' => 'Permintaan terdeteksi sebagai aktivitas otomatis.',
            'car_id.required' => 'Pilih kendaraan terlebih dahulu.',
            'car_id.exists' => 'Kendaraan yang dipilih tidak ditemukan.',
            'customer_name.required' => 'Nama lengkap penyewa wajib diisi.',
            'customer_name.min' => 'Nama lengkap penyewa minimal 3 karakter.',
            'customer_phone.required' => 'Nomor WhatsApp/HP wajib diisi.',
            'customer_phone.regex' => 'Format nomor WhatsApp/HP tidak valid (gunakan awalan 08, 628, atau +628).',
            'customer_email.email' => 'Format alamat email tidak valid.',
            'customer_address.required' => 'Alamat domisili wajib diisi.',
            'customer_address.min' => 'Alamat domisili minimal 5 karakter.',
            'start_date.required' => 'Tanggal mulai sewa wajib diisi.',
            'start_date.after_or_equal' => 'Tanggal mulai sewa tidak boleh di masa lalu.',
            'end_date.required' => 'Tanggal selesai sewa wajib diisi.',
            'end_date.after_or_equal' => 'Tanggal selesai harus sama atau setelah tanggal mulai sewa.',
            'pickup_time.date_format' => 'Format jam ambil harus HH:MM (contoh 08:00).',
            'return_time.date_format' => 'Format jam kembali harus HH:MM (contoh 17:00).',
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

                if ($start->diffInDays($end) > 30) {
                    $validator->errors()->add(
                        'end_date',
                        'Durasi sewa pemesanan online maksimal 30 hari. Untuk sewa bulanan atau korporasi, hubungi tim Marketing kami.',
                    );
                }
            },
        ];
    }
}
