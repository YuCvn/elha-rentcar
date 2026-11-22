<?php

namespace App\Http\Requests\Rental;

use App\Models\Car;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveCarRequest extends FormRequest
{
    public function authorize(): bool
    {
        $car = $this->route('car');

        if ($car instanceof Car) {
            return $this->user()?->can('update', $car) ?? false;
        }

        return $this->user()?->can('create', Car::class) ?? false;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('license_plate') && $this->input('license_plate') !== null) {
            $this->merge([
                'license_plate' => strtoupper(trim((string) $this->input('license_plate'))),
            ]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $car = $this->route('car');
        $uniquePlateRule = ($car instanceof Car
            ? Rule::unique('cars', 'license_plate')->ignore($car->id)
            : Rule::unique('cars', 'license_plate'))
            ->whereNull('deleted_at');

        return [
            'name' => ['required', 'string', 'max:120'],
            'brand' => ['required', 'string', 'max:60'],
            'category' => ['required', 'string', Rule::in(['MPV', 'SUV', 'City Car', 'Sedan', 'Luxury', 'EV'])],
            'license_plate' => ['required', 'string', 'max:25', $uniquePlateRule],
            'year' => ['required', 'integer', 'min:2010', 'max:2030'],
            'transmission' => ['required', 'string', Rule::in(['Automatic', 'Manual'])],
            'fuel_type' => ['required', 'string', Rule::in(['Bensin', 'Diesel', 'Hybrid', 'Listrik'])],
            'seats' => ['required', 'integer', 'min:2', 'max:20'],
            'price_per_day' => ['required', 'integer', 'min:100000'],
            'with_driver_price' => ['required', 'integer', 'min:0'],
            'status' => ['required', 'string', Rule::in(['available', 'rented', 'maintenance'])],
            'image_file' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
            'remove_image' => ['nullable', 'boolean'],
            'image_url' => [
                'nullable',
                'string',
                'max:500',
                function (string $attribute, mixed $value, Closure $fail): void {
                    if (! is_string($value) || trim($value) === '') {
                        return;
                    }

                    $trimmed = trim($value);
                    if (preg_match('/^\/(?:images|storage)\/cars\/[A-Za-z0-9_\-]+\.(?:jpg|jpeg|png|webp|svg)$/i', $trimmed) === 1) {
                        return;
                    }

                    $scheme = strtolower((string) parse_url($trimmed, PHP_URL_SCHEME));
                    if (filter_var($trimmed, FILTER_VALIDATE_URL) !== false && in_array($scheme, ['http', 'https'], true)) {
                        return;
                    }

                    $fail('Foto armada harus berupa file gambar yang valid atau URL http:// / https:// yang sah.');
                },
            ],
            'description' => ['nullable', 'string', 'max:1000'],
            'features_text' => ['nullable', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.required' => 'Nama mobil wajib diisi.',
            'brand.required' => 'Merek mobil wajib diisi.',
            'license_plate.unique' => 'Nomor polisi sudah terdaftar pada armada lain.',
            'price_per_day.min' => 'Tarif sewa per hari minimal Rp 100.000.',
            'image_file.image' => 'File foto armada harus berupa gambar yang valid.',
            'image_file.mimes' => 'Format foto armada harus JPG, JPEG, PNG, atau WEBP.',
            'image_file.max' => 'Ukuran file foto armada maksimal 4 MB.',
        ];
    }
}
