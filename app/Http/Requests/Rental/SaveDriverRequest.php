<?php

namespace App\Http\Requests\Rental;

use App\Models\Driver;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveDriverRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isAdmin() ?? false;
    }

    protected function prepareForValidation(): void
    {
        $updates = [];

        if ($this->has('phone')) {
            $updates['phone'] = preg_replace('/[\s\-]/', '', trim((string) $this->input('phone')));
        }

        if ($this->has('license_number')) {
            $updates['license_number'] = strtoupper(preg_replace('/\s+/', '', trim((string) $this->input('license_number'))) ?? '');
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
        /** @var Driver|null $driver */
        $driver = $this->route('driver');

        $uniqueLicenseRule = Rule::unique('drivers', 'license_number')->whereNull('deleted_at');
        if ($driver !== null) {
            $uniqueLicenseRule->ignore($driver->id);
        }

        return [
            'name' => ['required', 'string', 'min:3', 'max:120'],
            'phone' => ['required', 'string', 'regex:/^(?:\+62|62|0)8[0-9]{8,12}$/'],
            'license_number' => ['required', 'string', 'min:8', 'max:40', $uniqueLicenseRule],
            'license_type' => ['required', 'string', Rule::in(['SIM A', 'SIM A Umum', 'SIM B1', 'SIM B1 Umum'])],
            'status' => ['required', 'string', Rule::in(['available', 'on_duty', 'off_duty'])],
            'daily_commission_rate' => ['required', 'integer', 'min:0', 'max:5000000'],
            'address' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama lengkap sopir wajib diisi.',
            'name.min' => 'Nama sopir minimal 3 karakter.',
            'phone.required' => 'Nomor WhatsApp sopir wajib diisi.',
            'phone.regex' => 'Format nomor WhatsApp sopir tidak valid (gunakan awalan 08, 628, atau +628).',
            'license_number.required' => 'Nomor SIM sopir wajib diisi.',
            'license_number.min' => 'Nomor SIM sopir minimal 8 karakter.',
            'license_number.unique' => 'Nomor SIM tersebut sudah terdaftar pada sopir aktif lain.',
            'license_type.in' => 'Jenis SIM tidak valid.',
            'status.in' => 'Status sopir tidak valid.',
            'daily_commission_rate.required' => 'Tarif komisi harian sopir wajib diisi.',
            'daily_commission_rate.min' => 'Tarif komisi harian tidak boleh negatif.',
        ];
    }
}
