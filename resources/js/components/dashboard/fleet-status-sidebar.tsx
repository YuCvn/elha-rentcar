import { Badge } from '@/components/ui/badge';
import { formatRupiah, getCarStatusBadge } from '@/lib/rental-utils';
import type { Car } from '@/types/rental';

interface FleetStatusSidebarProps {
    userRole: string;
    topCars: Car[];
    cars: Car[];
}

export function FleetStatusSidebar({
    userRole,
    topCars,
    cars,
}: FleetStatusSidebarProps) {
    const displayCars = userRole === 'owner' ? topCars : cars.slice(0, 6);

    return (
        <div className="rounded-2xl border border-border/80 bg-card shadow-xs lg:col-span-4">
            <div className="flex items-center justify-between border-b border-border p-5">
                <div>
                    <h2 className="text-base font-bold">Status Armada</h2>
                    <p className="text-xs text-muted-foreground">
                        Ketersediaan unit saat ini
                    </p>
                </div>
            </div>

            <div className="divide-y divide-border">
                {displayCars.map((car) => {
                    const cBadge = getCarStatusBadge(car.status);
                    return (
                        <div
                            key={car.id}
                            className="flex items-center justify-between gap-3 p-4"
                        >
                            <div className="flex items-center gap-3">
                                <img
                                    src={
                                        car.image_url ||
                                        'https://www.elha.co.id/img/listmobil/mobil-avanza-all-new-cvt.jpeg'
                                    }
                                    alt={car.name}
                                    className="size-12 rounded-xl object-cover"
                                />
                                <div>
                                    <p className="text-sm leading-tight font-semibold">
                                        {car.name}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {car.license_plate} •{' '}
                                        {formatRupiah(car.price_per_day)}/hr
                                    </p>
                                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                                        <span>
                                            {car.total_trips} trip selesai
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <Badge
                                variant="outline"
                                className={`${cBadge.className} text-[10px]`}
                            >
                                {cBadge.label}
                            </Badge>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
