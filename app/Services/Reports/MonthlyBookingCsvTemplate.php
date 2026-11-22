<?php

namespace App\Services\Reports;

use App\Models\Booking;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Symfony\Component\HttpFoundation\StreamedResponse;

class MonthlyBookingCsvTemplate
{
    public function __construct(
        private readonly MonthlyBookingReportData $reportData,
    ) {}

    /**
     * Delegate Indonesian month formatting cleanly for existing callers.
     */
    public static function indonesianMonthName(int $month): string
    {
        return MonthlyBookingReportData::indonesianMonthName($month);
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

        $summary = $this->reportData->computeSummary((clone $query));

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

            if ($resolvedFormat === 'excel') {
                fwrite($handle, "sep=;\r\n");
            }

            $templateLabel = $resolvedTemplate === 'financial'
                ? 'Ringkasan Keuangan (Akuntansi)'
                : 'Laporan Lengkap (Operasional & Keuangan)';
            $formatLabel = $resolvedFormat === 'standard'
                ? 'Standar / Google Sheets (Koma)'
                : 'Microsoft Excel (Titik Koma)';

            $this->writeRow($handle, ['ELHA RENT CAR SUBANG'], $delimiter);
            $this->writeRow($handle, ['LAPORAN REKAPITULASI TRANSAKSI & KEUANGAN RENTAL MOBIL'], $delimiter);
            $this->writeRow($handle, ['Periode Laporan', $periodLabel], $delimiter);
            $this->writeRow($handle, ['Template Laporan', $templateLabel], $delimiter);
            $this->writeRow($handle, ['Format Pemisah', $formatLabel], $delimiter);
            $this->writeRow($handle, ['Dicetak Oleh', $this->reportData->sanitizeCell($exportedBy ?? 'Owner')], $delimiter);
            $this->writeRow($handle, ['Waktu Unduh', $this->reportData->formatDownloadedAtLabel()], $delimiter);
            $this->writeRow($handle, [], $delimiter);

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

            $this->writeRow($handle, ['RINCIAN DATA TRANSAKSI'], $delimiter);
            $this->writeRow($handle, $this->reportData->headersFor($resolvedTemplate), $delimiter);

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
                    $metrics = $this->reportData->extractRowMetrics($booking);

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
                        ? $this->reportData->buildFinancialRow($rowNumber++, $booking, $metrics)
                        : $this->reportData->buildDetailedRow($rowNumber++, $booking, $metrics);

                    $this->writeRow($handle, $row, $delimiter);
                }
            });

            if ($streamedCount === 0) {
                $this->writeRow($handle, ['-', 'Tidak ada transaksi pada periode ini.'], $delimiter);
            } else {
                $totalRow = $resolvedTemplate === 'financial'
                    ? $this->reportData->buildFinancialTotalRow($totals)
                    : $this->reportData->buildDetailedTotalRow($totals);

                $this->writeRow($handle, $totalRow, $delimiter);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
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
