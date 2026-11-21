import { getRoleTheme } from '@/lib/role-theme';

export interface BookingsStats {
    total: number;
    pending: number;
    waiting_admin?: number;
    confirmed: number;
    ongoing: number;
    completed: number;
    cancelled: number;
}

interface BookingStatusTabsProps {
    stats?: BookingsStats;
    statusFilter: string;
    userRole?: string;
    onChangeStatusFilter: (status: string) => void;
}

export function BookingStatusTabs({
    stats,
    statusFilter,
    userRole = 'admin',
    onChangeStatusFilter,
}: BookingStatusTabsProps) {
    const theme = getRoleTheme(userRole);
    const tabs = [
        { key: 'all', label: `Semua (${stats?.total ?? 0})` },
        {
            key: 'pending',
            label: `Pesanan Baru (${stats?.pending ?? 0})`,
        },
        {
            key: 'waiting_admin',
            label: `Menunggu Konfirmasi (${stats?.waiting_admin ?? 0})`,
        },
        {
            key: 'confirmed',
            label: `Terkonfirmasi (${stats?.confirmed ?? 0})`,
        },
        {
            key: 'ongoing',
            label: `Sedang Jalan (${stats?.ongoing ?? 0})`,
        },
        {
            key: 'completed',
            label: `Selesai (${stats?.completed ?? 0})`,
        },
        {
            key: 'cancelled',
            label: `Batal (${stats?.cancelled ?? 0})`,
        },
    ];

    return (
        <div className="flex flex-wrap gap-2">
            {tabs.map((tab) => (
                <button
                    key={tab.key}
                    type="button"
                    onClick={() => onChangeStatusFilter(tab.key)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                        statusFilter === tab.key
                            ? theme.activeTab
                            : 'border border-border bg-card text-muted-foreground hover:text-foreground'
                    }`}
                >
                    {tab.label}
                </button>
            ))}
        </div>
    );
}
