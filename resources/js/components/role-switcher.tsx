import { router, usePage } from '@inertiajs/react';
import { Briefcase, Crown, Globe, Megaphone } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { getUserRoleBadge } from '@/lib/rental-utils';
import { getRoleTheme } from '@/lib/role-theme';

export function RoleSwitcher() {
    const { auth } = usePage<{
        auth?: {
            user?: {
                id: number;
                name: string;
                email: string;
                role?: string;
            } | null;
        };
    }>().props;

    const [isSwitching, setIsSwitching] = useState(false);

    const currentRole = auth?.user?.role ?? 'guest';
    const currentBadge = getUserRoleBadge(currentRole);
    const theme = getRoleTheme(currentRole);

    const handleSwitchRole = (role: string) => {
        if (isSwitching) {
            return;
        }

        router.flushAll();
        router.post(
            '/switch-role',
            { role },
            {
                preserveState: false,
                onBefore: () => setIsSwitching(true),
                onSuccess: () => router.flushAll(),
                onFinish: () => {
                    router.flushAll();
                    setIsSwitching(false);
                },
            },
        );
    };

    return (
        <div
            className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs print:hidden ${theme.switcherBar}`}
        >
            <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                    Akun Aktif:
                </span>
                {auth?.user ? (
                    <div className="flex items-center gap-1.5">
                        <Badge
                            variant="outline"
                            className={`${currentBadge.className} text-[11px]`}
                        >
                            {currentBadge.label}
                        </Badge>
                        <span className="hidden font-medium text-slate-500 sm:inline dark:text-slate-400">
                            ({auth.user.name})
                        </span>
                    </div>
                ) : (
                    <Badge
                        variant="outline"
                        className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    >
                        Guest
                    </Badge>
                )}
            </div>

            <div className="flex flex-wrap items-center gap-1">
                <button
                    type="button"
                    disabled={isSwitching}
                    onClick={() => handleSwitchRole('guest')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition disabled:cursor-wait disabled:opacity-60 ${
                        !auth?.user
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                    title="Halaman Publik"
                >
                    <Globe className="size-3" />
                    <span>Guest</span>
                </button>

                <button
                    type="button"
                    disabled={isSwitching}
                    onClick={() => handleSwitchRole('marketing')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition disabled:cursor-wait disabled:opacity-60 ${
                        currentRole === 'marketing'
                            ? 'bg-orange-600 text-white shadow-xs'
                            : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                    title="Panel Marketing"
                >
                    <Megaphone className="size-3" />
                    <span>Marketing</span>
                </button>

                <button
                    type="button"
                    disabled={isSwitching}
                    onClick={() => handleSwitchRole('admin')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition disabled:cursor-wait disabled:opacity-60 ${
                        currentRole === 'admin'
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                    title="Panel Admin"
                >
                    <Crown className="size-3" />
                    <span>Admin</span>
                </button>

                <button
                    type="button"
                    disabled={isSwitching}
                    onClick={() => handleSwitchRole('owner')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition disabled:cursor-wait disabled:opacity-60 ${
                        currentRole === 'owner'
                            ? 'bg-purple-600 text-white shadow-xs'
                            : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                    title="Panel Owner"
                >
                    <Briefcase className="size-3" />
                    <span>Owner</span>
                </button>
            </div>
        </div>
    );
}
