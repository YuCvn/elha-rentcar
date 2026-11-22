import { router } from '@inertiajs/react';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import type { FlashToast } from '@/types/ui';

export function useFlashToast(): void {
    const lastShownRef = useRef<{ signature: string; time: number }>({
        signature: '',
        time: 0,
    });

    useEffect(() => {
        const showToast = (data?: FlashToast | null) => {
            if (!data || !data.message) {
                return;
            }

            const now = Date.now();
            const signature = `${data.type}:${data.message}`;
            if (
                lastShownRef.current.signature === signature &&
                now - lastShownRef.current.time < 500
            ) {
                return;
            }

            lastShownRef.current = { signature, time: now };

            const duration = 2000;
            if (data.type === 'error') {
                toast.error(data.message, { duration });
            } else if (data.type === 'success') {
                toast.success(data.message, { duration });
            } else if (data.type === 'warning') {
                toast.warning(data.message, { duration });
            } else {
                toast.info(data.message, { duration });
            }
        };

        const removeFlashListener = router.on('flash', (event) => {
            const flash = (
                event.detail as unknown as {
                    flash?: { toast?: FlashToast };
                }
            )?.flash;
            showToast(flash?.toast);
        });

        const removeSuccessListener = router.on('success', (event) => {
            const pageProps = (
                event.detail as unknown as {
                    page?: { props?: { flash?: { toast?: FlashToast } } };
                }
            )?.page?.props;
            showToast(pageProps?.flash?.toast);
        });

        // Intercept HTTP exceptions (403, 422, etc.) and surface specific backend error messages
        const removeHttpExceptionListener = router.on(
            'httpException',
            (event) => {
                const response = event.detail.response;
                const serverMessage = (
                    response?.data as { message?: unknown } | undefined
                )?.message;
                const cleanMessage =
                    typeof serverMessage === 'string' &&
                    serverMessage.trim() !== ''
                        ? serverMessage.trim()
                        : null;

                if (response?.status === 403) {
                    toast.error(
                        cleanMessage ??
                            'Akses Anda hanya untuk melihat data ini.',
                        {
                            duration: 2500,
                        },
                    );
                    return false;
                }
                if (response?.status === 422) {
                    toast.error(
                        cleanMessage ??
                            'Tindakan tidak dapat diproses karena tidak memenuhi ketentuan.',
                        { duration: 3000 },
                    );
                    return false;
                }
                if (response?.status === 429) {
                    toast.error(
                        cleanMessage ??
                            'Terlalu banyak permintaan dalam waktu singkat. Silakan tunggu beberapa saat sebelum mencoba lagi.',
                        { duration: 3500 },
                    );
                    return false;
                }
            },
        );

        return () => {
            removeFlashListener();
            removeSuccessListener();
            removeHttpExceptionListener();
        };
    }, []);
}
