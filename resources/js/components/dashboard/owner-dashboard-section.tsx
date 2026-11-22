import { Link } from '@inertiajs/react';
import {
    DollarSign,
    FileSpreadsheet,
    Percent,
    TrendingUp,
    UserPlus,
    Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatRupiah } from '@/lib/rental-utils';
import { getRoleTheme } from '@/lib/role-theme';
import type { DashboardStats } from '@/types/rental';

interface OwnerDashboardSectionProps {
    stats: DashboardStats;
    exportMonth: string;
    exportYear: string;
    exportTemplate: 'detailed' | 'financial';
    exportFormat: 'xlsx' | 'excel' | 'standard';
    onExportMonthChange: (month: string) => void;
    onExportYearChange: (year: string) => void;
    onExportTemplateChange: (template: 'detailed' | 'financial') => void;
    onExportFormatChange: (format: 'xlsx' | 'excel' | 'standard') => void;
}

export function OwnerDashboardSection({
    stats,
    exportMonth,
    exportYear,
    exportTemplate,
    exportFormat,
    onExportMonthChange,
    onExportYearChange,
    onExportTemplateChange,
    onExportFormatChange,
}: OwnerDashboardSectionProps) {
    const theme = getRoleTheme('owner');
    const currentYear = new Date().getFullYear();
    const parsedExportYear = Number.parseInt(exportYear, 10);
    const maxYear = Math.max(
        currentYear + 1,
        Number.isFinite(parsedExportYear) ? parsedExportYear : currentYear,
    );
    const minYear = Math.min(
        2025,
        Number.isFinite(parsedExportYear) ? parsedExportYear : 2025,
    );
    const yearOptions: number[] = [];
    for (let yr = maxYear; yr >= minYear; yr -= 1) {
        yearOptions.push(yr);
    }

    return (
        <>
            {/* Panel Download Rekap Transaksi Bulanan & Kelola Akun */}
            <div className={`rounded-2xl p-6 shadow-xs ${theme.bannerCard}`}>
                <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                    <div className="space-y-1">
                        <h2 className="text-xl font-extrabold">
                            Rekap Transaksi Bulanan
                        </h2>
                        <p className="text-xs text-muted-foreground sm:text-sm">
                            Unduh laporan transaksi rapi siap cetak dalam format
                            Excel (.xlsx) atau CSV.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <select
                            value={exportMonth}
                            onChange={(e) =>
                                onExportMonthChange(e.target.value)
                            }
                            className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium"
                        >
                            <option value="all">Semua Bulan</option>
                            <option value="1">Januari</option>
                            <option value="2">Februari</option>
                            <option value="3">Maret</option>
                            <option value="4">April</option>
                            <option value="5">Mei</option>
                            <option value="6">Juni</option>
                            <option value="7">Juli</option>
                            <option value="8">Agustus</option>
                            <option value="9">September</option>
                            <option value="10">Oktober</option>
                            <option value="11">November</option>
                            <option value="12">Desember</option>
                        </select>

                        <select
                            aria-label="Tahun Laporan"
                            value={exportYear}
                            onChange={(e) => onExportYearChange(e.target.value)}
                            className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium"
                        >
                            {yearOptions.map((yr) => (
                                <option key={yr} value={String(yr)}>
                                    Tahun {yr}
                                </option>
                            ))}
                        </select>

                        <select
                            aria-label="Template Laporan CSV"
                            value={exportTemplate}
                            onChange={(e) =>
                                onExportTemplateChange(
                                    e.target.value as 'detailed' | 'financial',
                                )
                            }
                            className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium"
                        >
                            <option value="detailed">Laporan Lengkap</option>
                            <option value="financial">
                                Ringkasan Keuangan
                            </option>
                        </select>

                        <select
                            aria-label="Format File Laporan"
                            value={exportFormat}
                            onChange={(e) =>
                                onExportFormatChange(
                                    e.target.value as
                                        | 'xlsx'
                                        | 'excel'
                                        | 'standard',
                                )
                            }
                            className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium"
                        >
                            <option value="xlsx">Excel (.xlsx - Rapi)</option>
                            <option value="excel">CSV Excel (;)</option>
                            <option value="standard">
                                CSV Google Sheets (,)
                            </option>
                        </select>

                        <Button
                            asChild
                            className={`gap-2 ${theme.primaryButton}`}
                        >
                            <a
                                href={`/reports/monthly-export?month=${exportMonth}&year=${exportYear}&template=${exportTemplate}&format=${exportFormat}`}
                            >
                                <FileSpreadsheet className="size-4" />
                                <span>
                                    {exportFormat === 'xlsx'
                                        ? 'Download Excel (.xlsx)'
                                        : 'Download CSV'}
                                </span>
                            </a>
                        </Button>

                        <Button
                            asChild
                            variant="outline"
                            className={`gap-2 ${theme.outlineButton}`}
                        >
                            <Link href="/users">
                                <UserPlus className="size-4" />
                                <span>Kelola Akun</span>
                            </Link>
                        </Button>
                    </div>
                </div>
            </div>

            {/* Statistik Keuangan Owner */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold tracking-wider text-emerald-700 uppercase dark:text-emerald-400">
                            Pendapatan Lunas
                        </span>
                        <DollarSign className="size-5 text-emerald-600" />
                    </div>
                    <p className="mt-3 text-2xl font-extrabold text-emerald-700 dark:text-emerald-300">
                        {formatRupiah(stats.paid_revenue)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Transaksi berstatus lunas
                    </p>
                </div>

                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold tracking-wider text-amber-700 uppercase dark:text-amber-400">
                            Total DP Masuk
                        </span>
                        <Wallet className="size-5 text-amber-600" />
                    </div>
                    <p className="mt-3 text-2xl font-extrabold text-amber-700 dark:text-amber-300">
                        {formatRupiah(stats.dp_revenue ?? 0)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Uang muka terverifikasi
                    </p>
                </div>

                <div className="rounded-2xl border border-blue-500/30 bg-blue-500/5 p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold tracking-wider text-blue-700 uppercase dark:text-blue-400">
                            Total Transaksi
                        </span>
                        <TrendingUp className="size-5 text-blue-600" />
                    </div>
                    <p className="mt-3 text-2xl font-extrabold text-blue-700 dark:text-blue-300">
                        {formatRupiah(stats.potential_revenue)}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Unit: {formatRupiah(stats.car_only_revenue ?? 0)} •
                        Sopir: {formatRupiah(stats.driver_revenue ?? 0)}
                    </p>
                </div>

                <div className="rounded-2xl border border-purple-500/30 bg-purple-500/5 p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold tracking-wider text-purple-700 uppercase dark:text-purple-400">
                            Utilisasi Armada
                        </span>
                        <Percent className="size-5 text-purple-600" />
                    </div>
                    <p className="mt-3 text-2xl font-extrabold text-purple-700 dark:text-purple-300">
                        {stats.utilization_rate ?? 0}%
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        {stats.rented_cars} dari {stats.total_cars} unit sedang
                        berjalan
                    </p>
                </div>
            </div>
        </>
    );
}
