import { KeyRound, MapPin, ShieldCheck, UserCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export function WelcomeServices() {
    return (
        <section
            id="services"
            className="border-b border-slate-200 bg-slate-50/70 py-14 sm:py-16 dark:border-slate-800 dark:bg-slate-900/40"
        >
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="mb-10 text-center">
                    <Badge
                        variant="outline"
                        className="mb-2.5 border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400"
                    >
                        Layanan Rental Mobil Subang
                    </Badge>
                    <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                        Services & Layanan Unggulan
                    </h2>
                    <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
                        Fleksibilitas opsi sewa harian hingga bulanan untuk
                        kenyamanan perjalanan pribadi, keluarga, dinas kantor,
                        maupun penjemputan stasiun.
                    </p>
                </div>

                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                        <div className="mb-3.5 flex size-11 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                            <KeyRound className="size-5" />
                        </div>
                        <h3 className="text-base font-bold text-foreground">
                            Sewa Lepas Kunci
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            Bebas berkendara 24 jam dengan privasi maksimal.
                            Persyaratan KTP, SIM A, & KK mudah diverifikasi via
                            WhatsApp.
                        </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                        <div className="mb-3.5 flex size-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            <UserCheck className="size-5" />
                        </div>
                        <h3 className="text-base font-bold text-foreground">
                            Sewa dengan Sopir
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            Perjalanan santai dan aman didampingi sopir
                            profesional Elha yang ramah, tepat waktu, dan hafal
                            jalan.
                        </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                        <div className="mb-3.5 flex size-11 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                            <MapPin className="size-5" />
                        </div>
                        <h3 className="text-base font-bold text-foreground">
                            Antar Jemput & Drop Off
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            Layanan jemput di Stasiun Pagadenbaru Subang,
                            Bandara Kertajati (BIJB), atau Soekarno-Hatta kapan
                            saja.
                        </p>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
                        <div className="mb-3.5 flex size-11 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                            <ShieldCheck className="size-5" />
                        </div>
                        <h3 className="text-base font-bold text-foreground">
                            Sewa Korporasi & Dinas
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            Kontrak mingguan dan bulanan khusus operasional
                            perusahaan & proyek dengan unit pengganti jika
                            dibutuhkan.
                        </p>
                    </div>
                </div>
            </div>
        </section>
    );
}
