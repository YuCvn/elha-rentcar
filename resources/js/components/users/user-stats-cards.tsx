import { Crown, Shield, TrendingUp, Users } from 'lucide-react';

export interface UsersStats {
    total: number;
    owner: number;
    admin: number;
    marketing: number;
}

interface UserStatsCardsProps {
    stats: UsersStats;
}

export function UserStatsCards({ stats }: UserStatsCardsProps) {
    return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border/60 bg-card p-4 shadow-xs">
                <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-xs font-medium">Total Akun</span>
                    <Users className="size-4 text-purple-600" />
                </div>
                <div className="mt-2 text-2xl font-bold tracking-tight">
                    {stats.total}
                </div>
                <span className="text-[11px] text-muted-foreground">
                    Seluruh akun terdaftar
                </span>
            </div>

            <div className="rounded-xl border border-border/60 bg-card p-4 shadow-xs">
                <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-xs font-medium">Owner</span>
                    <Crown className="size-4 text-purple-600" />
                </div>
                <div className="mt-2 text-2xl font-bold tracking-tight text-purple-600 dark:text-purple-400">
                    {stats.owner}
                </div>
                <span className="text-[11px] text-muted-foreground">
                    Laporan & manajemen akun
                </span>
            </div>

            <div className="rounded-xl border border-border/60 bg-card p-4 shadow-xs">
                <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-xs font-medium">Admin</span>
                    <Shield className="size-4 text-blue-600" />
                </div>
                <div className="mt-2 text-2xl font-bold tracking-tight text-blue-600 dark:text-blue-400">
                    {stats.admin}
                </div>
                <span className="text-[11px] text-muted-foreground">
                    Operasional & armada
                </span>
            </div>

            <div className="rounded-xl border border-border/60 bg-card p-4 shadow-xs">
                <div className="flex items-center justify-between text-muted-foreground">
                    <span className="text-xs font-medium">Marketing</span>
                    <TrendingUp className="size-4 text-orange-600" />
                </div>
                <div className="mt-2 text-2xl font-bold tracking-tight text-orange-600 dark:text-orange-400">
                    {stats.marketing}
                </div>
                <span className="text-[11px] text-muted-foreground">
                    Verifikasi & transaksi
                </span>
            </div>
        </div>
    );
}
