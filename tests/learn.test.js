// Запуск: node --test
const test = require('node:test');
const assert = require('node:assert');
const C = require('../js/learn.js');

global.window = {}; global.document = { addEventListener() {} };
require('../js/wheels_library.js');
const bank = C.buildBank(window.WHEELS_LIBRARY);

test('у каждой темы три урока по шесть фраз', () => {
    for (const id of Object.keys(window.WHEELS_LIBRARY))
        for (const n of [0, 1, 2]) assert.equal(C.lessonItems(bank, id, n).length, 6, `${id}:${n}`);
});
test('варианты ответа: четыре разных, верный один', () => {
    for (const item of bank) for (const side of ['kk', 'ru']) {
        const o = C.options(item, bank, side);
        assert.equal(new Set(o.map(C.norm)).size, 4, item.id);
        assert.equal(o.filter(x => x === item[side]).length, 1, item.id);
    }
});
test('из плиток всегда собирается фраза', () => {
    for (const item of bank) {
        const t = C.tiles(item, bank);
        for (const w of C.words(item.kk)) { const i = t.indexOf(w); assert.ok(i >= 0, item.id); t.splice(i, 1); }
    }
});
test('интервалы растут, ошибка возвращает фразу на сегодня', () => {
    const p = C.empty(); let day = '2027-01-30';
    C.grade(p, 'a', true, day); assert.deepEqual(p.items.a, { b: 1, n: 1, d: '2027-01-31' });
    C.grade(p, 'a', true, day); assert.equal(p.items.a.b, 1, 'повтор раньше срока не повышает уровень');
    C.grade(p, 'a', true, '2027-01-31'); assert.equal(p.items.a.d, '2027-02-02');
    C.grade(p, 'a', false, '2027-02-02'); assert.equal(p.items.a.d, '2027-02-02'); assert.equal(p.items.a.b, 1);
});
test('серия дней', () => {
    const p = C.empty(); C.addXp(p, 5, '2026-12-31'); C.addXp(p, 5, '2027-01-01');
    assert.equal(C.streak(p, '2027-01-01'), 2); assert.equal(C.streak(p, '2027-01-02'), 2); assert.equal(C.streak(p, '2027-01-03'), 0);
});
test('слияние устройств ничего не теряет, удаление сохраняется', () => {
    const a = C.sanitize({ items: { x: { b: 3, n: 5, d: 'z' } }, days: { d1: 10 }, saved: { s: { del: 1, t: 2 } } });
    const b = C.sanitize({ items: { x: { b: 1, n: 1, d: 'q' }, y: { b: 1, n: 1, d: 'q' } }, days: { d1: 4, d2: 7 }, saved: { s: { ru: 'а', kk: 'б', t: 1 } } });
    const m = C.merge(a, b);
    assert.equal(m.items.x.b, 3); assert.ok(m.items.y); assert.equal(C.totalXp(m), 17); assert.ok(m.saved.s.del);
});
test('сравнение сказанного с фразой', () => {
    assert.equal(C.similarity('бул не', 'Бұл не?'), 1);
    assert.ok(C.similarity('кешіріңіз қайталай аласызба', 'Кешіріңіз, қайталай аласыз ба?') > 0.9);
    assert.ok(C.similarity('бұл сорпа', 'Картамен төлеуге бола ма?') < 0.5);
    assert.equal(C.similarity('', 'Бұл не?'), 0);
});
test('каждая фраза тем озвучена', () => {
    const fs = require('node:fs'), names = new Set(JSON.parse(fs.readFileSync(`${__dirname}/../audio/index.json`)));
    for (const b of bank) {
        const n = C.audioName(b.kk, b.circle === 'middle' ? 'f' : 'm');
        assert.ok(names.has(n) && fs.statSync(`${__dirname}/../audio/${n}.mp3`).size > 3000, b.kk);
        assert.ok(names.has(C.audioName(b.ru, b.circle === 'middle' ? 'w' : 'r')), b.ru);
    }
});
test('поиск в базе', () => {
    assert.equal(C.findExact(bank, 'сколько это стоит').kk, 'Бұл қанша тұрады?');
    assert.ok(C.findSimilar(bank, 'сколько стоит билет на самолет').length);
    assert.equal(C.findExact(bank, '?!'), null);
});

test('уровни: звёзды, следующий этап и звание считаются по пройденному', () => {
    assert.deepEqual([C.starsFor(6, 6), C.starsFor(8, 10), C.starsFor(1, 10)], [3, 2, 1]);
    const p = C.empty();
    assert.equal(C.nextStage(p, 't'), 0);
    for (const i of [0, 1, 2, 3, 4]) p.lessons[`t:${i}`] = 2;
    assert.equal(C.nextStage(p, 't'), -1);
    assert.equal(C.themeStars(p, 't'), 10);
    assert.equal(C.rank(0).name, 'Новичок');
    assert.equal(C.rank(300).name, 'Собеседник');
    assert.equal(C.rank(99999).next, null);
    const merged = C.merge({ ...C.empty(), lessons: { a: 1, b: 3 } }, { ...C.empty(), lessons: { a: 3, b: 1, c: 2 } });
    assert.deepEqual(merged.lessons, { a: 3, b: 3, c: 2 });
});

test('уровни открываются по порядку, а занимавшимся раньше остаются открытыми', () => {
    const p = C.empty(), open = () => [1, 2, 3].map(n => C.levelOpen(p, n));
    assert.deepEqual(open(), [true, false, false]);
    p.lessons['easy_salem:0'] = 3; p.lessons['easy_final:0'] = C.PASS - 1;
    assert.deepEqual(open(), [true, false, false]);
    p.lessons['easy_final:0'] = C.PASS;
    assert.deepEqual(open(), [true, true, false]);
    p.lessons['prof_final:0'] = 8;
    assert.deepEqual(open(), [true, true, true]);
    const old = { ...C.empty(), lessons: { 'stud_stolovaya:0': 2 } };
    assert.deepEqual([1, 2, 3].map(n => C.levelOpen(old, n)), [true, true, false]);
});
