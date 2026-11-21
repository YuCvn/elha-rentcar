export type AppRole = 'marketing' | 'admin' | 'owner' | 'guest';

export interface RoleTheme {
    switcherBar: string;
    logoBg: string;
    sidebarActive: string;
    mobileNavActive: string;
    settingsNavActive: string;
    headerCard: string;
    primaryButton: string;
    outlineButton: string;
    activeTab: string;
    solidBadge: string;
    softBadge: string;
    accentText: string;
    strongText: string;
    iconText: string;
    softBox: string;
    bannerCard: string;
    iconBox: string;
    codePill: string;
    cardHoverBorder: string;
    softTag: string;
    checkboxAccent: string;
    darkHeroBanner: string;
}

const MARKETING_THEME: RoleTheme = {
    switcherBar: 'border-orange-500/20 bg-orange-500/5',
    logoBg: 'bg-orange-600 text-white',
    sidebarActive:
        'data-[active=true]:bg-orange-500/15 data-[active=true]:text-orange-700 dark:data-[active=true]:text-orange-300',
    mobileNavActive: 'text-orange-600 dark:text-orange-400',
    settingsNavActive:
        'bg-orange-500/15 text-orange-700 hover:bg-orange-500/20 dark:text-orange-300',
    headerCard:
        'border-orange-500/25 bg-gradient-to-r from-orange-500/10 via-card to-card',
    primaryButton: 'bg-orange-600 text-white hover:bg-orange-500',
    outlineButton:
        'border-orange-500/40 text-orange-700 hover:bg-orange-50 dark:text-orange-300 dark:hover:bg-orange-950/40',
    activeTab: 'bg-orange-600 text-white hover:bg-orange-500',
    solidBadge: 'bg-orange-600 text-white',
    softBadge:
        'border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-300',
    accentText: 'text-orange-600 dark:text-orange-400',
    strongText: 'text-orange-700 dark:text-orange-300',
    iconText: 'text-orange-600 dark:text-orange-400',
    softBox: 'border-orange-500/30 bg-orange-500/10',
    bannerCard:
        'border-2 border-orange-500/40 bg-gradient-to-r from-orange-500/15 via-amber-500/10 to-transparent',
    iconBox: 'bg-orange-500 text-white shadow-md shadow-orange-500/30',
    codePill: 'bg-orange-500/10 text-orange-600 dark:text-orange-400',
    cardHoverBorder: 'hover:border-orange-500/50',
    softTag:
        'bg-orange-500/10 text-orange-800 dark:bg-orange-500/20 dark:text-orange-300',
    checkboxAccent: 'text-orange-600 focus:ring-orange-500',
    darkHeroBanner:
        'border-orange-500/20 bg-gradient-to-r from-slate-900 via-orange-950 to-slate-900',
};

const OWNER_THEME: RoleTheme = {
    switcherBar: 'border-purple-500/20 bg-purple-500/5',
    logoBg: 'bg-purple-600 text-white',
    sidebarActive:
        'data-[active=true]:bg-purple-500/15 data-[active=true]:text-purple-700 dark:data-[active=true]:text-purple-300',
    mobileNavActive: 'text-purple-600 dark:text-purple-400',
    settingsNavActive:
        'bg-purple-500/15 text-purple-700 hover:bg-purple-500/20 dark:text-purple-300',
    headerCard:
        'border-purple-500/25 bg-gradient-to-r from-purple-500/10 via-card to-card',
    primaryButton: 'bg-purple-600 text-white hover:bg-purple-500',
    outlineButton:
        'border-purple-500/40 text-purple-700 hover:bg-purple-50 dark:text-purple-300 dark:hover:bg-purple-950/40',
    activeTab: 'bg-purple-600 text-white hover:bg-purple-500',
    solidBadge: 'bg-purple-600 text-white',
    softBadge:
        'border-purple-500/40 bg-purple-500/10 text-purple-700 dark:text-purple-300',
    accentText: 'text-purple-600 dark:text-purple-400',
    strongText: 'text-purple-700 dark:text-purple-300',
    iconText: 'text-purple-600 dark:text-purple-400',
    softBox: 'border-purple-500/30 bg-purple-500/10',
    bannerCard:
        'border-2 border-purple-500/35 bg-gradient-to-r from-purple-500/15 via-violet-500/5 to-transparent',
    iconBox: 'bg-purple-600 text-white shadow-md shadow-purple-500/30',
    codePill: 'bg-purple-500/10 text-purple-600 dark:text-purple-400',
    cardHoverBorder: 'hover:border-purple-500/50',
    softTag:
        'bg-purple-500/10 text-purple-800 dark:bg-purple-500/20 dark:text-purple-300',
    checkboxAccent: 'text-purple-600 focus:ring-purple-500',
    darkHeroBanner:
        'border-purple-500/20 bg-gradient-to-r from-slate-900 via-purple-950 to-slate-900',
};

const ADMIN_THEME: RoleTheme = {
    switcherBar: 'border-blue-500/20 bg-blue-500/5',
    logoBg: 'bg-blue-600 text-white',
    sidebarActive:
        'data-[active=true]:bg-blue-500/15 data-[active=true]:text-blue-700 dark:data-[active=true]:text-blue-300',
    mobileNavActive: 'text-blue-600 dark:text-blue-400',
    settingsNavActive:
        'bg-blue-500/15 text-blue-700 hover:bg-blue-500/20 dark:text-blue-300',
    headerCard:
        'border-blue-500/25 bg-gradient-to-r from-blue-500/10 via-card to-card',
    primaryButton: 'bg-blue-600 text-white hover:bg-blue-500',
    outlineButton:
        'border-blue-500/40 text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950/40',
    activeTab: 'bg-blue-600 text-white hover:bg-blue-500',
    solidBadge: 'bg-blue-600 text-white',
    softBadge:
        'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300',
    accentText: 'text-blue-600 dark:text-blue-400',
    strongText: 'text-blue-700 dark:text-blue-300',
    iconText: 'text-blue-600 dark:text-blue-400',
    softBox: 'border-blue-500/30 bg-blue-500/10',
    bannerCard:
        'border-2 border-blue-500/30 bg-gradient-to-r from-blue-500/15 via-sky-500/5 to-transparent',
    iconBox: 'bg-blue-600 text-white shadow-md shadow-blue-500/30',
    codePill: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    cardHoverBorder: 'hover:border-blue-500/50',
    softTag:
        'bg-blue-500/10 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300',
    checkboxAccent: 'text-blue-600 focus:ring-blue-500',
    darkHeroBanner:
        'border-blue-500/20 bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900',
};

export function getRoleTheme(role?: string): RoleTheme {
    switch (role) {
        case 'marketing':
            return MARKETING_THEME;
        case 'owner':
            return OWNER_THEME;
        case 'admin':
        case 'guest':
        default:
            return ADMIN_THEME;
    }
}
