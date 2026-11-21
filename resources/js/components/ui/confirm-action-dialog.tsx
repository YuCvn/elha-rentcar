import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';

interface ConfirmActionDialogProps {
    open: boolean;
    title: string;
    description: string;
    confirmLabel?: string;
    cancelLabel?: string;
    isProcessing?: boolean;
    onConfirm: () => void;
    onClose: () => void;
}

export function ConfirmActionDialog({
    open,
    title,
    description,
    confirmLabel = 'Ya, Hapus',
    cancelLabel = 'Batal',
    isProcessing = false,
    onConfirm,
    onClose,
}: ConfirmActionDialogProps) {
    return (
        <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                <DialogFooter className="mt-2 gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        disabled={isProcessing}
                        onClick={onClose}
                    >
                        {cancelLabel}
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={isProcessing}
                        onClick={onConfirm}
                    >
                        {isProcessing ? 'Memproses...' : confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
