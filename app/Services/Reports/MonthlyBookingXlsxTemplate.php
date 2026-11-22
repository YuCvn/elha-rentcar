<?php

namespace App\Services\Reports;

use App\Models\Booking;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use XMLWriter;
use ZipArchive;

class MonthlyBookingXlsxTemplate
{
    private const STYLE_TITLE_BANNER = 1;

    private const STYLE_SUBTITLE_BANNER = 2;

    private const STYLE_SECTION_BANNER = 3;

    private const STYLE_META_LABEL = 4;

    private const STYLE_META_VALUE = 5;

    private const STYLE_SUMMARY_HEADER_LEFT = 6;

    private const STYLE_SUMMARY_HEADER_RIGHT = 7;

    private const STYLE_SUMMARY_LABEL = 8;

    private const STYLE_SUMMARY_COUNT = 9;

    private const STYLE_SUMMARY_CURRENCY = 10;

    private const STYLE_SUMMARY_CURRENCY_EMERALD = 11;

    private const STYLE_SUMMARY_CURRENCY_AMBER = 12;

    private const STYLE_SUMMARY_NOTE = 13;

    private const STYLE_TABLE_HEADER = 14;

    private const STYLE_DATA_LEFT_EVEN = 15;

    private const STYLE_DATA_LEFT_ODD = 16;

    private const STYLE_DATA_CENTER_EVEN = 17;

    private const STYLE_DATA_CENTER_ODD = 18;

    private const STYLE_DATA_COUNT_EVEN = 19;

    private const STYLE_DATA_COUNT_ODD = 20;

    private const STYLE_DATA_CURRENCY_EVEN = 21;

    private const STYLE_DATA_CURRENCY_ODD = 22;

    private const STYLE_BADGE_EMERALD = 23;

    private const STYLE_BADGE_AMBER = 24;

    private const STYLE_BADGE_ROSE = 25;

    private const STYLE_BADGE_BLUE = 26;

    private const STYLE_TOTAL_LABEL = 27;

    private const STYLE_TOTAL_COUNT = 28;

    private const STYLE_TOTAL_CURRENCY = 29;

    private const STYLE_TOTAL_EMPTY = 30;

    public function __construct(
        private readonly MonthlyBookingReportData $reportData,
    ) {}

    /**
     * Stream a styled, auto-sized Excel (.xlsx) workbook with executive summary,
     * currency number formats, zebra striping, status highlights, and aligned totals.
     *
     * @param  Builder<Booking>  $query
     */
    public function stream(
        Builder $query,
        string $periodLabel,
        string $filename,
        string $template = 'detailed',
        ?string $exportedBy = null,
    ): StreamedResponse {
        $resolvedTemplate = in_array($template, ['detailed', 'financial'], true) ? $template : 'detailed';
        $summary = $this->reportData->computeSummary((clone $query));

        return response()->streamDownload(function () use (
            $query,
            $periodLabel,
            $resolvedTemplate,
            $exportedBy,
            $summary,
        ): void {
            $xlsxPath = tempnam(sys_get_temp_dir(), 'elha_xlsx_');
            $sheetBodyPath = tempnam(sys_get_temp_dir(), 'elha_body_');
            $sheetFullPath = tempnam(sys_get_temp_dir(), 'elha_sheet_');

            if ($xlsxPath === false || $sheetBodyPath === false || $sheetFullPath === false) {
                throw new RuntimeException('Gagal membuat file sementara untuk ekspor Excel.');
            }

            try {
                $this->buildWorksheetFile(
                    $query,
                    $periodLabel,
                    $resolvedTemplate,
                    $exportedBy,
                    $summary,
                    $sheetBodyPath,
                    $sheetFullPath,
                );

                $zip = new ZipArchive;
                if ($zip->open($xlsxPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
                    throw new RuntimeException('Gagal mengemas arsip workbook Excel (.xlsx).');
                }

                $zip->addFromString('[Content_Types].xml', $this->buildContentTypesXml());
                $zip->addFromString('_rels/.rels', $this->buildRootRelsXml());
                $zip->addFromString('xl/_rels/workbook.xml.rels', $this->buildWorkbookRelsXml());
                $zip->addFromString('xl/workbook.xml', $this->buildWorkbookXml());
                $zip->addFromString('xl/styles.xml', $this->buildStylesXml());
                $zip->addFile($sheetFullPath, 'xl/worksheets/sheet1.xml');
                $zip->close();

                $stream = fopen($xlsxPath, 'rb');
                if ($stream !== false) {
                    fpassthru($stream);
                    fclose($stream);
                }
            } finally {
                @unlink($sheetBodyPath);
                @unlink($sheetFullPath);
                @unlink($xlsxPath);
            }
        }, $filename, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ]);
    }

