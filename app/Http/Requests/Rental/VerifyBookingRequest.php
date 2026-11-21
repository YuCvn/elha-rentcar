<?php

namespace App\Http\Requests\Rental;

use App\Models\Booking;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class VerifyBookingRequest extends FormRequest
{
    public function authorize(): bool
    {
        $booking = $this->route('booking');

        return $booking instanceof Booking && ($this->user()?->can('verify', $booking) ?? false);
    }

    protected function prepareForValidation(): void
    {
        $updates = [];

        if ($this->has('customer_phone') && $this->input('customer_phone') !== null) {
            $updates['customer_phone'] = preg_replace('/[\s\-]/', '', (string) $this->input('customer_phone'));
        }

        foreach (['customer_ktp_number', 'customer_sim_number', 'customer_kk_number'] as $docField) {
            if ($this->has($docField) && $this->input($docField) !== null) {
                $updates[$docField] = preg_replace('/\D/', '', (string) $this->input($docField));
            }
        }

        if ($updates !== []) {
            $this->merge($updates);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'car_id' => ['nullable', 'integer', 'exists:cars,id'],
            'customer_name' => ['nullable', 'string', 'max:120'],
            'customer_phone' => ['nullable', 'string', 'regex:/^(?:\+62|62|0)8[0-9]{8,12}$/'],
            'customer_email' => ['nullable', 'email', 'max:120'],
            'customer_address' => ['nullable', 'string', 'min:5', 'max:500'],
            'customer_ktp_number' => ['required', 'string', 'regex:/^[0-9]{16}$/'],
            'customer_sim_number' => ['required', 'string', 'regex:/^[0-9]{12,16}$/'],
            'customer_kk_number' => ['required', 'string', 'regex:/^[0-9]{16}$/'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'pickup_time' => ['nullable', 'date_format:H:i'],
            'return_time' => ['nullable', 'date_format:H:i'],
            'with_driver' => ['nullable', 'boolean'],
            'pickup_location' => ['nullable', 'string', 'max:200'],
            'return_location' => ['nullable', 'string', 'max:200'],
            'payment_method' => ['required', 'string', Rule::in(['qris', 'transfer_bank', 'ewallet', 'cash'])],
            'payment_status' => ['required', 'string', Rule::in(['dp', 'paid'])],
            'dp_amount' => ['nullable', 'integer', 'min:1'],
            'marketing_notes' => ['nullable', 'string', 'max:1000'],
            'ktp_photo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
            'sim_photo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
            'kk_photo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
            'payment_proof' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'customer_phone.regex' => 'Format nomor HP tidak valid (gunakan awalan 08, 628, atau +628).',
            'customer_ktp_number.required' => 'Nomor NIK KTP penyewa wajib diisi.',
            'customer_ktp_number.regex' => 'Nomor NIK KTP wajib terdiri dari tepat 16 digit angka.',
            'customer_sim_number.required' => 'Nomor SIM A penyewa wajib diisi.',
            'customer_sim_number.regex' => 'Nomor SIM A wajib terdiri dari 12 hingga 16 digit angka.',
            'customer_kk_number.required' => 'Nomor Kartu Keluarga wajib diisi.',
            'customer_kk_number.regex' => 'Nomor Kartu Keluarga wajib terdiri dari tepat 16 digit angka.',
            'end_date.after_or_equal' => 'Tanggal selesai harus sama atau setelah tanggal mulai sewa.',
            'payment_method.required' => 'Metode pembayaran wajib dipilih.',
            'payment_status.required' => 'Status pembayaran wajib dipilih.',
        ];
    }
}
