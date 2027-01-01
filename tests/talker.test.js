const test = require('node:test');
const assert = require('node:assert');
const { plan, mouth, guess } = require('../js/talker.js');
const levels = require('../audio/levels.json');

for (const [name, voice] of [['guy', 'm'], ['girl', 'f']]) {
    test(`${name}: в паузах рот закрыт, на словах открывается вслед за голосом`, () => {
        const clip = require(`../scene/${name}/clip.json`);
        for (const [key, line] of Object.entries(levels)) {
            if (key[0] !== voice) continue;
            const path = plan(line, clip), want = mouth(line), open = path.map(f => clip.open[f]);
            assert.strictEqual(path.length, line.length);
            assert.strictEqual(path.at(-1), 0);
            want.forEach((w, i) => w === 0 && assert.ok(open[i] < 0.25, `${key}: рот открыт в паузе`));
            assert.ok(want.reduce((s, w, i) => s + Math.abs(w - open[i]), 0) / want.length < 0.2, key);
        }
    });
}
test('без записи голоса ритм берётся из букв, на запятой пауза', () => {
    const line = guess('Сәлем, қалайсың?', 1.6);
    assert.strictEqual(line.length, 38);
    assert.match(line, /8.*0.*8/);
});