    /**
     * Build the full worksheet XML by streaming <sheetData> first to track real max column widths,
     * then prepending <cols> before <sheetData> in strict ECMA-376 OOXML element order.
     *
     * @param  Builder<Booking>  $query
     * @param  array{
     *     total_bookings: int,
     *     active_count: int,
     *     completed_count: int,
     *     cancelled_count: int,
     *     paid_revenue: int,
     *     dp_revenue: int,
     *     potential_revenue: int,
     *     outstanding_receivable: int
     * }  $summary
     */
    private function buildWorksheetFile(
        Builder $query,
        string $periodLabel,
        string $template,
        ?string $exportedBy,
        array $summary,
        string $sheetBodyPath,
        string $sheetFullPath,
    ): void {
        $headers = $this->reportData->headersFor($template);
        $colCount = count($headers);
        $lastCol = $this->columnLetter($colCount - 1);

        /** @var array<int, float> $colWidths */
        $colWidths = $this->initialMinWidths($template, $headers);

        $writer = new XMLWriter;
        if (! $writer->openUri($sheetBodyPath)) {
            throw new RuntimeException('Tidak dapat menulis stream XML worksheet.');
        }

        $writer->startElement('sheetData');

        /** @var array<int, string> $merges */
        $merges = [];

        // Rows 1-2: Company Title & Report Subtitle
        $this->writeMergedBannerRow($writer, 1, $colCount, 'ELHA RENT CAR SUBANG', self::STYLE_TITLE_BANNER, 28);
        $merges[] = "A1:{$lastCol}1";

        $this->writeMergedBannerRow($writer, 2, $colCount, 'LAPORAN REKAPITULASI TRANSAKSI & KEUANGAN RENTAL MOBIL', self::STYLE_SUBTITLE_BANNER, 22);
        $merges[] = "A2:{$lastCol}2";

        // Row 3: Spacer
        $this->writeEmptyRow($writer, 3, 10);

        // Rows 4-7: Report Metadata
        $templateLabel = $template === 'financial'
            ? 'Ringkasan Keuangan (Akuntansi)'
            : 'Laporan Lengkap (Operasional & Keuangan)';

        $metaRows = [
            4 => ['Periode Laporan', $periodLabel],
            5 => ['Template Laporan', $templateLabel],
            6 => ['Dicetak Oleh', $this->reportData->sanitizeCell($exportedBy ?? 'Owner')],
            7 => ['Waktu Unduh', $this->reportData->formatDownloadedAtLabel()],
        ];

        foreach ($metaRows as $rowIdx => [$label, $val]) {
            $writer->startElement('row');
            $writer->writeAttribute('r', (string) $rowIdx);
            $writer->writeAttribute('ht', '20');
            $writer->writeAttribute('customHeight', '1');
            $this->writeStringCell($writer, 0, $rowIdx, $label, self::STYLE_META_LABEL);
            $this->writeStringCell($writer, 1, $rowIdx, '', self::STYLE_META_LABEL);
            $this->writeStringCell($writer, 2, $rowIdx, '', self::STYLE_META_LABEL);
            $this->writeStringCell($writer, 3, $rowIdx, $val, self::STYLE_META_VALUE);
            for ($c = 4; $c <= 7; $c++) {
                $this->writeStringCell($writer, $c, $rowIdx, '', self::STYLE_META_VALUE);
            }
            $writer->endElement();
            $merges[] = "A{$rowIdx}:C{$rowIdx}";
            $merges[] = "D{$rowIdx}:H{$rowIdx}";
        }

        // Row 8: Spacer
        $this->writeEmptyRow($writer, 8, 10);

        // Row 9: Executive Summary Section Banner
        $this->writeMergedBannerRow($writer, 9, 11, 'RINGKASAN EKSEKUTIF PERIODE', self::STYLE_SECTION_BANNER, 22);
        $merges[] = 'A9:K9';

        // Row 10: Executive Summary Table Header
        $writer->startElement('row');
        $writer->writeAttribute('r', '10');
        $writer->writeAttribute('ht', '21');
        $writer->writeAttribute('customHeight', '1');
        $this->writeStringCell($writer, 0, 10, 'Indikator Kinerja', self::STYLE_SUMMARY_HEADER_LEFT);
        $this->writeStringCell($writer, 1, 10, '', self::STYLE_SUMMARY_HEADER_LEFT);
        $this->writeStringCell($writer, 2, 10, '', self::STYLE_SUMMARY_HEADER_LEFT);
        $this->writeStringCell($writer, 3, 10, 'Nilai', self::STYLE_SUMMARY_HEADER_RIGHT);
        $this->writeStringCell($writer, 4, 10, '', self::STYLE_SUMMARY_HEADER_RIGHT);
        $this->writeStringCell($writer, 5, 10, 'Keterangan', self::STYLE_SUMMARY_HEADER_LEFT);
        for ($c = 6; $c <= 10; $c++) {
            $this->writeStringCell($writer, $c, 10, '', self::STYLE_SUMMARY_HEADER_LEFT);
        }
        $writer->endElement();
        $merges[] = 'A10:C10';
        $merges[] = 'D10:E10';
        $merges[] = 'F10:K10';

        // Rows 11-16: Executive Summary Metrics
        $summaryRows = [
            11 => [
                'Total Pesanan',
                $summary['total_bookings'],
                self::STYLE_SUMMARY_COUNT,
                "Aktif: {$summary['active_count']}  |  Selesai: {$summary['completed_count']}  |  Batal: {$summary['cancelled_count']}",
            ],
            12 => [
                'Total Kas Masuk Lunas',
                $summary['paid_revenue'],
                self::STYLE_SUMMARY_CURRENCY_EMERALD,
                'Akumulasi pembayaran penuh dari transaksi berstatus Lunas',
            ],
            13 => [
                'Total Kas Masuk DP',
                $summary['dp_revenue'],
                self::STYLE_SUMMARY_CURRENCY_AMBER,
                'Akumulasi uang muka (DP) aktual yang telah diverifikasi',
            ],
            14 => [
                'Total Kas Masuk Gabungan',
                $summary['paid_revenue'] + $summary['dp_revenue'],
                self::STYLE_SUMMARY_CURRENCY,
                'Total dana masuk aktual (Lunas + DP)',
            ],
            15 => [
                'Sisa Tagihan / Piutang',
                $summary['outstanding_receivable'],
                self::STYLE_SUMMARY_CURRENCY_AMBER,
                'Sisa kewajiban pembayaran pelanggan pada transaksi aktif',
            ],
            16 => [
                'Total Nilai Transaksi Aktif',
                $summary['potential_revenue'],
                self::STYLE_SUMMARY_CURRENCY,
                'Total nilai kontrak sewa seluruh pesanan non-batal',
            ],
        ];

        foreach ($summaryRows as $rowIdx => [$indicator, $metricVal, $valStyle, $note]) {
            $writer->startElement('row');
            $writer->writeAttribute('r', (string) $rowIdx);
            $writer->writeAttribute('ht', '20');
            $writer->writeAttribute('customHeight', '1');
            $this->writeStringCell($writer, 0, $rowIdx, $indicator, self::STYLE_SUMMARY_LABEL);
            $this->writeStringCell($writer, 1, $rowIdx, '', self::STYLE_SUMMARY_LABEL);
            $this->writeStringCell($writer, 2, $rowIdx, '', self::STYLE_SUMMARY_LABEL);
            $this->writeNumberCell($writer, 3, $rowIdx, $metricVal, $valStyle);
            $this->writeStringCell($writer, 4, $rowIdx, '', $valStyle);
            $this->writeStringCell($writer, 5, $rowIdx, $note, self::STYLE_SUMMARY_NOTE);
            for ($c = 6; $c <= 10; $c++) {
                $this->writeStringCell($writer, $c, $rowIdx, '', self::STYLE_SUMMARY_NOTE);
            }
            $writer->endElement();
            $merges[] = "A{$rowIdx}:C{$rowIdx}";
            $merges[] = "D{$rowIdx}:E{$rowIdx}";
            $merges[] = "F{$rowIdx}:K{$rowIdx}";
        }

        // Row 17: Spacer
        $this->writeEmptyRow($writer, 17, 10);

        // Row 18: Transaction Details Section Banner
        $this->writeMergedBannerRow($writer, 18, $colCount, 'RINCIAN DATA TRANSAKSI', self::STYLE_SECTION_BANNER, 22);
        $merges[] = "A18:{$lastCol}18";

        // Row 19: Column Headers
        $headerRowIdx = 19;
        $writer->startElement('row');
        $writer->writeAttribute('r', (string) $headerRowIdx);
        $writer->writeAttribute('ht', '28');
        $writer->writeAttribute('customHeight', '1');
        foreach ($headers as $colIdx => $headerLabel) {
            $this->writeStringCell($writer, $colIdx, $headerRowIdx, $headerLabel, self::STYLE_TABLE_HEADER);
            $colWidths[$colIdx] = max($colWidths[$colIdx], $this->estimateWidth($headerLabel, true));
        }
        $writer->endElement();

        // Rows 20+: Stream Booking Rows via chunk(200)
        $currentRow = 20;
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

        $currencyCols = $this->currencyColumns($template);
        $centerCols = $this->centerColumns($template);
        $countCols = $this->countColumns($template);

        $query->chunk(200, function (Collection $chunk) use (
            $writer,
            $template,
            $currencyCols,
            $centerCols,
            $countCols,
            &$colWidths,
            &$currentRow,
            &$rowNumber,
            &$streamedCount,
            &$totals,
        ): void {
            foreach ($chunk as $booking) {
                /** @var Booking $booking */
                $streamedCount++;
                $isOdd = ($streamedCount % 2) === 1;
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

                $rowValues = $template === 'financial'
                    ? $this->reportData->buildFinancialRow($rowNumber++, $booking, $metrics)
                    : $this->reportData->buildDetailedRow($rowNumber++, $booking, $metrics);

                $paymentStatusCol = $template === 'financial' ? 13 : 28;
                $bookingStatusCol = $template === 'financial' ? 14 : 29;

                $writer->startElement('row');
                $writer->writeAttribute('r', (string) $currentRow);
                $writer->writeAttribute('ht', '20');
                $writer->writeAttribute('customHeight', '1');

                foreach ($rowValues as $colIdx => $cellValue) {
                    if ($colIdx === $paymentStatusCol && is_string($cellValue)) {
                        $style = $this->paymentStatusStyle($booking->payment_status);
                        $this->writeStringCell($writer, $colIdx, $currentRow, $cellValue, $style);
                        $colWidths[$colIdx] = max($colWidths[$colIdx], $this->estimateWidth($cellValue));
                    } elseif ($colIdx === $bookingStatusCol && is_string($cellValue)) {
                        $style = $this->bookingStatusStyle($booking->status);
                        $this->writeStringCell($writer, $colIdx, $currentRow, $cellValue, $style);
                        $colWidths[$colIdx] = max($colWidths[$colIdx], $this->estimateWidth($cellValue));
                    } elseif (in_array($colIdx, $currencyCols, true) && is_int($cellValue)) {
                        $style = $isOdd ? self::STYLE_DATA_CURRENCY_ODD : self::STYLE_DATA_CURRENCY_EVEN;
                        $this->writeNumberCell($writer, $colIdx, $currentRow, $cellValue, $style);
                        $colWidths[$colIdx] = max($colWidths[$colIdx], $this->estimateCurrencyWidth($cellValue));
                    } elseif (in_array($colIdx, $countCols, true) && is_int($cellValue)) {
                        $style = $colIdx === 0
                            ? ($isOdd ? self::STYLE_DATA_CENTER_ODD : self::STYLE_DATA_CENTER_EVEN)
                            : ($isOdd ? self::STYLE_DATA_COUNT_ODD : self::STYLE_DATA_COUNT_EVEN);
                        $this->writeNumberCell($writer, $colIdx, $currentRow, $cellValue, $style);
                        $colWidths[$colIdx] = max($colWidths[$colIdx], $this->estimateWidth((string) $cellValue));
                    } else {
                        $str = (string) $cellValue;
                        $style = in_array($colIdx, $centerCols, true)
                            ? ($isOdd ? self::STYLE_DATA_CENTER_ODD : self::STYLE_DATA_CENTER_EVEN)
                            : ($isOdd ? self::STYLE_DATA_LEFT_ODD : self::STYLE_DATA_LEFT_EVEN);
                        $this->writeStringCell($writer, $colIdx, $currentRow, $str, $style);
                        $colWidths[$colIdx] = max($colWidths[$colIdx], $this->estimateWidth($str));
                    }
                }

                $writer->endElement();
                $currentRow++;
            }
        });

        $lastDataRow = $currentRow - 1;

        if ($streamedCount === 0) {
            $writer->startElement('row');
            $writer->writeAttribute('r', (string) $currentRow);
            $writer->writeAttribute('ht', '22');
            $writer->writeAttribute('customHeight', '1');
            $this->writeStringCell($writer, 0, $currentRow, 'Tidak ada transaksi pada periode ini.', self::STYLE_DATA_CENTER_EVEN);
            for ($c = 1; $c < $colCount; $c++) {
                $this->writeStringCell($writer, $c, $currentRow, '', self::STYLE_DATA_CENTER_EVEN);
            }
            $writer->endElement();
            $merges[] = "A{$currentRow}:{$lastCol}{$currentRow}";
            $lastDataRow = $headerRowIdx;
        } else {
            $totalValues = $template === 'financial'
                ? $this->reportData->buildFinancialTotalRow($totals)
                : $this->reportData->buildDetailedTotalRow($totals);

            $writer->startElement('row');
            $writer->writeAttribute('r', (string) $currentRow);
            $writer->writeAttribute('ht', '22');
            $writer->writeAttribute('customHeight', '1');

            foreach ($totalValues as $colIdx => $cellValue) {
                if ($colIdx === 1 && is_string($cellValue)) {
                    $this->writeStringCell($writer, $colIdx, $currentRow, $cellValue, self::STYLE_TOTAL_LABEL);
                    $colWidths[$colIdx] = max($colWidths[$colIdx], $this->estimateWidth($cellValue, true));
                } elseif (in_array($colIdx, $currencyCols, true) && is_int($cellValue)) {
                    $this->writeNumberCell($writer, $colIdx, $currentRow, $cellValue, self::STYLE_TOTAL_CURRENCY);
                    $colWidths[$colIdx] = max($colWidths[$colIdx], $this->estimateCurrencyWidth($cellValue, true));
                } elseif (in_array($colIdx, $countCols, true) && is_int($cellValue)) {
                    $this->writeNumberCell($writer, $colIdx, $currentRow, $cellValue, self::STYLE_TOTAL_COUNT);
                    $colWidths[$colIdx] = max($colWidths[$colIdx], $this->estimateWidth((string) $cellValue, true));
                } else {
                    $this->writeStringCell($writer, $colIdx, $currentRow, '', self::STYLE_TOTAL_EMPTY);
                }
            }

            $writer->endElement();
        }

        $writer->endElement(); // </sheetData>

        // AutoFilter on transaction table header & rows (excluding TOTAL footer)
        $writer->startElement('autoFilter');
        $writer->writeAttribute('ref', "A{$headerRowIdx}:{$lastCol}{$lastDataRow}");
        $writer->endElement();

        // Merged cells
        $writer->startElement('mergeCells');
        $writer->writeAttribute('count', (string) count($merges));
        foreach ($merges as $ref) {
            $writer->startElement('mergeCell');
            $writer->writeAttribute('ref', $ref);
            $writer->endElement();
        }
        $writer->endElement();

        // Page margins & A4 landscape setup
        $writer->startElement('pageMargins');
        $writer->writeAttribute('left', '0.4');
        $writer->writeAttribute('right', '0.4');
        $writer->writeAttribute('top', '0.5');
        $writer->writeAttribute('bottom', '0.5');
        $writer->writeAttribute('header', '0.25');
        $writer->writeAttribute('footer', '0.25');
        $writer->endElement();

        $writer->startElement('pageSetup');
        $writer->writeAttribute('paperSize', '9');
        $writer->writeAttribute('orientation', 'landscape');
        $writer->writeAttribute('fitToWidth', '1');
        $writer->writeAttribute('fitToHeight', '0');
        $writer->endElement();

        $writer->flush();

        // Assemble final sheet1.xml: XML header + sheetViews + calculated <cols> + streamed body + </worksheet>
        $fullHandle = fopen($sheetFullPath, 'wb');
        $bodyHandle = fopen($sheetBodyPath, 'rb');

        if ($fullHandle === false || $bodyHandle === false) {
            if ($fullHandle !== false) {
                fclose($fullHandle);
            }
            if ($bodyHandle !== false) {
                fclose($bodyHandle);
            }

            throw new RuntimeException('Gagal menggabungkan XML worksheet Excel.');
        }

        try {
            fwrite($fullHandle, '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'."\n");
            fwrite($fullHandle, '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">');
            fwrite($fullHandle, '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>');
            fwrite($fullHandle, '<sheetViews><sheetView tabSelected="1" workbookViewId="0"/></sheetViews>');
            fwrite($fullHandle, '<sheetFormatPr defaultRowHeight="20"/>');
            fwrite($fullHandle, $this->buildColsXml($colWidths));
            stream_copy_to_stream($bodyHandle, $fullHandle);
            fwrite($fullHandle, '</worksheet>');
        } finally {
            fclose($bodyHandle);
            fclose($fullHandle);
        }
    }

