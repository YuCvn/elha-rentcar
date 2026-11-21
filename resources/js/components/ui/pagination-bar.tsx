import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { PaginationMeta } from '@/types/rental';

interface PaginationBarProps {
    pagination?: PaginationMeta;
    label?: string;
}

export function PaginationBar({
    pagination,
    label = 'data',
}: PaginationBarProps) {
    if (!pagination || pagination.last_page <= 1) {
        return null;
    }

    const from = pagination.from ?? 0;
    const to = pagination.to ?? 0;

    return (
        <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card px-4 py-3 text-sm shadow-xs sm:flex-row">
            <p className="text-xs text-muted-foreground">
                Menampilkan <span className="font-semibold text-foreground">{from}</span>
                {'–'}
                <span className="font-semibold text-foreground">{to}</span> dari{' '}
                <span className="font-semibold text-foreground">
                    {pagination.total}
                </span>{' '}
                {label}
            </p>

            <div className="flex items-center gap-2">
                {pagination.prev_page_url ? (
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1"
                    >
                        <Link href={pagination.prev_page_url} preserveScroll>
                            <ChevronLeft className="size-4" />
                            <span>Sebelumnya</span>
                        </Link>
                    </Button>
                ) : (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled
                        className="h-8 gap-1"
                    >
                        <ChevronLeft className="size-4" />
                        <span>Sebelumnya</span>
                    </Button>
                )}

                <span className="px-2 text-xs font-medium text-muted-foreground">
                    Halaman {pagination.current_page} dari {pagination.last_page}
                </span>

                {pagination.next_page_url ? (
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1"
                    >
                        <Link href={pagination.next_page_url} preserveScroll>
                            <span>Berikutnya</span>
                            <ChevronRight className="size-4" />
                        </Link>
                    </Button>
                ) : (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled
                        className="h-8 gap-1"
                    >
                        <span>Berikutnya</span>
                        <ChevronRight className="size-4" />
                    </Button>
                )}
            </div>
        </div>
    );
}
