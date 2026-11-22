import { Head, router } from '@inertiajs/react';
import { Download, Filter, Search, UserPlus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmActionDialog } from '@/components/ui/confirm-action-dialog';
import { Input } from '@/components/ui/input';
import { PaginationBar } from '@/components/ui/pagination-bar';
import { CreateUserModal } from '@/components/users/create-user-modal';
import {
    UserStatsCards,
    type UsersStats,
} from '@/components/users/user-stats-cards';
import { UsersTable } from '@/components/users/users-table';
import { useSyncedSearch } from '@/hooks/use-synced-search';
import { getRoleTheme } from '@/lib/role-theme';
import type { PaginationMeta, UserItem } from '@/types/rental';

interface UsersPageProps {
    users: UserItem[];
    pagination?: PaginationMeta;
    stats: UsersStats;
    filters?: {
        search?: string;
        role?: string;
    };
}

export default function UsersIndex({
    users,
    pagination,
    stats,
    filters,
}: UsersPageProps) {
    const currentYear = new Date().getFullYear();
    const [search, setSearch] = useState(filters?.search ?? '');
    const roleFilter = filters?.role ?? 'all';
    const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const { markSearchVisitStart, markSearchVisitFinish } = useSyncedSearch(
        setSearch,
        searchTimeoutRef,
    );
    const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [pendingDeleteUser, setPendingDeleteUser] = useState<UserItem | null>(
        null,
    );

    useEffect(() => {
        return () => {
            if (searchTimeoutRef.current !== null) {
                clearTimeout(searchTimeoutRef.current);
            }
        };
    }, []);

    const navigateWithFilters = (nextSearch: string, nextRole: string) => {
        const params: Record<string, string> = {};
        if (nextSearch.trim() !== '') {
            params.search = nextSearch.trim();
        }
        if (nextRole !== 'all') {
            params.role = nextRole;
        }

        markSearchVisitStart();
        router.get('/users', params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            onFinish: markSearchVisitFinish,
        });
    };

    const handleSearchChange = (value: string) => {
        setSearch(value);
        if (searchTimeoutRef.current !== null) {
            clearTimeout(searchTimeoutRef.current);
        }
        searchTimeoutRef.current = setTimeout(() => {
            navigateWithFilters(value, roleFilter);
        }, 300);
    };

    const handleRoleFilterChange = (nextRole: string) => {
        if (searchTimeoutRef.current !== null) {
            clearTimeout(searchTimeoutRef.current);
        }
        navigateWithFilters(search, nextRole);
    };

    const handleRoleChange = (userId: number, newRole: string) => {
        setUpdatingUserId(userId);
        router.patch(
            `/users/${userId}/role`,
            { role: newRole },
            {
                preserveScroll: true,
                onFinish: () => setUpdatingUserId(null),
            },
        );
    };

    const handleDeleteUser = (u: UserItem) => {
        setPendingDeleteUser(u);
    };

    const confirmDeleteUser = () => {
        if (!pendingDeleteUser) return;
        router.delete(`/users/${pendingDeleteUser.id}`, {
            preserveScroll: true,
            onFinish: () => setPendingDeleteUser(null),
        });
    };

    return (
        <>
            <Head title="Manajemen Akun" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                {/* Header Section */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                            Manajemen Akun Staf
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Kelola akun Admin dan Marketing.
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <Button
                            asChild
                            variant="outline"
                            className={`gap-1.5 ${getRoleTheme('owner').outlineButton}`}
                        >
                            <a
                                href={`/reports/monthly-export?month=all&year=${currentYear}&template=detailed&format=xlsx`}
                            >
                                <Download className="size-4" />
                                <span>Export Excel (.xlsx)</span>
                            </a>
                        </Button>

                        <Button
                            onClick={() => setIsCreateModalOpen(true)}
                            className="gap-1.5 bg-purple-600 text-white hover:bg-purple-500"
                        >
                            <UserPlus className="size-4" />
                            <span>Tambah Akun</span>
                        </Button>
                    </div>
                </div>

                <UserStatsCards stats={stats} />

                {/* Filter and Search Bar */}
                <div className="flex flex-col gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative flex-1 sm:max-w-md">
                        <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
                        <Input
                            placeholder="Cari nama staf, email, atau nomor telepon..."
                            value={search}
                            onChange={(e) => handleSearchChange(e.target.value)}
                            className="pl-9 text-sm"
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                        <Filter className="size-3.5 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">
                            Filter:
                        </span>
                        {[
                            { key: 'all', label: 'Semua Staf' },
                            { key: 'owner', label: 'Owner' },
                            { key: 'admin', label: 'Admin' },
                            { key: 'marketing', label: 'Marketing' },
                        ].map((btn) => (
                            <button
                                key={btn.key}
                                type="button"
                                onClick={() => handleRoleFilterChange(btn.key)}
                                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                                    roleFilter === btn.key
                                        ? 'bg-purple-600 text-white'
                                        : 'bg-muted text-muted-foreground hover:bg-muted/80'
                                }`}
                            >
                                {btn.label}
                            </button>
                        ))}
                    </div>
                </div>

                <UsersTable
                    users={users}
                    updatingUserId={updatingUserId}
                    onRoleChange={handleRoleChange}
                    onDeleteUser={handleDeleteUser}
                />

                <PaginationBar pagination={pagination} label="akun staf" />
            </div>

            <ConfirmActionDialog
                open={pendingDeleteUser !== null}
                title="Hapus Akun Staf"
                description={
                    pendingDeleteUser
                        ? `Apakah Anda yakin ingin menghapus akun staf ${pendingDeleteUser.name} (${pendingDeleteUser.email}) secara permanen?`
                        : ''
                }
                onConfirm={confirmDeleteUser}
                onClose={() => setPendingDeleteUser(null)}
            />

            {isCreateModalOpen && (
                <CreateUserModal onClose={() => setIsCreateModalOpen(false)} />
            )}
        </>
    );
}

UsersIndex.layout = {
    breadcrumbs: [
        {
            title: 'Kelola Akun Staf',
            href: '/users',
        },
    ],
};