    /**
     * @param  array<int, float>  $colWidths
     */
    private function buildColsXml(array $colWidths): string
    {
        $xml = '<cols>';
        foreach ($colWidths as $colIdx => $width) {
            $colNum = $colIdx + 1;
            $clamped = number_format(min(44.0, max(6.0, $width)), 2, '.', '');
            $xml .= "<col min=\"{$colNum}\" max=\"{$colNum}\" width=\"{$clamped}\" customWidth=\"1\"/>";
        }
        $xml .= '</cols>';

        return $xml;
    }

    /**
     * @param  array<int, string>  $headers
     * @return array<int, float>
     */
    private function initialMinWidths(string $template, array $headers): array
    {
        $widths = [];
        $currencyCols = $this->currencyColumns($template);

        foreach ($headers as $colIdx => $header) {
            $base = $this->estimateWidth($header, true);

            if ($colIdx === 0) {
                $widths[$colIdx] = max(6.0, $base);
            } elseif (in_array($colIdx, $currencyCols, true)) {
                $widths[$colIdx] = max(19.0, $base);
            } elseif ($template === 'detailed' && in_array($colIdx, [2, 12, 13], true)) {
                $widths[$colIdx] = max(18.0, $base);
            } elseif ($template === 'detailed' && in_array($colIdx, [5, 7, 8, 9], true)) {
                $widths[$colIdx] = max(22.0, $base);
            } elseif ($colIdx === 1) {
                $widths[$colIdx] = max(21.0, $base);
            } else {
                $widths[$colIdx] = max(14.0, $base);
            }
        }

        return $widths;
    }

