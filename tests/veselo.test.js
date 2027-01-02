const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs');
const F = require('../js/veselo-words.js');
const kk = (id, ...at) => F.phrase(F.world(id), at).kk;

test('любой поворот колёс даёт свою фразу', () => {
    for (const w of F.WORLDS) {
        const all = F.combos(w).map(c => F.phrase(w, c));
        assert.equal(new Set(all.map(p => p.kk)).size, all.length, w.id);
        assert.equal(new Set(all.map(p => p.ru)).size, all.length, w.id);
    }
});
test('хвостики подходят к словам', () => {
    assert.equal(kk('who', 1, 0), 'Космонавтпын');
    assert.equal(kk('where', 2, 1), 'Метродасың ба?');
    assert.equal(kk('mine', 3, 2), 'Билетім қайда?');
    assert.equal(kk('ride', 1, 2), 'Таксимен кеттік!');
    assert.equal(kk('big', 0, 0, 0), 'Космонавт велосипедпен циркке барады');
    // Гласные хвостика того же ряда, что и последняя гласная слова: твёрдый ряд с твёрдым, мягкий с мягким
    const soft = { where: { автобус: false }, ride: null, order: null };
    for (const id of ['who', 'where', 'mine']) for (const w of F.world(id).words) {
        const front = soft[id]?.[w.kk] ?? /[еиэі]/.test([...w.kk].filter(c => /[аоуыеиэі]/.test(c)).at(-1));
        for (const t of w.t) { const v = t.split(' ')[0].match(/[аыеі]/); if (v) assert.equal(/[еі]/.test(v[0]), front, w.kk + t); }
    }
});
test('вопрос и утверждение хранятся в разных записях', () => assert.notEqual(F.fileOf('Ты турист!', 'w'), F.fileOf('Ты турист?', 'w')));
test('всё, что звучит, записано', () => {
    const dir = `${__dirname}/../audio/veselo`, levels = JSON.parse(fs.readFileSync(`${dir}/levels.json`));
    for (const p of F.phrases()) assert.ok(levels[p.name] && fs.statSync(`${dir}/${p.name}.mp3`).size > 2000, p.text);
});
