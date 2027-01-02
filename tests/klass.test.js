const test = require('node:test'), assert = require('node:assert'), K = require('../js/klass.js'), Learn = require('../js/learn.js');
const p = Array.from({ length: 18 }, (_, i) => [`Сөз ${i}`, `Слово ${i}`]);

test('баллы, процент и оценка', () => {
    assert.equal(K.points('2'.repeat(18)), 180); assert.equal(K.percent('1'.repeat(18)), 50); assert.equal(K.points(K.EMPTY), 0);
    assert.deepEqual([100, 90, 89, 70, 69, 50, 49, 0].map(x => K.grade(x)), [5, 5, 4, 4, 3, 3, 2, 2]);
    assert.deepEqual([100, 86, 3].map(x => K.grade(x, 10)), [10, 9, 1]);
    assert.equal(K.mark('-2' + '-'.repeat(16), 1, '0')[1], '2');   // отметку нельзя переписать
});
test('каждая реплика встречается один раз, варианты из своего кольца и без повторов', () => {
    for (const seed of ['a', 'b', 'в']) {
        const t = K.plan(p, seed);
        assert.deepEqual(t.map(x => x.i).sort((a, b) => a - b), [...Array(18).keys()]);
        for (const x of t) {
            assert.ok(x.options.includes(x.i)); assert.equal(new Set(x.options).size, x.round === 1 ? 6 : 3);
            assert.ok(x.options.every(o => Math.floor(o / 6) === x.round));
        }
        assert.deepEqual(t, K.plan(p, seed));
    }
    assert.notDeepEqual(K.plan(p, 'a').map(x => x.i), K.plan(p, 'b').map(x => x.i));
});
test('одинаковые по смыслу фразы не становятся неверным вариантом', () => {
    const same = p.map((x, i) => i < 3 ? [`Сөз ${i}`, 'Спасибо'] : x);
    for (let s = 0; s < 20; s++) for (const t of K.plan(same, s)) if (t.i < 3) assert.equal(t.options.filter(o => o < 3).length, 1);
});
test('трудные фразы и имя записи', () => {
    const h = K.hardest(['0' + '2'.repeat(17), '1' + '2'.repeat(17), K.EMPTY], p);
    assert.equal(h.length, 1); assert.equal(h[0].missed, 2); assert.equal(h[0].seen, 2);
    assert.equal(K.audioName('Бұл не?', 'm'), Learn.audioName('Бұл не?', 'm'));
});
