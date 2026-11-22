import { RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { applyCarImageFallback } from '@/lib/rental-utils';
import type { Car } from '@/types/rental';

interface CarImageLightboxProps {
    car: Car;
    onClose: () => void;
}

export function CarImageLightbox({ car, onClose }: CarImageLightboxProps) {
    const [zoomScale, setZoomScale] = useState(1);

    if (!car.image_url) {
        return null;
    }

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open) {
                    onClose();
                }
            }}
        >
            <DialogContent
                showCloseButton={false}
                className="flex h-[92vh] w-[96vw] max-w-5xl flex-col justify-between gap-3 border-white/10 bg-black/95 p-4 text-white backdrop-blur-md sm:max-w-5xl"
            >
                <DialogTitle className="sr-only">
                    Foto Detail {car.name} ({car.license_plate})
                </DialogTitle>
                <DialogDescription className="sr-only">
                    Pratinjau foto kendaraan dengan kontrol perbesaran gambar.
                </DialogDescription>

                {/* Top bar controls */}
                <div className="flex w-full items-center justify-between border-b border-white/10 pb-3 text-white">
                    <div className="flex items-center gap-2">
                        <Badge className="bg-blue-600 text-white">
                            Foto Detail
                        </Badge>
                        <span className="text-sm font-bold sm:text-base">
                            {car.name}
                        </span>
                        <span className="font-mono text-xs text-slate-400">
                            ({car.license_plate})
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                                setZoomScale((s) => Math.max(0.75, s - 0.25))
                            }
                            className="size-8 border-slate-700 bg-slate-800 p-0 text-white hover:bg-slate-700"
                            title="Zoom Out"
                        >
                            <ZoomOut className="size-4" />
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setZoomScale(1)}
                            className="h-8 border-slate-700 bg-slate-800 px-2.5 text-xs text-white hover:bg-slate-700"
                            title="Reset Zoom"
                        >
                            <RotateCcw className="mr-1 size-3" />
                            {Math.round(zoomScale * 100)}%
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                                setZoomScale((s) => Math.min(2.5, s + 0.25))
                            }
                            className="size-8 border-slate-700 bg-slate-800 p-0 text-white hover:bg-slate-700"
                            title="Zoom In"
                        >
                            <ZoomIn className="size-4" />
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={onClose}
                            className="ml-2 size-8 border-slate-700 bg-rose-600/80 p-0 text-white hover:bg-rose-600"
                            title="Tutup"
                        >
                            <X className="size-4" />
                        </Button>
                    </div>
                </div>

                {/* Centered Image with Zoom Scale */}
                <div className="flex w-full flex-1 items-center justify-center overflow-auto p-2">
                    <img
                        src={car.image_url}
                        alt={car.name}
                        onError={applyCarImageFallback}
                        style={{
                            transform: `scale(${zoomScale})`,
                            transition: 'transform 0.15s ease',
                        }}
                        className="max-h-[72vh] max-w-full origin-center rounded-xl object-contain shadow-2xl"
                    />
                </div>

                {/* Footer instructions */}
                <div className="pt-1 text-center text-xs text-slate-400">
                    Gunakan tombol zoom di kanan atas untuk
                    memperbesar/memperkecil gambar, atau tekan Esc untuk
                    menutup.
                </div>
            </DialogContent>
        </Dialog>
    );
}
