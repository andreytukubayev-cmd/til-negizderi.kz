// Уроки работают без интернета: сначала сеть, при её отсутствии сохранённая копия
const CACHE = 'til-v13';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
    const url = new URL(e.request.url);
    const library = url.href.startsWith('https://cdn.jsdelivr.net/npm/@supabase/');
    // Вход через Google возвращает параметры в адресе, такие страницы не сохраняем
    if (e.request.method !== 'GET' || url.search || e.request.headers.has('range')) return;
    if (!library && (url.origin !== location.origin || url.pathname.startsWith('/api/'))) return;
    e.respondWith(fetch(e.request).then(r => {
        if (r.status === 200) {
            const copy = r.clone();
            e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy)));
        }
        return r;
    }).catch(async () => (await caches.match(e.request)) || Response.error()));
});
