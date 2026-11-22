<?php

namespace App\Http\Resources;

use App\Models\Booking;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Booking
 */
class PublicBookingResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * Membatasi data booking untuk endpoint publik (UU No. 27/2022 tentang PDP):
     * - Menghapus seluruh data identitas sensitif (NIK KTP, SIM A, KK, alamat, email)
     * - Menghapus path/URL dokumen privat (foto KTP, SIM, KK, bukti transfer)
     * - Menghapus catatan internal staf (marketing_notes, notes, user_id)
     * - Memasking nomor telepon pelanggan
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'booking_code' => $this->booking_code,
            'car_id' => $this->car_id,
            'customer_name' => $this->customer_name,
            'customer_phone' => self::maskPhone((string) $this->customer_phone),
            'start_date' => $this->start_date->format('Y-m-d'),
            'end_date' => $this->end_date->format('Y-m-d'),
            'pickup_time' => $this->pickup_time ?? '08:00',
            'return_time' => $this->return_time ?? '08:00',
            'total_days' => $this->total_days,
            'with_driver' => (bool) $this->with_driver,
            'pickup_location' => $this->pickup_location,
            'return_location' => $this->return_location,
            'car_price_per_day' => $this->car_price_per_day,
            'driver_fee_total' => $this->driver_fee_total,
            'overtime_fee' => $this->overtime_fee ?? 0,
            'total_price' => $this->total_price,
            'dp_amount' => $this->dp_amount,
            'paid_amount' => $this->paid_amount ?? 0,
            'status' => $this->status,
            'payment_status' => $this->payment_status,
            'payment_method' => $this->payment_method,
            'has_payment_proof' => $this->payment_proof_url !== null && $this->payment_proof_url !== '',
            'payment_gateway' => $this->payment_gateway,
            'payment_reference' => $this->payment_reference,
            'payment_checkout_url' => $this->payment_checkout_url,
            'payment_expires_at' => $this->payment_expires_at?->toIso8601String(),
            'payment_gateway_status' => $this->payment_gateway_status,
            'driver_name' => $this->whenLoaded('driver', fn (): ?string => $this->driver?->name),
            'is_locked' => $this->is_locked,
            'car' => $this->whenLoaded('car', function (): ?array {
                if ($this->car === null) {
                    return null;
                }

                return [
                    'id' => $this->car->id,
                    'name' => $this->car->name,
                    'brand' => $this->car->brand,
                    'category' => $this->car->category,
                    'license_plate' => $this->car->license_plate,
                    'year' => $this->car->year,
                    'transmission' => $this->car->transmission,
                    'fuel_type' => $this->car->fuel_type,
                    'seats' => $this->car->seats,
                    'price_per_day' => $this->car->price_per_day,
                    'with_driver_price' => $this->car->with_driver_price,
                    'status' => $this->car->status,
                    'image_url' => $this->car->image_url,
                ];
            }),
        ];
    }

    /**
     * Memasking nomor telepon pelanggan agar tidak terekspos utuh di endpoint publik.
     * Contoh: "081987654321" -> "0819****4321"
     */
    public static function maskPhone(string $phone): string
    {
        $clean = trim($phone);
        $length = strlen($clean);

        if ($length <= 4) {
            return str_repeat('*', $length);
        }

        if ($length <= 7) {
            return substr($clean, 0, 2).str_repeat('*', $length - 4).substr($clean, -2);
        }

        $prefixLen = 4;
        $suffixLen = min(4, max(2, $length - $prefixLen - 2));
        $maskedCount = max(4, $length - $prefixLen - $suffixLen);

        return substr($clean, 0, $prefixLen).str_repeat('*', $maskedCount).substr($clean, -$suffixLen);
    }
}
