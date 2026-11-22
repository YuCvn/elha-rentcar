import {
    Car as CarIcon,
    Edit3,
    Fuel,
    Gauge,
    RotateCcw,
    Trash2,
    Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    applyCarImageFallback,
    formatRupiah,
    getCarStatusBadge,
} from '@/lib/rental-utils';
import { getRoleTheme } from '@/lib/role-theme';
import type { Car } from '@/types/rental';

interface FleetCarCardProps {
    car: Car;
    userRole?: string;
    onEdit: (car: Car) => void;
    onDelete: (car: Car) => void;
    onRestore?: (car: Car) => void;
}

export function FleetCarCard({
    car,
    userRole = 'admin',
    onEdit,
    onDelete,
    onRestore,
}: FleetCarCardProps) {
    const isArchived = Boolean(car.deleted_at);
    const badge = isArchived
        ? {
              label: 'Diarsipkan',
              className:
                  'border-slate-400/50 bg-slate-900/80 text-slate-100 dark:bg-slate-800/90',
          }
        : getCarStatusBadge(car.status);
    const theme = getRoleTheme(userRole);

    return (
        <div
            className={`flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition ${theme.cardHoverBorder}`}
        >
            <div className="relative aspect-[16/10] bg-muted">
                {car.image_url ? (
                    <img
                        src={car.image_url}
                        alt={car.name}
                        onError={applyCarImageFallback}
                        className="size-full object-cover"
                    />
                ) : (
                    <div className="flex size-full items-center justify-center">
                        <CarIcon className="size-10 text-muted-foreground" />
                    </div>
                )}
                <div className="absolute top-3 left-3">
                    <Badge variant="outline" className="bg-black/75 text-white">
                        {car.category} • {car.year}
                    </Badge>
                </div>
                <div className="absolute top-3 right-3">
                    <Badge
                        variant="outline"
                        className={`${badge.className} backdrop-blur-xs`}
                    >
                        {badge.label}
                    </Badge>
                </div>
            </div>

            <div className="flex flex-1 flex-col p-4">
                <span
                    className={`font-mono text-xs font-semibold ${theme.accentText}`}
                >
                    {car.license_plate}
                </span>
                <h3 className="mt-0.5 line-clamp-1 font-bold">{car.name}</h3>

                <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-muted/60 p-2 text-xs">
                    <div className="flex items-center gap-1">
                        <Gauge className="size-3.5 text-muted-foreground" />
                        <span className="truncate">{car.transmission}</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <Users className="size-3.5 text-muted-foreground" />
                        <span>{car.seats} Seat</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <Fuel className="size-3.5 text-muted-foreground" />
                        <span>{car.fuel_type}</span>
                    </div>
                </div>

                <div className="mt-4 border-t border-border pt-3">
                    <div className="flex items-baseline justify-between">
                        <span className="text-xs text-muted-foreground">
                            Lepas Kunci:
                        </span>
                        <span className={`font-extrabold ${theme.accentText}`}>
                            {formatRupiah(car.price_per_day)}/hr
                        </span>
                    </div>
                    <div className="flex items-baseline justify-between text-xs text-muted-foreground">
                        <span>Tarif Sopir:</span>
                        <span>+{formatRupiah(car.with_driver_price)}/hr</span>
                    </div>
                </div>

                {userRole !== 'owner' && (
                    <div className="mt-4 flex items-center gap-2 pt-2">
                        {isArchived ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="flex-1 gap-1.5 border-emerald-500/40 text-emerald-700 hover:bg-emerald-500/10 hover:text-emerald-700 dark:text-emerald-400"
                                onClick={() => onRestore?.(car)}
                            >
                                <RotateCcw className="size-3.5" />
                                <span>Pulihkan Unit</span>
                            </Button>
                        ) : (
                            <>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="flex-1"
                                    onClick={() => onEdit(car)}
                                >
                                    <Edit3 className="mr-1.5 size-3.5" />
                                    Edit
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="text-rose-600 hover:bg-rose-500/10 hover:text-rose-600"
                                    onClick={() => onDelete(car)}
                                >
                                    <Trash2 className="size-3.5" />
                                </Button>
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
