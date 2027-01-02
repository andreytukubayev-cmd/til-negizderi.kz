const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs');
const K = require('../js/deti-words.js');
const text = (world, ...at) => K.WORLDS.find(w => w.id === world).say(at);

test('любой поворот колёс даёт свою фразу', () => {
    for (const w of K.WORLDS) {
        const all = K.combos(w).map(c => w.say(c)[0]);
        assert.equal(all.length, 6 ** w.rings.length, w.id);
        assert.equal(new Set(all).size, all.length, w.id);
    }
});
test('русский перевод согласован', () => {
    assert.deepEqual(text('numbers', 0, 1), ['Екі мысық', 'Две кошки']);
    assert.deepEqual(text('numbers', 4, 1), ['Екі түйе', 'Два верблюда']);
    assert.deepEqual(text('numbers', 3, 4), ['Бес қой', 'Пять овец']);
    assert.deepEqual(text('colors', 0, 1), ['Сары алма', 'Жёлтое яблоко']);
    assert.deepEqual(text('feed', 4, 2), ['Түйеге алмұрт бер', 'Дай верблюду грушу']);
    assert.equal(text('big', 2, 3, 2)[0], 'Үш жасыл жылқы');
});
test('всё, что звучит у малышей, записано', () => {
    const dir = `${__dirname}/../audio/deti`, levels = JSON.parse(fs.readFileSync(`${dir}/levels.json`));
    for (const p of K.phrases()) assert.ok(levels[p.name] && fs.statSync(`${dir}/${p.name}.mp3`).size > 2000, p.text);
});
