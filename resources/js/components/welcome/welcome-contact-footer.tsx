import {
    Car as CarIcon,
    Clock,
    Home,
    Mail,
    MapPin,
    MessageCircle,
    Phone,
    Sparkles,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function WelcomeContactFooter() {
    return (
        <section
            id="kontak"
            className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"
        >
            <div className="rounded-3xl border border-blue-500/20 bg-gradient-to-br from-blue-600/10 via-slate-900/40 to-emerald-600/10 p-6 sm:p-10">
                <div className="mb-8 max-w-3xl">
                    <Badge className="mb-3 bg-blue-600 text-white">
                        Kontak & Layanan Resmi
                    </Badge>
                    <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                        Hubungi Layanan Rental Mobil Subang
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
                        Butuh sewa mobil mendadak, konsultasi armada, atau
                        penjemputan khusus di Stasiun Pagadenbaru & Bandara?
                        Hubungi kami langsung melalui WhatsApp, Telepon, maupun
                        Gmail resmi.
                    </p>
                </div>

                <div className="grid gap-6 md:grid-cols-3">
                    {/* Card 1: WhatsApp & Phone */}
                    <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-6 shadow-xs">
                        <div>
                            <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                <Phone className="size-6" />
                            </div>
                            <h3 className="text-lg font-bold text-foreground">
                                Hotline & WhatsApp 24 Jam
                            </h3>
                            <p className="mt-1 font-mono text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                                +62 821-1533-2233
                            </p>
                            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                                Respon cepat untuk booking kilat, cek
                                ketersediaan mobil hari ini, atau bantuan
                                darurat di jalan.
                            </p>
                        </div>
                        <div className="mt-5 flex flex-col gap-2">
                            <Button
                                asChild
                                className="w-full gap-2 bg-emerald-600 text-white hover:bg-emerald-500"
                            >
                                <a
                                    href="https://wa.me/6282115332233?text=Halo%20Admin%20Elha%20Rent%20Car%20Subang,%20saya%20ingin%20tanya%20sewa%20mobil"
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    <MessageCircle className="size-4" />
                                    <span>Chat WhatsApp Langsung</span>
                                </a>
                            </Button>
                            <Button
                                asChild
                                variant="outline"
                                className="w-full gap-2"
                            >
                                <a href="tel:+6282115332233">
                                    <Phone className="size-4" />
                                    <span>Telepon Seluler</span>
                                </a>
                            </Button>
                        </div>
                    </div>

                    {/* Card 2: Gmail / Email Resmi */}
                    <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-6 shadow-xs">
                        <div>
                            <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
                                <Mail className="size-6" />
                            </div>
                            <h3 className="text-lg font-bold text-foreground">
                                Gmail & Penawaran Resmi
                            </h3>
                            <p className="mt-1 font-mono text-base font-bold break-all text-blue-600 dark:text-blue-400">
                                elhasubang@gmail.com
                            </p>
                            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                                Kirim permintaan sewa korporat, instansi
                                pemerintahan, sewa bulanan, proposal kemitraan,
                                atau invoice resmi.
                            </p>
                        </div>
                        <div className="mt-5">
                            <Button
                                asChild
                                variant="outline"
                                className="w-full gap-2 border-blue-500/30 text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/30"
                            >
                                <a href="mailto:elhasubang@gmail.com?subject=Permintaan%20Sewa%20Mobil%20Elha%20Subang">
                                    <Mail className="size-4" />
                                    <span>Kirim Email / Surat</span>
                                </a>
                            </Button>
                        </div>
                    </div>

                    {/* Card 3: Lokasi & Jam Operasional */}
                    <div className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-6 shadow-xs">
                        <div>
                            <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                                <MapPin className="size-6" />
                            </div>
                            <h3 className="text-lg font-bold text-foreground">
                                Pool Armada Subang
                            </h3>
                            <p className="mt-1 text-sm font-semibold text-foreground">
                                Subang Kota, Pagaden & Pamanukan
                            </p>
                            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                                Melayani serah terima unit di pool atau
                                antar-jemput ke Stasiun Pagadenbaru, Hotel,
                                Kantor, hingga Tol Cipali.
                            </p>
                        </div>
                        <div className="mt-5 rounded-xl border border-border/50 bg-muted/40 p-3 text-center text-xs text-muted-foreground">
                            <p className="font-semibold text-foreground">
                                Jam Operasional: 24 Jam Non-Stop
                            </p>
                            <p className="mt-0.5 text-[11px]">
                                Senin – Minggu termasuk Hari Libur Nasional
                            </p>
                        </div>
                    </div>
                </div>

                {/* Footer Info Strip */}
                <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row">
                    <p>
                        © 2026 PT Elha Rent Car Subang. Seluruh hak cipta
                        dilindungi.
                    </p>
                    <p className="flex items-center gap-3 font-medium">
                        <span>Hotline: +6282115332233</span>
                        <span>•</span>
                        <span>Gmail: elhasubang@gmail.com</span>
                    </p>
                </div>
            </div>
        </section>
    );
}

export function WelcomeMobileNav() {
    return (
        <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-slate-200 bg-white/95 py-2 backdrop-blur md:hidden dark:border-slate-800 dark:bg-slate-900/95">
            <a
                href="#beranda"
                className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-400"
            >
                <Home className="size-5" />
                <span>Beranda</span>
            </a>
            <a
                href="#katalog"
                className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-blue-600 dark:text-blue-400"
            >
                <CarIcon className="size-5" />
                <span>Armada</span>
            </a>
            <a
                href="#services"
                className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-400"
            >
                <Sparkles className="size-5" />
                <span>Services</span>
            </a>
            <a
                href="#cek-booking"
                className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-400"
            >
                <Clock className="size-5" />
                <span>Booking</span>
            </a>
            <a
                href="#kontak"
                className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400"
            >
                <Phone className="size-5" />
                <span>Kontak</span>
            </a>
        </nav>
    );
}
