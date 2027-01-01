// Запуск: node --test
const test = require('node:test');
const assert = require('node:assert');
const S = require('../js/sets.js');
const L = require('../js/learn.js');
const T = require('../js/talker.js');

const reply = ['**Тема: У врача = Дәрігерде**', ...[1, 2, 3, 4, 5, 6].flatMap(i => [`В: Сұрақ ${i}? = Вопрос ${i}?`, `**О${i}:** «Жауап ${i}» = Ответ ${i}.`, `${i}. Р: Рақмет ${i}! = Спасибо ${i}!`, ''])].join('\n');

test('ответ ИИ разбирается в набор из шести диалогов', () => {
    const s = S.parse(reply);
    assert.equal(s.ru, 'У врача');
    assert.ok(S.valid(s) && S.complete(s));
    assert.deepEqual(S.dialog(s, 2), [{ kk: 'Сұрақ 3?', ru: 'Вопрос 3?' }, { kk: 'Жауап 3', ru: 'Ответ 3.' }, { kk: 'Рақмет 3!', ru: 'Спасибо 3!' }]);
    assert.equal(S.theme(s).middle[5].ru, 'Ответ 6.');
});
test('неполный ответ и отказ набором не становятся', () => {
    assert.equal(S.parse('Отказ'), null);
    assert.equal(S.parse(reply.split('\n').slice(0, -3).join('\n')), null);
    assert.equal(S.valid({ ru: 'а', p: [['x', 1]] }), false);
});
test('из набора строятся уроки, наборы сливаются между устройствами', () => {
    const s = S.parse(reply), lib = { own_a: S.theme(s) };
    assert.equal(L.lessonItems(L.buildBank(lib), 'own_a', 1).length, 6);
    const m = L.merge({ sets: { a: { ...s, t: 1 } } }, { sets: { a: { del: 1, t: 2 }, b: { ...s, t: 1 } } });
    assert.equal(m.sets.a.del, 1);
    assert.equal(m.sets.b.ru, 'У врача');
    assert.equal(L.isEmpty(L.merge({}, { sets: { b: s } })), false);
});
test('громкость новой записи: тишина даёт закрытый рот', () => {
    const a = new Float32Array(12000).map((_, i) => i < 6000 ? 0 : Math.sin(i / 5));
    const l = T.measure(a, 12000);
    assert.equal(l.length, 24);
    assert.match(l, /^0{12}9{12}$/);
});
