import { Link } from '@inertiajs/react';
import { Car as CarIcon, LayoutDashboard, Phone } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { dashboard, login } from '@/routes';

interface WelcomeHeaderProps {
    user?: { name?: string; email?: string } | null;
}

export function WelcomeHeader({ user }: WelcomeHeaderProps) {
    return (
        <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
            <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
                <div className="flex items-center gap-3">
                    <div className="flex size-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md shadow-blue-600/25">
                        <CarIcon className="size-6" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="text-lg font-bold tracking-tight">
                                Elha RentCar
                            </span>
                            <Badge
                                variant="outline"
                                className="hidden border-emerald-500/30 bg-emerald-500/10 text-[11px] text-emerald-700 sm:inline-flex dark:text-emerald-400"
                            >
                                Subang • 24 Jam
                            </Badge>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Rental Mobil Subang • Lepas Kunci & Plus Driver
                        </p>
                    </div>
                </div>

                <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
                    <a
                        href="#beranda"
                        className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                    >
                        Beranda
                    </a>
                    <a
                        href="#katalog"
                        className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                    >
                        Armada
                    </a>
                    <a
                        href="#services"
                        className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                    >
                        Services
                    </a>
                    <a
                        href="#cek-booking"
                        className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                    >
                        Cek Booking
                    </a>
                    <a
                        href="#kontak"
                        className="text-slate-600 transition hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                    >
                        Kontak
                    </a>
                </nav>

                <div className="flex items-center gap-2.5">
                    <a
                        href="https://wa.me/6282115332233?text=Halo%20Admin%20Elha%20Rent%20Car%20Subang"
                        target="_blank"
                        rel="noreferrer"
                        className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 lg:inline-flex dark:text-emerald-400"
                    >
                        <Phone className="size-3.5 text-emerald-600" />
                        <span>+6282115332233</span>
                    </a>
                    {user ? (
                        <Button asChild size="sm" className="gap-1.5">
                            <Link href={dashboard()}>
                                <LayoutDashboard className="size-4" />
                                <span>Panel Staf</span>
                            </Link>
                        </Button>
                    ) : (
                        <Button asChild variant="outline" size="sm">
                            <Link href={login()}>Login Staf</Link>
                        </Button>
                    )}
                </div>
            </div>
        </header>
    );
}
