import {
    KeyRound,
    Phone,
    ShieldCheck,
    Sparkles,
    UserCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface WelcomeStats {
    total_cars: number;
    available_cars: number;
    total_trips: number;
    avg_rating: number;
}

export function WelcomeHero({ stats }: { stats: WelcomeStats }) {
    return (
        <section
            id="beranda"
            className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 py-14 text-white sm:py-20 dark:border-slate-800"
        >
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="grid items-center gap-10 lg:grid-cols-12">
                    <div className="space-y-6 lg:col-span-7">
                        <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/15 px-3.5 py-1.5 text-xs font-medium text-blue-200">
                            <Sparkles className="size-3.5 text-blue-400" />
                            <span>
                                Armada Tahun Muda 2024–2026 • Lepas Kunci &
                                Driver Subang
                            </span>
                        </div>

                        <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl lg:leading-[1.15]">
                            Sewa Mobil Nyaman, Cepat, &{' '}
                            <span className="bg-gradient-to-r from-blue-400 to-cyan-300 bg-clip-text text-transparent">
                                Transparan
                            </span>
                        </h1>

                        <p className="max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                            Pilihan lengkap MPV keluarga, SUV tangguh, City Car,
                            dan Sedan tahun muda yang bersih serta terawat.
                            Tersedia layanan lepas kunci 24 jam maupun dengan
                            sopir profesional.
                        </p>

                        <div className="flex flex-wrap gap-3">
                            <Button
                                asChild
                                size="lg"
                                className="bg-blue-600 text-white hover:bg-blue-500"
                            >
                                <a href="#katalog">Pilih Mobil Sekarang</a>
                            </Button>
                            <Button
                                asChild
                                size="lg"
                                variant="outline"
                                className="border-slate-700 bg-slate-800/70 text-white hover:bg-slate-800"
                            >
                                <a href="#cek-booking">Cek Pesanan Saya</a>
                            </Button>
                        </div>

                        {/* Key Metrics */}
                        <div className="grid grid-cols-2 gap-4 pt-4 sm:grid-cols-4">
                            <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur">
                                <p className="text-2xl font-bold text-white">
                                    {stats.total_cars} Unit
                                </p>
                                <p className="text-xs text-slate-300">
                                    Total Armada Terawat
                                </p>
                            </div>
                            <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur">
                                <p className="text-2xl font-bold text-emerald-400">
                                    {stats.available_cars} Siap
                                </p>
                                <p className="text-xs text-slate-300">
                                    Tersedia Hari Ini
                                </p>
                            </div>
                            <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur">
                                <p className="text-2xl font-bold text-amber-400">
                                    100%
                                </p>
                                <p className="text-xs text-slate-300">
                                    Unit Terawat & Legal
                                </p>
                            </div>
                            <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur">
                                <p className="text-2xl font-bold text-cyan-300">
                                    {stats.total_trips} Trip
                                </p>
                                <p className="text-xs text-slate-300">
                                    Perjalanan Sukses
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Quick Highlight Card */}
                    <div className="lg:col-span-5">
                        <div className="rounded-2xl border border-white/15 bg-white/10 p-6 shadow-2xl backdrop-blur-md">
                            <div className="mb-4 flex items-center justify-between">
                                <div>
                                    <span className="text-xs font-semibold tracking-wider text-blue-300 uppercase">
                                        Keunggulan Elha RentCar
                                    </span>
                                    <h2 className="text-xl font-bold text-white">
                                        Mengapa Sewa di Sini?
                                    </h2>
                                </div>
                                <ShieldCheck className="size-8 text-blue-400" />
                            </div>

                            <div className="space-y-3.5 text-sm">
                                <div className="flex items-start gap-3 rounded-xl bg-slate-900/60 p-3.5">
                                    <KeyRound className="mt-0.5 size-5 shrink-0 text-emerald-400" />
                                    <div>
                                        <p className="font-semibold text-white">
                                            Bisa Lepas Kunci 24 Jam
                                        </p>
                                        <p className="text-xs text-slate-300">
                                            Proses verifikasi KTP & SIM A cepat
                                            tanpa ribet.
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-3 rounded-xl bg-slate-900/60 p-3.5">
                                    <UserCheck className="mt-0.5 size-5 shrink-0 text-cyan-400" />
                                    <div>
                                        <p className="font-semibold text-white">
                                            Opsi Sopir Profesional
                                        </p>
                                        <p className="text-xs text-slate-300">
                                            Sopir ramah, hafal rute dalam & luar
                                            kota.
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-3 rounded-xl bg-slate-900/60 p-3.5">
                                    <Phone className="mt-0.5 size-5 shrink-0 text-emerald-400" />
                                    <div>
                                        <p className="font-semibold text-white">
                                            Hotline 24 Jam & CS Subang
                                        </p>
                                        <p className="text-xs text-slate-300">
                                            +6282115332233 • Respon cepat via
                                            WhatsApp & Gmail resmi.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
