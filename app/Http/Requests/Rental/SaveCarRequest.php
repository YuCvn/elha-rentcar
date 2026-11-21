<?php

namespace App\Http\Requests\Rental;

use App\Models\Car;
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
            'image_url' => ['nullable', 'string', 'url:http,https', 'max:500'],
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
            'image_url.url' => 'URL foto mobil harus diawali http:// atau https://.',
        ];
    }
}
