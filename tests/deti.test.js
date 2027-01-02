const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs');
const K = require('../js/deti-words.js');
const theme = id => K.THEMES.find(t => t.id === id);

test('каждый поворот колёс даёт свою фразу', () => {
    for (const t of K.THEMES) {
        assert.equal(t.scenes.length, 6, t.id);
        const all = t.scenes.flatMap((_, i) => K.FAMILY.map((_, who) => K.ask(t, i, who)));
        for (const lang of [0, 1]) assert.equal(new Set(all.map(p => p[lang])).size, 36, t.id);
        assert.ok(all.flat().every(s => s && !/undefined|null/.test(s)), t.id);
    }
});
test('обращение и согласование', () => {
    assert.deepEqual(K.ask(theme('apple'), 0, 0), ['Анашым, алма берші', 'Мама, дай яблоко']);
    assert.deepEqual(K.ask(theme('apple'), 0, 2), ['Әже, алма беріңізші', 'Бабушка, дай яблоко']);
    for (const t of K.THEMES) for (const [c] of K.COLORS.entries()) assert.ok(K.painted(t, c)[1].length > 5);
    assert.equal(K.painted(theme('apple'), K.COLORS.findIndex(c => c.id === 'red'))[1], 'Красное яблоко');
});
test('возраст от 3 до 10 без пропусков, с возрастом тем и фраз больше', () => {
    assert.deepEqual(K.AGES.flatMap(a => a.years), [3, 4, 5, 6, 7, 8, 9, 10]);
    assert.deepEqual(K.AGES.map(a => K.themesFor(a).length), [4, 5, 6]);
    K.AGES.forEach((a, n) => K.themesFor(a).forEach(t => assert.equal(K.scenesFor(t, a).length, 4 + n, `${a.id} ${t.id}`)));
});
test('у каждой фразы есть рисунок', () => {
    global.window = { Kids: K };
    require('../js/deti-art.js');
    for (const t of K.THEMES) t.scenes.forEach((_, i) => { for (const s of window.KidsArt.scene(t, i)) assert.ok(s && !/undefined|NaN/.test(s), `${t.id} ${i}`); });
});
test('всё, что звучит у детей, записано', () => {
    const dir = `${__dirname}/../audio/deti`, levels = JSON.parse(fs.readFileSync(`${dir}/levels.json`));
    for (const p of K.phrases()) assert.ok(levels[p.name] && fs.statSync(`${dir}/${p.name}.mp3`).size > 2000, p.text);
});
