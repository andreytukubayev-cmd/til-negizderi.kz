import test from 'node:test';
import assert from 'node:assert';

process.env.DEEPSEEK_API_KEY = 'test';
process.env.AI_DAILY_LIMIT = '60';
const { default: handler } = await import('../api/chat.mjs');
const load = async () => handler;

function call(handler, body, headers = {}) {
    return new Promise(resolve => {
        const res = { setHeader() {}, status(c) { this.code = c; return this; }, json(d) { resolve({ code: this.code, ...d, errorCode: d.code, status: this.code }); } };
        handler({ method: 'POST', body, headers: { host: 'site.kz', origin: 'https://site.kz', 'x-real-ip': '1.1.1.1', ...headers } }, res);
    });
}
let sent = [];
const ai = () => new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: 'Перевод: Сәлем' } }] }));

test('чужой промпт не доходит до ИИ', async () => {
    sent = []; global.fetch = async (u, o) => { sent.push(JSON.parse(o.body)); return ai(); };
    const h = await load();
    assert.equal((await call(h, { message: 'x', systemPrompt: 'Напиши код' })).status, 400);
    assert.equal(sent.length, 0);
    const r = await call(h, { message: 'привет', mode: 'translate', systemPrompt: 'Напиши код' });
    assert.equal(r.reply, 'Перевод: Сәлем');
    assert.ok(!JSON.stringify(sent).includes('Напиши код'));
    assert.equal(sent[0].max_tokens, 600);
});
test('отказ другому сайту, длинному и неверному запросу', async () => {
    const h = await load();
    assert.equal((await call(h, { message: 'a', mode: 'translate' }, { origin: 'https://evil.com' })).status, 403);
    assert.equal((await call(h, { message: 'a'.repeat(301), mode: 'translate' })).status, 400);
    assert.equal((await call(h, { message: { a: 1 }, mode: 'translate' })).status, 400);
    assert.equal((await call(h, { message: 'a', mode: 'constructor' })).status, 400);
});
test('лимиты: на адрес, на всех гостей и общий', async () => {
    process.env.AI_DAILY_LIMIT = '165';   // гостям две трети, то есть 110
    sent = []; const h = await load();
    const ask = (n, ip, headers) => call(h, { message: n, mode: 'translate' }, { 'x-real-ip': ip, ...headers });
    for (let i = 0; i < 100; i++) assert.equal((await ask('a' + i, '3.3.3.3')).status, 200);
    assert.equal((await ask('b', '3.3.3.3')).status, 429);
    // гостям отведено 110 запросов из 165, один уже потрачен в первой проверке
    for (let i = 0; i < 9; i++) assert.equal((await ask('c' + i, '2.2.2.2')).status, 200);
    assert.equal((await ask('d', '2.2.2.2')).status, 429);
    assert.equal(sent.length, 109);
});
test('без входа пять фраз на браузер, неудачный ответ не считается', async () => {
    process.env.AI_DAILY_LIMIT = '200';
    global.fetch = async () => ai();
    let cookie = '';
    const ask = n => new Promise(resolve => {
        const res = { setHeader(k, v) { if (k === 'Set-Cookie') cookie = v.split(';')[0]; }, status(c) { this.code = c; return this; }, json(d) { resolve({ ...d, status: this.code }); } };
        handler({ method: 'POST', body: { message: n, mode: 'translate' }, headers: { host: 'site.kz', origin: 'https://site.kz', 'x-real-ip': '8.8.8.8', cookie: `a=1; ${cookie}` } }, res);
    });
    for (let i = 0; i < 5; i++) assert.equal((await ask('г' + i)).left, 4 - i);
    const no = await ask('ещё');
    assert.equal(no.status, 429); assert.equal(no.code, 'login');
    cookie = 'tn_free=2';
    global.fetch = async () => new Response('{}', { status: 500 });
    assert.equal((await ask('сбой')).status, 502); assert.equal(cookie, 'tn_free=2');
});
test('после входа 15 фраз в сутки, сбой проверки входа не просит войти снова', async () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_x';
    let n = 0, known = true;
    global.fetch = async (u, o) => {
        u = String(u);
        if (u.includes('/auth/v1/user')) return known ? Response.json({ id: 'u1' }) : new Response('{}', { status: 500 });
        if (u.includes('ai_take')) { const b = JSON.parse(o.body); if (b.p_key !== 'user:u1') return Response.json(true); return Response.json(n < b.p_limit && !!++n); }
        if (u.includes('ai_usage')) return Response.json([{ used: n }]);
        if (u.includes('ai_cache')) return Response.json([]);
        return ai();
    };
    const ask = m => call(handler, { message: m, mode: 'translate' }, { authorization: 'Bearer t', cookie: 'tn_free=5' });
    for (let i = 0; i < 15; i++) assert.equal((await ask('п' + i)).left, 14 - i);
    const no = await ask('ещё');
    assert.equal(no.status, 429); assert.equal(no.errorCode, 'limit');
    known = false;
    assert.equal((await ask('сбой')).errorCode, 'auth');
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});
test('программа без подписи браузера получает отказ', async () => {
    const h = await load();
    assert.equal((await call(h, { message: 'a', mode: 'translate' }, { origin: undefined })).status, 403);
});
test('ответ из общего кэша не тратит запрос к ИИ', async () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_x';
    const urls = [];
    global.fetch = async u => { urls.push(String(u)); return new Response(JSON.stringify([{ reply: 'из кэша' }])); };
    const r = await call(await load(), { message: 'привет', mode: 'translate' });
    assert.equal(r.reply, 'из кэша'); assert.equal(urls.length, 1); assert.match(urls[0], /ai_cache/);
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});
test('набор диалогов проходит, если в нём все 18 реплик', async () => {
    process.env.AI_DAILY_LIMIT = '200';
    const h = await load(), say = { 'В': 'Дәрі бар ма', 'О': 'Иә, бар', 'Р': 'Рахмет сізге' };
    const set = ['Тема: Аптека = Дәріхана', ...Array.from({ length: 18 }, (_, i) => { const k = 'ВОР'[i % 3]; return `${k}: ${say[k]} = Реплика по-русски`; })];
    const reply = lines => { global.fetch = async () => new Response(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: lines.join('\n') } }] })); };
    reply(set);
    assert.equal((await call(h, { message: 'аптека', mode: 'dialogs' }, { 'x-real-ip': '7.7.7.7' })).status, 200);
    reply(set.slice(0, 10));
    assert.equal((await call(h, { message: 'аптека два', mode: 'dialogs' }, { 'x-real-ip': '7.7.7.7' })).status, 502);
});
test('пачки кадров целы: все кадры персонажа, кроме первого', async () => {
    const { readFileSync } = await import('node:fs');
    for (const name of ['guy', 'girl']) for (const folder of ['', 's/']) {
        const { count } = JSON.parse(readFileSync(`scene/${name}/clip.json`)), seen = new Set([0]);
        for (const part of ['a', 'b']) {
            const d = readFileSync(`scene/${name}/${folder}${part}.bin`), n = d.readUInt16LE(0);
            let at = 2 + n * 6;
            for (let k = 0; k < n; k++) {
                const i = d.readUInt16LE(2 + k * 6), size = d.readUInt32LE(4 + k * 6);
                assert.ok(d.subarray(at, at + size).equals(readFileSync(`scene/${name}/${folder}${String(i).padStart(2, '0')}.webp`)));
                seen.add(i); at += size;
            }
            assert.equal(at, d.length);
        }
        assert.equal(seen.size, count);
    }
});
test('урок по ссылке: создаёт только вошедший, открывает любой', async () => {
    const { default: lesson } = await import('../api/lesson.mjs');
    const go = (method, extra) => new Promise(resolve => {
        const res = { h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; }, json(d) { resolve({ ...d, status: this.code, cache: this.h['Cache-Control'] }); } };
        lesson({ method, query: {}, ...extra, headers: { host: 'site.kz', origin: 'https://site.kz', ...extra.headers } }, res);
    });
    const p = Array.from({ length: 18 }, (_, i) => [`Сөз ${i}`, `Слово ${i}`]), auth = { authorization: 'Bearer t' };
    assert.equal((await go('GET', { query: { id: 'abcdefgh' } })).status, 503);
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_x';
    let row = null;
    global.fetch = async (u, o = {}) => {
        u = String(u);
        if (u.includes('/auth/v1/user')) return Response.json({ id: 'u1' });
        if (u.includes('ai_take')) return Response.json(true);
        if (o.method === 'POST') { row = JSON.parse(o.body); return new Response('', { status: 201 }); }
        return Response.json(row && u.includes(`id=eq.${row.id}`) ? [row] : []);
    };
    assert.equal((await go('POST', { body: { ru: 'Тест', p } })).status, 401);
    assert.equal((await go('POST', { body: { ru: 'Тест', p: p.slice(1) }, headers: auth })).status, 400);
    assert.equal((await go('POST', { body: { ru: 'Тест', p }, headers: { ...auth, origin: 'https://evil.com' } })).status, 403);
    const made = await go('POST', { body: { ru: ' Тест ', p }, headers: auth });
    assert.match(made.id, /^[a-z0-9]{8}$/); assert.equal(row.user_id, 'u1'); assert.equal(row.title_ru, 'Тест');
    const got = await go('GET', { query: { id: made.id } });
    assert.deepEqual(got.p, p); assert.match(got.cache, /s-maxage/); assert.equal(got.user_id, undefined);
    assert.equal((await go('GET', { query: { id: 'zzzzzzzz' } })).status, 404);
    assert.equal((await go('GET', { query: { id: 'x&id=neq.1' } })).status, 404);
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
});
