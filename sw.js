// Уроки работают без интернета: сначала сеть, при её отсутствии сохранённая копия
const CACHE = 'til-v49';
// Голос и картинки почти не меняются: берём сохранённые сразу. Если запись переделана под тем же именем, поднимите номер
const FILES = 'til-files-3', heavy = path => /^\/(audio\/.+\.mp3|scene\/)/.test(path);

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== FILES).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
    const url = new URL(e.request.url);
    // Монитор батареи живёт отдельно от уроков: его страницу и данные кэш не трогает
    if (/^\/bms(\/|$)/.test(url.pathname) && url.origin === location.origin) return;
    const library = url.href.startsWith('https://cdn.jsdelivr.net/npm/@supabase/');
    // Вход через Google возвращает параметры в адресе, такие страницы не сохраняем
    if (e.request.method !== 'GET' || (url.search && !heavy(url.pathname)) || e.request.headers.has('range')) return;
    if (!library && (url.origin !== location.origin || url.pathname.startsWith('/api/'))) return;
    if (!library && heavy(url.pathname)) return e.respondWith(caches.open(FILES).then(async c => {
        const saved = await c.match(e.request);
        if (saved) return saved;
        const r = await fetch(e.request, { cache: 'no-cache' });   // если под тем же именем новый файл, сервер его отдаст
        if (r.status === 200) e.waitUntil(c.put(e.request, r.clone()));
        return r;
    }));
    e.respondWith(fetch(e.request).then(r => {
        if (r.status === 200) {
            const copy = r.clone();
            e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy)));
        }
        return r;
    }).catch(async () => (await caches.match(e.request)) || Response.error()));
});