    private function estimateWidth(string $text, bool $isBold = false): float
    {
        $len = mb_strlen($text, 'UTF-8');
        $factor = $isBold ? 1.15 : 1.05;

        return min(44.0, ($len * $factor) + 4.0);
    }

    private function estimateCurrencyWidth(int $amount, bool $isBold = false): float
    {
        $formatted = 'Rp '.number_format($amount, 0, ',', '.');

        return max(19.0, $this->estimateWidth($formatted, $isBold));
    }

    /**
     * @return array<int, int>
     */
    private function currencyColumns(string $template): array
    {
        return $template === 'financial'
            ? [6, 7, 8, 9, 10, 11]
            : [17, 18, 19, 20, 21, 22, 23, 24, 25];
    }

    /**
     * @return array<int, int>
     */
    private function countColumns(string $template): array
    {
        return $template === 'financial' ? [0, 5] : [0, 15];
    }

    /**
     * @return array<int, int>
     */
    private function centerColumns(string $template): array
    {
        return $template === 'financial'
            ? [0, 1, 2, 12, 13, 14]
            : [0, 1, 2, 11, 12, 13, 14, 16, 26, 27, 28, 29, 30];
    }

    private function paymentStatusStyle(string $paymentStatus): int
    {
        return match ($paymentStatus) {
            'paid' => self::STYLE_BADGE_EMERALD,
            'dp' => self::STYLE_BADGE_AMBER,
            default => self::STYLE_BADGE_ROSE,
        };
    }

