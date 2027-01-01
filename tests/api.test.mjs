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
    sent = []; const h = await load();
    const ask = (n, ip, headers) => call(h, { message: n, mode: 'translate' }, { 'x-real-ip': ip, ...headers });
    for (let i = 0; i < 30; i++) assert.equal((await ask('a' + i, '3.3.3.3')).status, 200);
    assert.equal((await ask('b', '3.3.3.3')).status, 429);
    // гостям отведено 40 запросов из 60, один уже потрачен в первой проверке
    for (let i = 0; i < 9; i++) assert.equal((await ask('c' + i, '2.2.2.2')).status, 200);
    assert.equal((await ask('d', '2.2.2.2')).status, 429);
    assert.equal(sent.length, 39);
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
