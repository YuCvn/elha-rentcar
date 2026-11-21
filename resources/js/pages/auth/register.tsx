import { Head } from '@inertiajs/react';
import TextLink from '@/components/text-link';
import { login } from '@/routes';

export default function Register() {
    return (
        <>
            <Head title="Pendaftaran Akun Staf" />
            <div className="flex flex-col gap-4 text-center text-sm text-muted-foreground">
                <p>
                    Pendaftaran akun mandiri dinonaktifkan. Akun staf internal
                    (Admin &amp; Marketing) hanya dapat didaftarkan oleh Owner
                    melalui menu Manajemen Akun.
                </p>
                <div>
                    <TextLink href={login()}>Kembali ke Halaman Login</TextLink>
                </div>
            </div>
        </>
    );
}

Register.layout = {
    title: 'Akses Khusus Staf Internal',
    description: 'Hubungi Owner untuk pembuatan akun staf baru',
};
