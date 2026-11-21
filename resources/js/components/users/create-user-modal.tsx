import { useForm } from '@inertiajs/react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface CreateUserModalProps {
    onClose: () => void;
}

export function CreateUserModal({ onClose }: CreateUserModalProps) {
    const createForm = useForm({
        name: '',
        email: '',
        phone: '',
        role: 'marketing',
        password: '',
    });

    const handleCreateUser = (e: React.FormEvent) => {
        e.preventDefault();
        createForm.post('/users', {
            preserveScroll: true,
            onSuccess: () => {
                createForm.reset('name', 'email', 'phone', 'password');
                onClose();
            },
        });
    };

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader className="border-b border-border pb-3">
                    <DialogTitle>Tambah Akun Staf</DialogTitle>
                    <DialogDescription>
                        Buat akun baru untuk Admin atau Marketing.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleCreateUser} className="mt-2 space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="new_name">Nama Lengkap Staf *</Label>
                        <Input
                            id="new_name"
                            required
                            value={createForm.data.name}
                            onChange={(e) =>
                                createForm.setData('name', e.target.value)
                            }
                            placeholder="Contoh: Siska Marketing Subang"
                        />
                        <InputError message={createForm.errors.name} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="new_email">Alamat Email Login *</Label>
                        <Input
                            id="new_email"
                            type="email"
                            required
                            value={createForm.data.email}
                            onChange={(e) =>
                                createForm.setData('email', e.target.value)
                            }
                            placeholder="siska@elha.co.id"
                        />
                        <InputError message={createForm.errors.email} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="new_phone">Nomor WhatsApp Staf</Label>
                        <Input
                            id="new_phone"
                            value={createForm.data.phone}
                            onChange={(e) =>
                                createForm.setData('phone', e.target.value)
                            }
                            placeholder="0821-xxxx-xxxx"
                        />
                        <InputError message={createForm.errors.phone} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="new_role">Jabatan / Peran Akun *</Label>
                        <select
                            id="new_role"
                            aria-label="Jabatan atau peran akun"
                            value={createForm.data.role}
                            onChange={(e) =>
                                createForm.setData('role', e.target.value)
                            }
                            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
                        >
                            <option value="marketing">Marketing & Sales</option>
                            <option value="admin">Admin Operasional</option>
                        </select>
                        <InputError message={createForm.errors.role} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="new_password">Kata Sandi Login *</Label>
                        <Input
                            id="new_password"
                            type="password"
                            required
                            minLength={8}
                            placeholder="Minimal 8 karakter"
                            value={createForm.data.password}
                            onChange={(e) =>
                                createForm.setData('password', e.target.value)
                            }
                        />
                        <InputError message={createForm.errors.password} />
                    </div>

                    <div className="flex justify-end gap-2 pt-3">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                        >
                            Batal
                        </Button>
                        <Button
                            type="submit"
                            disabled={createForm.processing}
                            className="bg-purple-600 text-white hover:bg-purple-500"
                        >
                            Daftarkan Akun
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
