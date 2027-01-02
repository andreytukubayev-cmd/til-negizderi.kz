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
    const wash = theme('apple').scenes.findIndex(s => s.id === 'wash');
    assert.deepEqual(K.ask(theme('apple'), wash, 0), ['Анашым, алманы жуып берші', 'Мама, помой яблоко']);
    for (const t of K.THEMES) for (const [c] of K.COLORS.entries()) assert.ok(K.painted(t, c)[1].length > 5);
    assert.equal(K.painted(theme('apple'), K.COLORS.findIndex(c => c.id === 'red'))[1], 'Красное яблоко');
});
test('возраст от 3 до 10 без пропусков, у каждого свои игры', () => {
    assert.deepEqual(K.AGES.flatMap(a => a.years), [3, 4, 5, 6, 7, 8, 9, 10]);
    for (const a of K.AGES) assert.ok(a.games.length >= 4 && a.games.includes('wheel'), a.id);
});
test('всё, что звучит у детей, записано', () => {
    const dir = `${__dirname}/../audio/deti`, levels = JSON.parse(fs.readFileSync(`${dir}/levels.json`));
    for (const p of K.phrases()) assert.ok(levels[p.name] && fs.statSync(`${dir}/${p.name}.mp3`).size > 2000, p.text);
});
