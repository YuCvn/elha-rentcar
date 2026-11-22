import { Link } from '@inertiajs/react';
import {
    CalendarCheck2,
    CarFront,
    Download,
    Megaphone,
    Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getUserRoleBadge } from '@/lib/rental-utils';
import { getRoleTheme } from '@/lib/role-theme';

interface DashboardHeaderProps {
    userRole: string;
    exportMonth: string;
    exportYear: string;
    exportTemplate?: 'detailed' | 'financial';
    exportFormat?: 'xlsx' | 'excel' | 'standard';
}

export function DashboardHeader({
    userRole,
    exportMonth,
    exportYear,
    exportTemplate = 'detailed',
    exportFormat = 'xlsx',
}: DashboardHeaderProps) {
    const roleBadge = getUserRoleBadge(userRole);
    const theme = getRoleTheme(userRole);

    return (
        <div
            className={`flex flex-col justify-between gap-4 rounded-2xl border bg-card p-5 shadow-xs sm:flex-row sm:items-center ${theme.headerCard}`}
        >
            <div>
                <div className="mb-1.5 flex items-center gap-2">
                    <Badge variant="outline" className={roleBadge.className}>
                        {roleBadge.label}
                    </Badge>
                </div>
                <h1 className="text-2xl font-bold tracking-tight">
                    {userRole === 'owner' && 'Dashboard Owner'}
                    {userRole === 'marketing' && 'Dashboard Marketing'}
                    {userRole === 'admin' && 'Dashboard Admin'}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                    {userRole === 'owner' &&
                        'Ringkasan keuangan, laporan bulanan, dan manajemen akun.'}
                    {userRole === 'marketing' &&
                        'Kelola pesanan masuk, verifikasi dokumen, dan pembayaran.'}
                    {userRole === 'admin' &&
                        'Konfirmasi pesanan, serah terima unit, dan status armada.'}
                </p>
            </div>

            <div className="flex flex-wrap gap-2">
                {userRole === 'owner' && (
                    <>
                        <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className={`gap-1.5 ${theme.outlineButton}`}
                        >
                            <Link href="/users">
                                <Users className="size-4" />
                                <span>Kelola Akun</span>
                            </Link>
                        </Button>
                        <Button
                            asChild
                            size="sm"
                            className={`gap-1.5 ${theme.primaryButton}`}
                        >
                            <a
                                href={`/reports/monthly-export?month=${exportMonth}&year=${exportYear}&template=${exportTemplate}&format=${exportFormat}`}
                            >
                                <Download className="size-4" />
                                <span>Export Rekap</span>
                            </a>
                        </Button>
                    </>
                )}

                {userRole === 'marketing' && (
                    <Button
                        asChild
                        size="sm"
                        className={`gap-1.5 ${theme.primaryButton}`}
                    >
                        <Link href="/bookings">
                            <Megaphone className="size-4" />
                            <span>Daftar Transaksi</span>
                        </Link>
                    </Button>
                )}

                {userRole === 'admin' && (
                    <>
                        <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className={`gap-1.5 ${theme.outlineButton}`}
                        >
                            <Link href="/fleet">
                                <CarFront className="size-4" />
                                <span>Armada</span>
                            </Link>
                        </Button>
                        <Button
                            asChild
                            size="sm"
                            className={`gap-1.5 ${theme.primaryButton}`}
                        >
                            <Link href="/bookings">
                                <CalendarCheck2 className="size-4" />
                                <span>Daftar Pesanan</span>
                            </Link>
                        </Button>
                    </>
                )}
            </div>
        </div>
    );
}