    private function bookingStatusStyle(string $status): int
    {
        return match ($status) {
            'completed' => self::STYLE_BADGE_EMERALD,
            'confirmed' => self::STYLE_BADGE_BLUE,
            'cancelled' => self::STYLE_BADGE_ROSE,
            default => self::STYLE_BADGE_AMBER,
        };
    }

    private function writeMergedBannerRow(
        XMLWriter $writer,
        int $rowIdx,
        int $colSpan,
        string $text,
        int $style,
        int $height,
    ): void {
        $writer->startElement('row');
        $writer->writeAttribute('r', (string) $rowIdx);
        $writer->writeAttribute('ht', (string) $height);
        $writer->writeAttribute('customHeight', '1');
        $this->writeStringCell($writer, 0, $rowIdx, $text, $style);
        for ($c = 1; $c < $colSpan; $c++) {
            $this->writeStringCell($writer, $c, $rowIdx, '', $style);
        }
        $writer->endElement();
    }

    private function writeEmptyRow(XMLWriter $writer, int $rowIdx, int $height): void
    {
        $writer->startElement('row');
        $writer->writeAttribute('r', (string) $rowIdx);
        $writer->writeAttribute('ht', (string) $height);
        $writer->writeAttribute('customHeight', '1');
        $writer->endElement();
    }

