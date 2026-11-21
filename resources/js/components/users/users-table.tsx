import { Mail, Phone, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getUserRoleBadge } from '@/lib/rental-utils';
import type { UserItem } from '@/types/rental';

interface UsersTableProps {
    users: UserItem[];
    updatingUserId: number | null;
    onRoleChange: (userId: number, newRole: string) => void;
    onDeleteUser: (user: UserItem) => void;
}

export function UsersTable({
    users,
    updatingUserId,
    onRoleChange,
    onDeleteUser,
}: UsersTableProps) {
    return (
        <div className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-xs">
            <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                    <thead className="border-b border-border/60 bg-muted/40 font-medium text-muted-foreground">
                        <tr>
                            <th className="px-5 py-3.5">
                                Nama & Identitas Staf
                            </th>
                            <th className="px-5 py-3.5">Email & Kontak</th>
                            <th className="px-5 py-3.5">Jabatan / Role</th>
                            <th className="px-5 py-3.5 text-center">
                                Transaksi Ditangani
                            </th>
                            <th className="px-5 py-3.5">Terdaftar</th>
                            <th className="px-5 py-3.5 text-right">
                                Ubah Role / Hapus Akun
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                        {users.length === 0 ? (
                            <tr>
                                <td
                                    colSpan={6}
                                    className="px-5 py-8 text-center text-muted-foreground"
                                >
                                    Tidak ada data akun yang sesuai pencarian.
                                </td>
                            </tr>
                        ) : (
                            users.map((u) => {
                                const roleBadge = getUserRoleBadge(u.role);
                                const isUpdating = updatingUserId === u.id;

                                return (
                                    <tr
                                        key={u.id}
                                        className="transition hover:bg-muted/20"
                                    >
                                        <td className="px-5 py-3.5">
                                            <div className="flex items-center gap-3">
                                                <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-purple-500/10 font-bold text-purple-600 dark:text-purple-400">
                                                    {u.name
                                                        .slice(0, 2)
                                                        .toUpperCase()}
                                                </div>
                                                <div>
                                                    <div className="font-semibold text-foreground">
                                                        {u.name}
                                                    </div>
                                                    <div className="text-[11px] text-muted-foreground">
                                                        ID: #{u.id}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>

                                        <td className="px-5 py-3.5 text-muted-foreground">
                                            <div className="flex items-center gap-1.5 text-foreground">
                                                <Mail className="size-3 text-muted-foreground" />
                                                <span>{u.email}</span>
                                            </div>
                                            {u.phone && (
                                                <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                                                    <Phone className="size-3 text-muted-foreground" />
                                                    <span>{u.phone}</span>
                                                </div>
                                            )}
                                        </td>

                                        <td className="px-5 py-3.5">
                                            <Badge
                                                variant="outline"
                                                className={roleBadge.className}
                                            >
                                                {roleBadge.label}
                                            </Badge>
                                        </td>

                                        <td className="px-5 py-3.5 text-center">
                                            <span className="inline-flex size-6 items-center justify-center rounded-md bg-muted font-mono font-medium text-foreground">
                                                {u.bookings_count ?? 0}
                                            </span>
                                        </td>

                                        <td className="px-5 py-3.5 text-muted-foreground">
                                            {u.created_at
                                                ? new Date(
                                                      u.created_at,
                                                  ).toLocaleDateString(
                                                      'id-ID',
                                                      {
                                                          day: 'numeric',
                                                          month: 'short',
                                                          year: 'numeric',
                                                      },
                                                  )
                                                : '-'}
                                        </td>

                                        <td className="px-5 py-3.5 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <select
                                                    aria-label={`Ubah role untuk ${u.name}`}
                                                    disabled={isUpdating}
                                                    value={u.role}
                                                    onChange={(e) =>
                                                        onRoleChange(
                                                            u.id,
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground shadow-xs transition hover:border-purple-500 focus:border-purple-500 focus:outline-hidden disabled:opacity-50"
                                                >
                                                    <option value="marketing">
                                                        Marketing & Sales
                                                    </option>
                                                    <option value="admin">
                                                        Admin Operasional
                                                    </option>
                                                    <option value="owner">
                                                        Owner / Direktur
                                                    </option>
                                                </select>

                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    aria-label={`Hapus akun ${u.name}`}
                                                    onClick={() =>
                                                        onDeleteUser(u)
                                                    }
                                                    className="h-7 px-2 text-xs text-rose-600 hover:bg-rose-500/10 hover:text-rose-600"
                                                >
                                                    <Trash2 className="size-3.5" />
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
