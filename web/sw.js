/**
 * BrainStorm Quiz - Service Worker
 * Обеспечивает оффлайн-работу и кеширование ресурсов
 * @version 1.0.0
 */

const CACHE_NAME = 'brainstorm-v1';
const STATIC_ASSETS = [
    '/',
    '/game.html',
    '/game.css',
    '/game.js',
    '/admin.html',
    '/admin.css',
    '/admin.js',
    '/stats.html',
    '/stats.css',
    '/stats.js',
    '/manifest.json'
];

/**
 * Событие установки Service Worker
 * Кеширует статические ресурсы приложения
 */
self.addEventListener('install', (event) => {
    console.log('[SW] Installing BrainStorm Service Worker...');

    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('[SW] Caching static assets');
                return cache.addAll(STATIC_ASSETS);
            })
            .then(() => self.skipWaiting())
            .catch((err) => console.error('[SW] Cache failed:', err))
    );
});

/**
 * Событие активации Service Worker
 * Удаляет старые версии кеша
 */
self.addEventListener('activate', (event) => {
    console.log('[SW] Activating BrainStorm Service Worker...');

    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                return Promise.all(
                    cacheNames
                        .filter((name) => name !== CACHE_NAME)
                        .map((name) => {
                            console.log('[SW] Deleting old cache:', name);
                            return caches.delete(name);
                        })
                );
            })
            .then(() => self.clients.claim())
    );
});

/**
 * Стратегия Network First с fallback на кеш
 * Для API-запросов - только сеть
 * Для статических ресурсов - сначала сеть, потом кеш
 */
self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);

    // API-запросы не кешируем (всегда свежие данные)
    if (url.pathname.startsWith('/api/')) {
        event.respondWith(fetch(event.request));
        return;
    }

    // Для остальных ресурсов - Network First
    event.respondWith(
        fetch(event.request)
            .then((response) => {
                // Клонируем ответ для кеширования
                const responseClone = response.clone();

                caches.open(CACHE_NAME)
                    .then((cache) => {
                        cache.put(event.request, responseClone);
                    });

                return response;
            })
            .catch(() => {
                // Если сеть недоступна - берём из кеша
                return caches.match(event.request)
                    .then((cachedResponse) => {
                        if (cachedResponse) {
                            return cachedResponse;
                        }

                        // Для HTML-страниц возвращаем главную
                        if (event.request.headers.get('accept').includes('text/html')) {
                            return caches.match('/');
                        }

                        return new Response('Offline', { status: 503 });
                    });
            })
    );
});

/**
 * Обработка push-уведомлений (для будущего использования)
 */
self.addEventListener('push', (event) => {
    const data = event.data?.json() || {};

    const options = {
        body: data.body || 'Новое уведомление от BrainStorm!',
        icon: '/icon-192.png',
        badge: '/icon-72.png',
        vibrate: [100, 50, 100],
        data: {
            url: data.url || '/'
        }
    };

    event.waitUntil(
        self.registration.showNotification(data.title || 'BrainStorm Quiz', options)
    );
});

/**
 * Обработка клика по уведомлению
 */
self.addEventListener('notificationclick', (event) => {
    event.notification.close();

    event.waitUntil(
        clients.openWindow(event.notification.data.url || '/')
    );
});

console.log('[SW] BrainStorm Service Worker loaded');