    private function writeStringCell(XMLWriter $writer, int $colIdx, int $rowIdx, string $value, int $style): void
    {
        $clean = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', $value) ?? '';
        $ref = $this->columnLetter($colIdx).$rowIdx;

        $writer->startElement('c');
        $writer->writeAttribute('r', $ref);
        $writer->writeAttribute('s', (string) $style);
        if ($clean !== '') {
            $writer->writeAttribute('t', 'inlineStr');
            $writer->startElement('is');
            $writer->startElement('t');
            if ($clean[0] === ' ' || $clean[strlen($clean) - 1] === ' ') {
                $writer->writeAttribute('xml:space', 'preserve');
            }
            $writer->text($clean);
            $writer->endElement();
            $writer->endElement();
        }
        $writer->endElement();
    }

    private function writeNumberCell(XMLWriter $writer, int $colIdx, int $rowIdx, int $value, int $style): void
    {
        $ref = $this->columnLetter($colIdx).$rowIdx;

        $writer->startElement('c');
        $writer->writeAttribute('r', $ref);
        $writer->writeAttribute('s', (string) $style);
        $writer->writeElement('v', (string) $value);
        $writer->endElement();
    }

    private function columnLetter(int $zeroBasedIndex): string
    {
        $index = $zeroBasedIndex;
        $letter = '';

        while ($index >= 0) {
            $letter = chr(65 + ($index % 26)).$letter;
            $index = intdiv($index, 26) - 1;
        }

        return $letter;
    }

