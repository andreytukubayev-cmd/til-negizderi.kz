import test from 'node:test';
import assert from 'node:assert';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'secret';
const { default: klass } = await import('../api/class.mjs'), { default: lesson } = await import('../api/lesson.mjs');
const run = (h, method, body, query = {}, user) => new Promise(ok => h({ method, body, query, headers: { host: 's', origin: 'https://s', ...(user && { authorization: `Bearer ${user}` }) } },
    { setHeader() {}, status(c) { this.c = c; return this; }, json(d) { ok({ code: this.c, ...d }); } }));
const pupil = 'abcdefgh12345678', marks = '-'.repeat(18), good = { id: 'abcd2345', pupil, name: 'Алия К.', marks };
let asked = [];
const base = answer => { asked = []; global.fetch = async (u, o = {}) => {
    asked.push([o.method || 'GET', String(u), o.body]);
    if (String(u).includes('/auth/')) return new Response(JSON.stringify({ id: 'u1' }));
    return new Response(JSON.stringify(answer(String(u), o) ?? null));
}; };

test('ученик отправляет отметки без входа, неверное не доходит до базы', async () => {
    base(() => ({ state: 'ok', marks }));
    assert.equal((await run(klass, 'POST', good)).code, 200);
    for (const bad of [{ pupil: 'x' }, { marks: '9' }, { name: '1' }, { name: '' }, { id: '../x' }]) assert.ok((await run(klass, 'POST', { ...good, ...bad })).code >= 400);
    assert.equal(asked.length, 1);
    base(() => ({ state: 'closed' })); assert.equal((await run(klass, 'POST', good)).code, 410);
    base(() => ({ state: 'full' })); assert.equal((await run(klass, 'POST', good)).code, 429);
});
test('таблицу видит только тот, кто создал игру', async () => {
    base(u => u.includes('class_lessons') ? [] : [{ name: 'Алия' }]);
    assert.equal((await run(klass, 'GET', undefined, { id: 'abcd2345' })).code, 401);
    const r = await run(klass, 'GET', undefined, { id: 'abcd2345' }, 't');
    assert.equal(r.code, 404); assert.equal(r.pupils, undefined);
    assert.ok(asked.some(([, u]) => u.includes('user_id=eq.u1'))); assert.ok(!asked.some(([, u]) => u.includes('class_results')));
    assert.equal((await run(klass, 'POST', { action: 'remove', id: 'abcd2345' }, {}, 't')).code, 404);
});
test('готовая тема доступна каждому, свой урок только автору', async () => {
    base(u => u.includes('ai_take') ? true : []);
    const r = await run(lesson, 'POST', { theme: 'stud_stolovaya', grp: '9 Б' }, {}, 't');
    assert.equal(r.code, 200);
    const saved = JSON.parse(asked.find(([m, u]) => m === 'POST' && u.includes('class_lessons'))[2]);
    assert.equal(saved.theme, 'stud_stolovaya'); assert.equal(saved.phrases, null); assert.equal(saved.grp, '9 Б');
    assert.equal((await run(lesson, 'POST', { theme: 'constructor' }, {}, 't')).code, 400);
    assert.equal((await run(lesson, 'POST', { ru: 'х', p: [] }, {}, 't')).code, 402);
});
