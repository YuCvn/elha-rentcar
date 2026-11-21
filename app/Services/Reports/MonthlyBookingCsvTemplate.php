<?php

namespace App\Services\Reports;

use App\Models\Booking;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use stdClass;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MonthlyBookingCsvTemplate
{
    /**
     * Format month number (1-12) to Indonesian month name.
     */
    public static function indonesianMonthName(int $month): string
    {
        return match ($month) {
            1 => 'Januari',
            2 => 'Februari',
            3 => 'Maret',
            4 => 'April',
            5 => 'Mei',
            6 => 'Juni',
            7 => 'Juli',
            8 => 'Agustus',
            9 => 'September',
            10 => 'Oktober',
            11 => 'November',
            12 => 'Desember',
            default => (string) $month,
        };
    }

    /**
     * Stream a structured, Excel/Sheets-ready CSV report from a scoped Booking query.
     *
     * @param  Builder<Booking>  $query
     */
    public function stream(
        Builder $query,
        string $periodLabel,
        string $filename,
        string $template = 'detailed',
        string $format = 'excel',
        ?string $exportedBy = null,
    ): StreamedResponse {
        $resolvedTemplate = in_array($template, ['detailed', 'financial'], true) ? $template : 'detailed';
        $resolvedFormat = in_array($format, ['excel', 'standard'], true) ? $format : 'excel';
        $delimiter = $resolvedFormat === 'standard' ? ',' : ';';

        $summary = $this->computeSummary((clone $query));

        return response()->streamDownload(function () use (
            $query,
            $periodLabel,
            $resolvedTemplate,
            $resolvedFormat,
            $delimiter,
            $exportedBy,
            $summary,
        ): void {
            $handle = fopen('php://output', 'w');
            if ($handle === false) {
                return;
            }

            // UTF-8 BOM ensures Excel automatically detects UTF-8 Indonesian characters
            fwrite($handle, "\xEF\xBB\xBF");

            // Explicit Excel separator hint guarantees proper column splitting regardless of Windows locale
            if ($resolvedFormat === 'excel') {
                fwrite($handle, "sep=;\r\n");
            }

            $templateLabel = $resolvedTemplate === 'financial'
                ? 'Ringkasan Keuangan (Akuntansi)'
                : 'Laporan Lengkap (Operasional & Keuangan)';
            $formatLabel = $resolvedFormat === 'standard'
                ? 'Standar / Google Sheets (Koma)'
                : 'Microsoft Excel (Titik Koma)';

            $downloadedAt = now()->timezone('Asia/Jakarta');
            $downloadedAtLabel = sprintf(
                '%02d %s %04d, %s WIB',
                $downloadedAt->day,
                self::indonesianMonthName($downloadedAt->month),
                $downloadedAt->year,
                $downloadedAt->format('H:i'),
            );

            // Section 1: Company Header & Metadata
            $this->writeRow($handle, ['ELHA RENT CAR SUBANG'], $delimiter);
            $this->writeRow($handle, ['LAPORAN REKAPITULASI TRANSAKSI & KEUANGAN RENTAL MOBIL'], $delimiter);
            $this->writeRow($handle, ['Periode Laporan', $periodLabel], $delimiter);
            $this->writeRow($handle, ['Template Laporan', $templateLabel], $delimiter);
            $this->writeRow($handle, ['Format Pemisah', $formatLabel], $delimiter);
            $this->writeRow($handle, ['Dicetak Oleh', $this->sanitizeCell($exportedBy ?? 'Owner')], $delimiter);
            $this->writeRow($handle, ['Waktu Unduh', $downloadedAtLabel], $delimiter);
            $this->writeRow($handle, [], $delimiter);

            // Section 2: Executive Period Summary
            $this->writeRow($handle, ['RINGKASAN EKSEKUTIF PERIODE'], $delimiter);
            $this->writeRow($handle, ['Indikator', 'Nilai', 'Keterangan'], $delimiter);
            $this->writeRow($handle, [
                'Total Pesanan',
                $summary['total_bookings'],
                "Aktif: {$summary['active_count']} | Selesai: {$summary['completed_count']} | Batal: {$summary['cancelled_count']}",
            ], $delimiter);
            $this->writeRow($handle, ['Total Kas Masuk Lunas (Rp)', $summary['paid_revenue'], 'Transaksi berstatus lunas'], $delimiter);
            $this->writeRow($handle, ['Total Kas Masuk DP (Rp)', $summary['dp_revenue'], 'Uang muka terverifikasi'], $delimiter);
            $this->writeRow($handle, ['Total Kas Masuk Gabungan (Rp)', $summary['paid_revenue'] + $summary['dp_revenue'], 'Total dana masuk (Lunas + DP)'], $delimiter);
            $this->writeRow($handle, ['Sisa Tagihan / Piutang (Rp)', $summary['outstanding_receivable'], 'Sisa pembayaran transaksi aktif'], $delimiter);
            $this->writeRow($handle, ['Total Nilai Transaksi Aktif (Rp)', $summary['potential_revenue'], 'Akumulasi nilai sewa non-batal'], $delimiter);
            $this->writeRow($handle, [], $delimiter);

            // Section 3: Transaction Details Table
            $this->writeRow($handle, ['RINCIAN DATA TRANSAKSI'], $delimiter);
            $this->writeRow($handle, $this->headersFor($resolvedTemplate), $delimiter);

            $rowNumber = 1;
            $streamedCount = 0;
            $totals = [
                'total_days' => 0,
                'car_subtotal' => 0,
                'driver_fee' => 0,
                'overtime_fee' => 0,
                'penalty_fee' => 0,
                'total_price' => 0,
                'cash_in' => 0,
                'outstanding' => 0,
                'security_deposit' => 0,
            ];

            $query->chunk(200, function (Collection $chunk) use (
                $handle,
                $resolvedTemplate,
                $delimiter,
                &$rowNumber,
                &$streamedCount,
                &$totals,
            ): void {
                foreach ($chunk as $booking) {
                    /** @var Booking $booking */
                    $streamedCount++;
                    $metrics = $this->extractRowMetrics($booking);

                    if ($booking->status !== 'cancelled') {
                        $totals['total_days'] += $booking->total_days;
                        $totals['car_subtotal'] += $metrics['car_subtotal'];
                        $totals['driver_fee'] += $metrics['driver_fee'];
                        $totals['overtime_fee'] += $metrics['overtime_fee'];
                        $totals['penalty_fee'] += $metrics['penalty_fee'];
                        $totals['total_price'] += $metrics['total_price'];
                        $totals['cash_in'] += $metrics['cash_in'];
                        $totals['outstanding'] += $metrics['outstanding'];
                        $totals['security_deposit'] += $metrics['security_deposit'];
                    }

                    $row = $resolvedTemplate === 'financial'
                        ? $this->buildFinancialRow($rowNumber++, $booking, $metrics)
                        : $this->buildDetailedRow($rowNumber++, $booking, $metrics);

                    $this->writeRow($handle, $row, $delimiter);
                }
            });

            if ($streamedCount === 0) {
                $this->writeRow($handle, ['-', 'Tidak ada transaksi pada periode ini.'], $delimiter);
            } else {
                $totalRow = $resolvedTemplate === 'financial'
                    ? $this->buildFinancialTotalRow($totals)
                    : $this->buildDetailedTotalRow($totals);

                $this->writeRow($handle, $totalRow, $delimiter);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Compute period executive metrics directly in SQL without loading rows into RAM.
     *
     * @param  Builder<Booking>  $query
     * @return array{
     *     total_bookings: int,
     *     active_count: int,
     *     completed_count: int,
     *     cancelled_count: int,
     *     paid_revenue: int,
     *     dp_revenue: int,
     *     potential_revenue: int,
     *     outstanding_receivable: int
     * }
     */
    private function computeSummary(Builder $query): array
    {
        $dpExpr = 'COALESCE(NULLIF(paid_amount, 0), NULLIF(dp_amount, 0), ROUND(total_price * 0.5, 0))';

        /** @var stdClass|null $row */
        $row = $query
            ->toBase()
            ->reorder()
            ->selectRaw(
                'COUNT(*) as total_bookings, '
                ."COALESCE(SUM(CASE WHEN status IN ('pending', 'waiting_admin', 'confirmed', 'ongoing') THEN 1 ELSE 0 END), 0) as active_count, "
                ."COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) as completed_count, "
                ."COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) as cancelled_count, "
                ."COALESCE(SUM(CASE WHEN payment_status = 'paid' AND status != 'cancelled' THEN COALESCE(NULLIF(paid_amount, 0), total_price) ELSE 0 END), 0) as paid_revenue, "
                ."COALESCE(SUM(CASE WHEN payment_status = 'dp' AND status != 'cancelled' THEN {$dpExpr} ELSE 0 END), 0) as dp_revenue, "
                ."COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_price ELSE 0 END), 0) as potential_revenue, "
                ."COALESCE(SUM(CASE WHEN status = 'cancelled' OR payment_status = 'paid' THEN 0 "
                ."WHEN payment_status = 'dp' THEN CASE WHEN total_price > {$dpExpr} THEN total_price - {$dpExpr} ELSE 0 END "
                .'ELSE total_price END), 0) as outstanding_receivable',
            )
            ->first();

        return [
            'total_bookings' => (int) ($row->total_bookings ?? 0),
            'active_count' => (int) ($row->active_count ?? 0),
            'completed_count' => (int) ($row->completed_count ?? 0),
            'cancelled_count' => (int) ($row->cancelled_count ?? 0),
            'paid_revenue' => (int) ($row->paid_revenue ?? 0),
            'dp_revenue' => (int) round((float) ($row->dp_revenue ?? 0)),
            'potential_revenue' => (int) ($row->potential_revenue ?? 0),
            'outstanding_receivable' => (int) round((float) ($row->outstanding_receivable ?? 0)),
        ];
    }

    /**
     * @return array<int, string>
     */
    private function headersFor(string $template): array
    {
        if ($template === 'financial') {
            return [
                'No',
                'Kode Booking',
                'Periode Sewa',
                'Nama Penyewa',
                'Unit & Plat',
                'Durasi (Hari)',
                'Subtotal Unit (Rp)',
                'Biaya Sopir (Rp)',
                'Overtime & Denda (Rp)',
                'Total Tagihan (Rp)',
                'Kas Masuk (Rp)',
                'Sisa Tagihan (Rp)',
                'Metode Bayar',
                'Status Bayar',
                'Status Pesanan',
            ];
        }

        return [
            'No',
            'Kode Booking',
            'Tanggal Pesan',
            'Staf Penanggung Jawab',
            'Nama Penyewa',
            'No. WhatsApp',
            'Alamat Domisili',
            'NIK KTP',
            'No. SIM A',
            'No. KK',
            'Unit Kendaraan',
            'Plat Nomor',
            'Tgl Mulai',
            'Tgl Selesai',
            'Jam Ambil - Kembali',
            'Durasi (Hari)',
            'Layanan',
            'Tarif/Hari (Rp)',
            'Subtotal Unit (Rp)',
            'Biaya Sopir (Rp)',
            'Overtime (Rp)',
            'Denda/Penalti (Rp)',
            'Total Tagihan (Rp)',
            'Kas Masuk / DP (Rp)',
            'Sisa Tagihan (Rp)',
            'Uang Jaminan (Rp)',
            'Status Deposit',
            'Metode Bayar',
            'Status Bayar',
            'Status Pesanan',
            'Odometer (KM)',
            'Catatan',
        ];
    }

    /**
     * @return array{
     *     car_subtotal: int,
     *     driver_fee: int,
     *     overtime_fee: int,
     *     penalty_fee: int,
     *     total_price: int,
     *     cash_in: int,
     *     outstanding: int,
     *     security_deposit: int
     * }
     */
    private function extractRowMetrics(Booking $booking): array
    {
        $carSubtotal = $booking->car_price_per_day * $booking->total_days;
        $driverFee = $booking->driver_fee_total;
        $overtimeFee = (int) ($booking->overtime_fee ?? 0);
        $penaltyFee = (int) ($booking->penalty_fee ?? 0);
        $totalPrice = $booking->total_price;
        $securityDeposit = (int) ($booking->security_deposit ?? 0);

        if ($booking->status === 'cancelled' || $booking->payment_status === 'refunded') {
            $cashIn = 0;
        } elseif ($booking->payment_status === 'paid') {
            $cashIn = $booking->paid_amount > 0 ? (int) $booking->paid_amount : $totalPrice;
        } elseif ($booking->payment_status === 'dp') {
            $cashIn = $booking->getEffectiveDpAmount();
        } else {
            $cashIn = (int) ($booking->paid_amount ?? 0);
        }

        $outstanding = $booking->status === 'cancelled'
            ? 0
            : max(0, $totalPrice - $cashIn);

        return [
            'car_subtotal' => $carSubtotal,
            'driver_fee' => $driverFee,
            'overtime_fee' => $overtimeFee,
            'penalty_fee' => $penaltyFee,
            'total_price' => $totalPrice,
            'cash_in' => $cashIn,
            'outstanding' => $outstanding,
            'security_deposit' => $securityDeposit,
        ];
    }

    /**
     * @param  array{
     *     car_subtotal: int,
     *     driver_fee: int,
     *     overtime_fee: int,
     *     penalty_fee: int,
     *     total_price: int,
     *     cash_in: int,
     *     outstanding: int,
     *     security_deposit: int
     * }  $metrics
     * @return array<int, int|string>
     */
    private function buildDetailedRow(int $rowNumber, Booking $booking, array $metrics): array
    {
        $pickupTime = $booking->pickup_time ?? '08:00';
        $returnTime = $booking->return_time ?? '08:00';

        return [
            $rowNumber,
            $booking->booking_code,
            $booking->created_at ? $booking->created_at->format('d/m/Y H:i') : '-',
            $this->sanitizeCell($booking->user !== null ? $booking->user->name : 'Pemesanan Publik'),
            $this->sanitizeCell($booking->customer_name),
            $this->formatPhone($booking->customer_phone),
            $this->sanitizeCell($booking->customer_address ?? '-'),
            $this->formatIdentityNumber($booking->customer_ktp_number ?? $booking->customer_identity_number),
            $this->formatIdentityNumber($booking->customer_sim_number),
            $this->formatIdentityNumber($booking->customer_kk_number),
            $this->sanitizeCell($booking->car !== null ? $booking->car->name : '-'),
            $this->sanitizeCell($booking->car !== null ? $booking->car->license_plate : '-'),
            $booking->start_date->format('d/m/Y'),
            $booking->end_date->format('d/m/Y'),
            "{$pickupTime} - {$returnTime}",
            $booking->total_days,
            $booking->with_driver ? 'Dengan Sopir' : 'Lepas Kunci',
            $booking->car_price_per_day,
            $metrics['car_subtotal'],
            $metrics['driver_fee'],
            $metrics['overtime_fee'],
            $metrics['penalty_fee'],
            $metrics['total_price'],
            $metrics['cash_in'],
            $metrics['outstanding'],
            $metrics['security_deposit'],
            $this->depositStatusLabel($booking->deposit_status),
            $this->paymentMethodLabel($booking->payment_method),
            $this->paymentStatusLabel($booking->payment_status),
            $this->bookingStatusLabel($booking->status),
            $this->formatOdometer($booking),
            $this->sanitizeCell($booking->marketing_notes ?? $booking->notes ?? '-'),
        ];
    }

    /**
     * @param  array{
     *     car_subtotal: int,
     *     driver_fee: int,
     *     overtime_fee: int,
     *     penalty_fee: int,
     *     total_price: int,
     *     cash_in: int,
     *     outstanding: int,
     *     security_deposit: int
     * }  $metrics
     * @return array<int, int|string>
     */
    private function buildFinancialRow(int $rowNumber, Booking $booking, array $metrics): array
    {
        $unitLabel = $booking->car !== null
            ? "{$booking->car->name} ({$booking->car->license_plate})"
            : '-';

        return [
            $rowNumber,
            $booking->booking_code,
            $booking->start_date->format('d/m/Y').' - '.$booking->end_date->format('d/m/Y'),
            $this->sanitizeCell($booking->customer_name),
            $this->sanitizeCell($unitLabel),
            $booking->total_days,
            $metrics['car_subtotal'],
            $metrics['driver_fee'],
            $metrics['overtime_fee'] + $metrics['penalty_fee'],
            $metrics['total_price'],
            $metrics['cash_in'],
            $metrics['outstanding'],
            $this->paymentMethodLabel($booking->payment_method),
            $this->paymentStatusLabel($booking->payment_status),
            $this->bookingStatusLabel($booking->status),
        ];
    }

    /**
     * @param  array<string, int>  $totals
     * @return array<int, int|string>
     */
    private function buildDetailedTotalRow(array $totals): array
    {
        return [
            '',
            'TOTAL (NON-BATAL)',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            $totals['total_days'],
            '',
            '',
            $totals['car_subtotal'],
            $totals['driver_fee'],
            $totals['overtime_fee'],
            $totals['penalty_fee'],
            $totals['total_price'],
            $totals['cash_in'],
            $totals['outstanding'],
            $totals['security_deposit'],
            '',
            '',
            '',
            '',
            '',
            '',
        ];
    }

    /**
     * @param  array<string, int>  $totals
     * @return array<int, int|string>
     */
    private function buildFinancialTotalRow(array $totals): array
    {
        return [
            '',
            'TOTAL (NON-BATAL)',
            '',
            '',
            '',
            $totals['total_days'],
            $totals['car_subtotal'],
            $totals['driver_fee'],
            $totals['overtime_fee'] + $totals['penalty_fee'],
            $totals['total_price'],
            $totals['cash_in'],
            $totals['outstanding'],
            '',
            '',
            '',
        ];
    }

    /**
     * Collapse newlines to maintain single-row integrity and neutralize CSV formula injection.
     */
    private function sanitizeCell(string|int|float|null $value): string
    {
        $text = preg_replace('/\r\n|\r|\n/', ' | ', trim((string) ($value ?? '')));
        $clean = $text ?? '';

        if ($clean !== '' && in_array($clean[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'".$clean;
        }

        return $clean;
    }

    /**
     * Format phone numbers with dashes so Excel preserves leading zeros without scientific notation.
     */
    private function formatPhone(?string $phone): string
    {
        $compact = preg_replace('/[\s\-]/', '', trim((string) ($phone ?? '')));
        if ($compact === null || $compact === '') {
            return '-';
        }

        if (preg_match('/^08\d{8,12}$/', $compact) === 1) {
            return substr($compact, 0, 4).'-'.substr($compact, 4, 4).'-'.substr($compact, 8);
        }

        if (preg_match('/^(\+?62)(8\d{8,12})$/', $compact, $matches) === 1) {
            $local = $matches[2];

            return $matches[1].' '.substr($local, 0, 3).'-'.substr($local, 3, 4).'-'.substr($local, 7);
        }

        return $this->sanitizeCell($compact);
    }

    /**
     * Group 12-16 digit identity numbers into 4-digit blocks so Excel keeps full digit precision.
     */
    private function formatIdentityNumber(?string $number): string
    {
        $trimmed = trim((string) ($number ?? ''));
        if ($trimmed === '') {
            return '-';
        }

        if (preg_match('/^\d{12,16}$/', $trimmed) === 1) {
            return trim(chunk_split($trimmed, 4, ' '));
        }

        return $this->sanitizeCell($trimmed);
    }

    private function formatOdometer(Booking $booking): string
    {
        if ($booking->initial_odometer !== null && $booking->final_odometer !== null) {
            return number_format($booking->initial_odometer, 0, ',', '.').' -> '.number_format($booking->final_odometer, 0, ',', '.');
        }

        if ($booking->initial_odometer !== null) {
            return number_format($booking->initial_odometer, 0, ',', '.').' -> -';
        }

        return '-';
    }

    private function bookingStatusLabel(string $status): string
    {
        return match ($status) {
            'pending' => 'Pesanan Baru',
            'waiting_admin' => 'Menunggu Konfirmasi',
            'confirmed' => 'Terkonfirmasi',
            'ongoing' => 'Sedang Berjalan',
            'completed' => 'Selesai',
            'cancelled' => 'Dibatalkan',
            default => strtoupper($status),
        };
    }

    private function paymentStatusLabel(string $paymentStatus): string
    {
        return match ($paymentStatus) {
            'unpaid' => 'Belum Bayar',
            'dp' => 'Sudah DP',
            'paid' => 'Lunas',
            'refunded' => 'Refund',
            default => strtoupper($paymentStatus),
        };
    }

    private function paymentMethodLabel(string $method): string
    {
        return match ($method) {
            'transfer_bank' => 'Transfer Bank',
            'qris' => 'QRIS',
            'ewallet' => 'E-Wallet',
            'cash' => 'Tunai',
            default => strtoupper($method),
        };
    }

    private function depositStatusLabel(?string $depositStatus): string
    {
        return match ($depositStatus) {
            'held' => 'Ditahan',
            'returned' => 'Dikembalikan',
            'forfeited' => 'Dipotong / Hangus',
            'none', null, '' => '-',
            default => strtoupper($depositStatus),
        };
    }

    /**
     * Write a single CSV row using RFC 4180 quoting and Windows CRLF line endings.
     *
     * @param  resource  $handle
     * @param  array<int, int|float|string|null>  $fields
     */
    private function writeRow($handle, array $fields, string $delimiter): void
    {
        fputcsv($handle, $fields, $delimiter, '"', '', "\r\n");
    }
}
