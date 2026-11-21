const CACHE_NAME = 'elha-rentcar-v2';

const DYNAMIC_PATH_PREFIXES = [
    '/dashboard',
    '/fleet',
    '/bookings',
    '/users',
    '/settings',
    '/switch-role',
    '/login',
    '/logout',
    '/register',
    '/api/',
    '/android-guide',
    '/reports/',
];

self.addEventListener('install', (event) => {
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(['/manifest.json', '/favicon.svg']);
        }),
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((key) => key !== CACHE_NAME)
                        .map((key) => caches.delete(key)),
                ),
            ),
    );
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') {
        return;
    }

    if (event.request.headers.get('X-Inertia')) {
        return;
    }

    const url = new URL(event.request.url);
    if (
        url.origin !== self.location.origin ||
        DYNAMIC_PATH_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))
    ) {
        return;
    }

    const isStaticAsset =
        url.pathname === '/manifest.json' ||
        url.pathname === '/favicon.svg' ||
        url.pathname.startsWith('/build/');

    if (!isStaticAsset) {
        return;
    }

    event.respondWith(
        fetch(event.request).catch(() => {
            return caches.match(event.request);
        }),
    );
});