    private function buildContentTypesXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            .'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            .'<Default Extension="xml" ContentType="application/xml"/>'
            .'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            .'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            .'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
            .'</Types>';
    }

    private function buildRootRelsXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            .'</Relationships>';
    }

    private function buildWorkbookRelsXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
            .'<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
            .'</Relationships>';
    }

    private function buildWorkbookXml(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            .'<sheets>'
            .'<sheet name="Laporan Transaksi" sheetId="1" r:id="rId1"/>'
            .'</sheets>'
            .'</workbook>';
    }

    private function buildStylesXml(): string
    {
        $fonts = implode('', [
            $this->fontXml(10, 'FF0F172A', false), // 0: Normal
            $this->fontXml(14, 'FFFFFFFF', true),  // 1: Title white bold
            $this->fontXml(11, 'FFFFFFFF', true),  // 2: Subtitle white bold
            $this->fontXml(10, 'FFFFFFFF', true),  // 3: Header white bold
            $this->fontXml(10, 'FF0F172A', true),  // 4: Dark bold
            $this->fontXml(10, 'FF475569', false), // 5: Muted note
            $this->fontXml(10, 'FF065F46', true),  // 6: Emerald bold
            $this->fontXml(10, 'FF92400E', true),  // 7: Amber bold
            $this->fontXml(10, 'FF9F1239', true),  // 8: Rose bold
            $this->fontXml(10, 'FF1E40AF', true),  // 9: Blue bold
        ]);

        $fills = implode('', [
            '<fill><patternFill patternType="none"/></fill>',        // 0: required none
            '<fill><patternFill patternType="gray125"/></fill>',     // 1: required gray125
            $this->solidFillXml('FF0F172A'), // 2: Navy banner
            $this->solidFillXml('FF1E293B'), // 3: Dark Slate
            $this->solidFillXml('FF1D4ED8'), // 4: Royal Blue section
            $this->solidFillXml('FFF1F5F9'), // 5: Soft Slate meta label
            $this->solidFillXml('FFF8FAFC'), // 6: Zebra light
            $this->solidFillXml('FFDBEAFE'), // 7: Soft Blue header / Blue badge
            $this->solidFillXml('FFE2E8F0'), // 8: Total footer
            $this->solidFillXml('FFDCFCE7'), // 9: Emerald badge
            $this->solidFillXml('FFFEF3C7'), // 10: Amber badge
            $this->solidFillXml('FFFFE4E6'), // 11: Rose badge
            $this->solidFillXml('FFFFFFFF'), // 12: Pure white
        ]);

        $borders = implode('', [
            '<border><left/><right/><top/><bottom/><diagonal/></border>', // 0: None
            '<border>'
            .'<left style="thin"><color rgb="FFCBD5E1"/></left>'
            .'<right style="thin"><color rgb="FFCBD5E1"/></right>'
            .'<top style="thin"><color rgb="FFCBD5E1"/></top>'
            .'<bottom style="thin"><color rgb="FFCBD5E1"/></bottom>'
            .'<diagonal/>'
            .'</border>', // 1: Thin slate grid
            '<border>'
            .'<left style="thin"><color rgb="FFCBD5E1"/></left>'
            .'<right style="thin"><color rgb="FFCBD5E1"/></right>'
            .'<top style="medium"><color rgb="FF0F172A"/></top>'
            .'<bottom style="double"><color rgb="FF0F172A"/></bottom>'
            .'<diagonal/>'
            .'</border>', // 2: Accounting total border
        ]);

        $cellXfs = implode('', [
            $this->xfXml(0, 0, 0, 0, 'left', 'center'),       // 0: Default
            $this->xfXml(0, 1, 2, 0, 'left', 'center'),       // 1: Title banner
            $this->xfXml(0, 2, 3, 0, 'left', 'center'),       // 2: Subtitle banner
            $this->xfXml(0, 3, 4, 0, 'left', 'center'),       // 3: Section banner
            $this->xfXml(0, 4, 5, 1, 'left', 'center'),       // 4: Meta label
            $this->xfXml(0, 0, 12, 1, 'left', 'center'),      // 5: Meta value
            $this->xfXml(0, 4, 7, 1, 'left', 'center'),       // 6: Summary header left
            $this->xfXml(0, 4, 7, 1, 'right', 'center'),      // 7: Summary header right
            $this->xfXml(0, 4, 12, 1, 'left', 'center'),      // 8: Summary label
            $this->xfXml(165, 4, 12, 1, 'right', 'center'),   // 9: Summary count
            $this->xfXml(164, 4, 12, 1, 'right', 'center'),   // 10: Summary currency
            $this->xfXml(164, 6, 9, 1, 'right', 'center'),    // 11: Summary currency emerald
            $this->xfXml(164, 7, 10, 1, 'right', 'center'),   // 12: Summary currency amber
            $this->xfXml(0, 5, 12, 1, 'left', 'center'),      // 13: Summary note
            $this->xfXml(0, 3, 3, 1, 'center', 'center', true), // 14: Table column header
            $this->xfXml(0, 0, 12, 1, 'left', 'center'),      // 15: Data left even
            $this->xfXml(0, 0, 6, 1, 'left', 'center'),       // 16: Data left odd
            $this->xfXml(0, 0, 12, 1, 'center', 'center'),    // 17: Data center even
            $this->xfXml(0, 0, 6, 1, 'center', 'center'),     // 18: Data center odd
            $this->xfXml(165, 0, 12, 1, 'right', 'center'),   // 19: Data count even
            $this->xfXml(165, 0, 6, 1, 'right', 'center'),    // 20: Data count odd
            $this->xfXml(164, 0, 12, 1, 'right', 'center'),   // 21: Data currency even
            $this->xfXml(164, 0, 6, 1, 'right', 'center'),    // 22: Data currency odd
            $this->xfXml(0, 6, 9, 1, 'center', 'center'),     // 23: Badge emerald
            $this->xfXml(0, 7, 10, 1, 'center', 'center'),    // 24: Badge amber
            $this->xfXml(0, 8, 11, 1, 'center', 'center'),    // 25: Badge rose
            $this->xfXml(0, 9, 7, 1, 'center', 'center'),     // 26: Badge blue
            $this->xfXml(0, 4, 8, 2, 'left', 'center'),       // 27: Total label
            $this->xfXml(165, 4, 8, 2, 'right', 'center'),    // 28: Total count
            $this->xfXml(164, 4, 8, 2, 'right', 'center'),    // 29: Total currency
            $this->xfXml(0, 4, 8, 2, 'left', 'center'),       // 30: Total empty border
        ]);

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            .'<numFmts count="2">'
            .'<numFmt numFmtId="164" formatCode="&quot;Rp &quot;#,##0;-&quot;Rp &quot;#,##0;&quot;Rp &quot;0"/>'
            .'<numFmt numFmtId="165" formatCode="#,##0"/>'
            .'</numFmts>'
            .'<fonts count="10">'.$fonts.'</fonts>'
            .'<fills count="13">'.$fills.'</fills>'
            .'<borders count="3">'.$borders.'</borders>'
            .'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
            .'<cellXfs count="31">'.$cellXfs.'</cellXfs>'
            .'</styleSheet>';
    }

    private function fontXml(int $size, string $argb, bool $bold): string
    {
        return '<font>'
            .($bold ? '<b/>' : '')
            ."<sz val=\"{$size}\"/>"
            ."<color rgb=\"{$argb}\"/>"
            .'<name val="Calibri"/>'
            .'</font>';
    }

    private function solidFillXml(string $argb): string
    {
        return '<fill><patternFill patternType="solid">'
            ."<fgColor rgb=\"{$argb}\"/>"
            .'<bgColor indexed="64"/>'
            .'</patternFill></fill>';
    }

    private function xfXml(
        int $numFmtId,
        int $fontId,
        int $fillId,
        int $borderId,
        string $horizontal,
        string $vertical,
        bool $wrapText = false,
    ): string {
        $applyNumber = $numFmtId > 0 ? ' applyNumberFormat="1"' : '';
        $applyFill = $fillId > 0 ? ' applyFill="1"' : '';
        $applyBorder = $borderId > 0 ? ' applyBorder="1"' : '';
        $wrap = $wrapText ? ' wrapText="1"' : '';

        return "<xf numFmtId=\"{$numFmtId}\" fontId=\"{$fontId}\" fillId=\"{$fillId}\" borderId=\"{$borderId}\" xfId=\"0\"{$applyNumber} applyFont=\"1\"{$applyFill}{$applyBorder} applyAlignment=\"1\">"
            ."<alignment horizontal=\"{$horizontal}\" vertical=\"{$vertical}\"{$wrap}/>"
            .'</xf>';
    }
}
