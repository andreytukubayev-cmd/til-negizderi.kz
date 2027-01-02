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
test('без входа пять сообщений в день на браузер, неудачный ответ не считается', async () => {
    process.env.AI_DAILY_LIMIT = '200';
    global.fetch = async () => ai();
    let cookie = '';
    const ask = n => new Promise(resolve => {
        const res = { setHeader(k, v) { if (k === 'Set-Cookie') cookie = v.split(';')[0]; }, status(c) { this.code = c; return this; }, json(d) { resolve({ ...d, status: this.code }); } };
        handler({ method: 'POST', body: { message: n, mode: 'translate' }, headers: { host: 'site.kz', origin: 'https://site.kz', 'x-real-ip': '8.8.8.8', cookie: `a=1; ${cookie}` } }, res);
    });
    for (let i = 0; i < 5; i++) assert.equal((await ask('г' + i)).left, 4 - i);
    const no = await ask('ещё');
    assert.equal(no.status, 429); assert.equal(no.code, 'limit');
    cookie = 'tn_free=2020-01-01.5';   // вчерашние не считаются
    assert.equal((await ask('завтра')).left, 4);
    const kept = cookie;
    global.fetch = async () => new Response('{}', { status: 500 });
    assert.equal((await ask('сбой')).status, 502); assert.equal(cookie, kept);
});
test('после входа 5 в сутки, поддержавшим 20, сбой проверки входа не просит войти снова', async () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_x';
    let n = 0, known = true, gave = false;
    global.fetch = async (u, o) => {
        u = String(u);
        if (u.includes('/auth/v1/user')) return known ? Response.json({ id: 'u1' }) : new Response('{}', { status: 500 });
        if (u.includes('ai_take')) { const b = JSON.parse(o.body); if (b.p_key !== 'user:u1') return Response.json(true); return Response.json(n < b.p_limit && !!++n); }
        if (u.includes('ai_usage')) return Response.json([{ used: n }]);
        if (u.includes('/authors')) return Response.json([{ status: 'approved', gave }]);
        if (u.includes('ai_cache') || u.includes('site_admins')) return Response.json([]);
        return ai();
    };
    // два сообщения этот же браузер уже потратил до входа
    const ask = m => call(handler, { message: m, mode: 'translate' }, { authorization: 'Bearer t', cookie: `tn_free=${new Date().toISOString().slice(0, 10)}.2` });
    for (let i = 0; i < 3; i++) assert.equal((await ask('п' + i)).left, 2 - i);
    const no = await ask('ещё');
    assert.equal(no.status, 429); assert.equal(no.errorCode, 'limit');
    gave = true;
    assert.equal((await ask('ещё раз')).left, 14);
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
    let row = null, teacher = false;
    global.fetch = async (u, o = {}) => {
        u = String(u);
        if (u.includes('/auth/v1/user')) return Response.json({ id: 'u1' });
        if (u.includes('ai_take')) return Response.json(true);
        if (u.includes('site_admins')) return Response.json([]);
        if (u.includes('/authors')) return Response.json(teacher ? [{ status: 'approved' }] : []);
        if (o.method === 'POST') { row = JSON.parse(o.body); return new Response('', { status: 201 }); }
        return Response.json(row && u.includes(`id=eq.${row.id}`) ? [row] : []);
    };
    assert.equal((await go('POST', { body: { ru: 'Тест', p } })).status, 401);
    assert.equal((await go('POST', { body: { ru: 'Тест', p }, headers: auth })).status, 402);
    teacher = true;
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
test('автор: заявка, кнопка в боте работает только у хозяина, решение одно', async () => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_x'; process.env.TELEGRAM_BOT_TOKEN = '1:test';
    const { default: author } = await import('../api/author.mjs'), { default: hook } = await import('../api/bot.mjs'), { botSecret } = await import('../api/_authors.mjs');
    const U = '11111111-1111-4111-8111-111111111111', BOSS = '22222222-2222-4222-8222-222222222222';
    const rows = {}, set = {}, said = [];
    global.fetch = async (u, o = {}) => {
        u = decodeURIComponent(String(u)); const b = o.body && JSON.parse(o.body);
        if (u.includes('api.telegram.org')) { said.push([u.split('/').pop(), b]); return Response.json({ ok: true, result: { username: 'til_bot' } }); }
        if (u.includes('/auth/v1/user')) return Response.json({ id: o.headers.Authorization.slice(7) });
        if (u.includes('ai_take')) return Response.json(true);
        if (u.includes('site_admins')) return Response.json(u.includes(BOSS) ? [{}] : []);
        if (u.includes('site_settings')) { if (b) { set[b.key] = b.value; return new Response(''); } const k = /key=eq\.(\w+)/.exec(u)[1]; return Response.json(set[k] ? [{ value: set[k] }] : []); }
        if (o.method === 'POST') { rows[b.user_id] = b; return new Response(''); }
        const id = /user_id=eq\.([\w-]+)/.exec(u)?.[1], row = rows[id];
        if (o.method === 'PATCH') { if (row?.status !== 'pending') return Response.json([]); Object.assign(row, b); return Response.json([row]); }
        return Response.json(id ? row ? [row] : [] : Object.values(rows).filter(r => r.status === 'pending'));
    };
    const run = (f, method, body, headers) => new Promise(r => f({ method, body, query: {}, headers: { host: 'site.kz', origin: 'https://site.kz', ...headers } }, { setHeader() {}, status(c) { this.code = c; return this; }, json(d) { r({ ...d, code: this.code }); } }));
    const as = id => ({ authorization: `Bearer ${id}` }), tg = { 'x-telegram-bot-api-secret-token': botSecret() };
    assert.equal((await run(author, 'POST', { action: 'bot' }, as(U))).code, 403);
    const { link } = await run(author, 'POST', { action: 'bot' }, as(BOSS)), code = link.split('start=')[1];
    await run(hook, 'POST', { message: { text: `/start ${'0'.repeat(24)}`, chat: { id: 9, type: 'private' } } }, tg);
    assert.equal(set.bot_chat, undefined);
    await run(hook, 'POST', { message: { text: `/start ${code}`, chat: { id: 5, type: 'private' } } }, tg);
    await run(hook, 'POST', { message: { text: `/start ${code}`, chat: { id: 9, type: 'private' } } }, tg);
    assert.equal(set.bot_chat, '5');
    assert.equal((await run(author, 'POST', { action: 'request', payer: '<b>1' }, as(U))).code, 400);
    assert.equal((await run(author, 'POST', { action: 'request', payer: 'Айгүл С.', gave: true }, as(U))).status, 'pending');
    assert.equal(rows[U].gave, true);
    const ask = said.at(-1)[1]; assert.match(ask.text, /Айгүл С\./); assert.equal(ask.chat_id, '5');
    const tap = (chat, n, headers = tg) => run(hook, 'POST', { callback_query: { id: 'q', data: ask.reply_markup.inline_keyboard[0][n].callback_data, message: { message_id: 1, chat: { id: chat } } } }, headers);
    assert.equal((await tap(5, 0, {})).code, 403);
    await tap(9, 0); assert.equal(rows[U].status, 'pending');
    assert.equal((await run(author, 'POST', { action: 'decide', user: U, ok: true }, as(U))).code, 403);
    await tap(5, 0); assert.equal(rows[U].status, 'approved');
    await tap(5, 1); assert.equal(rows[U].status, 'approved');
    // Автор без взноса поддержал позже: пока ждёт и при отказе уроки остаются за ним
    Object.assign(rows[U], { gave: false });
    assert.equal((await run(author, 'POST', { action: 'request', payer: 'Айгүл С.', gave: true }, as(U))).status, 'approved');
    const mid = await run(author, 'GET', undefined, as(U));
    assert.deepEqual([mid.status, mid.gave, mid.waits], ['approved', false, true]);
    await run(author, 'POST', { action: 'decide', user: U, ok: false }, as(BOSS)); assert.deepEqual([rows[U].status, rows[U].gave], ['approved', false]);
    assert.equal((await run(author, 'GET', undefined, as(BOSS))).bot, 'on');
    delete process.env.SUPABASE_SERVICE_ROLE_KEY; delete process.env.TELEGRAM_BOT_TOKEN;
});

test('общий запас ИИ: баланс переводится в сообщения, деньги и ключ наружу не уходят', async () => {
  const { default: fuel, messagesLeft } = await import('../api/fuel.mjs');
  assert.equal(messagesLeft({ balance_infos: [{ currency: 'USD', total_balance: '1.57' }] }), 1500);
  assert.equal(messagesLeft({ balance_infos: [{ currency: 'USD', total_balance: '0.00' }] }), 0);
  assert.equal(messagesLeft({ balance_infos: [{ currency: 'USD', total_balance: 'x' }] }), null);
  assert.equal(messagesLeft({}), null);
  const real = globalThis.fetch;
  for (const [answer, want] of [[{ ok: true, json: async () => ({ balance_infos: [{ currency: 'USD', total_balance: '2.00' }] }) }, 2000], [{ ok: false, status: 401 }, null]]) {
    globalThis.fetch = async () => answer;
    let body; const headers = {};
    await fuel({ method: 'GET' }, { setHeader: (k, v) => { headers[k] = v; }, status() { return this; }, json(b) { body = b; } });
    assert.deepEqual(body, { left: want });
    assert.match(headers['Cache-Control'], /s-maxage/);
  }
  globalThis.fetch = real;
});
