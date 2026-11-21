import { usePage } from '@inertiajs/react';

import AppLogoIcon from '@/components/app-logo-icon';
import { getRoleTheme } from '@/lib/role-theme';

export default function AppLogo() {
    const { name, auth } = usePage<{
        name: string;
        auth?: { user?: { role?: string } | null };
    }>().props;
    const theme = getRoleTheme(auth?.user?.role);

    return (
        <>
            <div
                className={`flex aspect-square size-8 items-center justify-center rounded-md ${theme.logoBg}`}
            >
                <AppLogoIcon className="size-5 fill-current text-white" />
            </div>
            <div className="ml-1 grid flex-1 text-left text-sm">
                <span className="mb-0.5 truncate leading-tight font-semibold">
                    {name}
                </span>
            </div>
        </>
    );
}
