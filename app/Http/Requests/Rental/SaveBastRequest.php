<?php

namespace App\Http\Requests\Rental;

use App\Models\Booking;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class SaveBastRequest extends FormRequest
{
    public function authorize(): bool
    {
        $booking = $this->route('booking');

        return $booking instanceof Booking && ($this->user()?->can('saveBast', $booking) ?? false);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'initial_odometer' => ['nullable', 'integer', 'min:0', 'max:2000000'],
            'final_odometer' => ['nullable', 'integer', 'min:0', 'max:2000000'],
            'initial_fuel_level' => ['nullable', 'string', 'max:30'],
            'final_fuel_level' => ['nullable', 'string', 'max:30'],
            'security_deposit' => ['nullable', 'integer', 'min:0'],
            'deposit_status' => ['nullable', 'string', Rule::in(['none', 'held', 'returned', 'forfeited'])],
            'penalty_fee' => ['nullable', 'integer', 'min:0'],
            'penalty_paid' => ['nullable', 'boolean'],
            'overtime_hours' => ['nullable', 'integer', 'min:0', 'max:240'],
            'handover_notes' => ['nullable', 'string', 'max:1000'],
            'damage_notes' => ['nullable', 'string', 'max:1000'],
            'handover_photo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
            'return_photo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
            'target_status' => ['nullable', 'string', Rule::in(['ongoing', 'completed'])],
        ];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $booking = $this->route('booking');

                if (! $booking instanceof Booking) {
                    return;
                }

                $rawInitial = $this->input('initial_odometer');
                $rawFinal = $this->input('final_odometer');

                $initial = ($rawInitial !== null && $rawInitial !== '')
                    ? (int) $rawInitial
                    : $booking->initial_odometer;

                $final = ($rawFinal !== null && $rawFinal !== '')
                    ? (int) $rawFinal
                    : null;

                if ($final !== null && $initial !== null && $final < $initial) {
                    $validator->errors()->add(
                        'final_odometer',
                        'Kilometer akhir tidak boleh lebih kecil dari kilometer awal serah terima ('.$initial.' km).',
                    );
                }
            },
        ];
    }
}
