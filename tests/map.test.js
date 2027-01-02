const test = require('node:test'), assert = require('node:assert');
const City = require('../js/map.js'), L = require('../js/learn.js');
global.window = {}; global.document = { addEventListener() {} };
require('../js/wheels_library.js');
const all = Object.keys(window.WHEELS_LIBRARY);

test('у каждой темы карты есть своё место, и ни одна не потеряна', () => {
    for (const g of ['easy', 'stud', 'prof', 'spec', 'shk', 'long']) {
        const ids = all.filter(id => id.startsWith(g + '_')), spots = ids.map(id => City.spot(g, id));
        assert.ok(spots.every(Boolean), g + ': ' + ids.filter(id => !City.spot(g, id)));
        assert.equal(new Set(spots.map(s => s.at.join())).size, ids.length);
        assert.equal(City.order(g, ids).length, ids.length);
        assert.equal(spots.filter(s => !s.side).length, 8);
    }
});
test('едем по улицам через все перекрёстки', () => {
    assert.deepEqual(City.way('stud', 'stud_stolovaya', 'stud_para'), City.ROAD.slice(0, 3));
    assert.equal(City.way('stud', 'stud_bolnica', 'stud_soveshanie').length, 4);
    assert.equal(City.way('stud', 'stud_para', 'stud_para').length, 1);
});
test('четыре ступени на всей главной дороге, прежние звёзды на месте', () => {
    const p = { lessons: {} }, t = 'stud_stolovaya';
    for (let i = 0; i < 5; i++) p.lessons[`${t}:${i}`] = 3;
    assert.equal(L.themeStars(p, t), 15);
    assert.equal(L.nextStage(p, t), 5);
    assert.deepEqual(L.stagesOf(t), [0, 1, 2, 3, 5, 6, 4]);
    for (const g of ['easy', 'stud', 'prof', 'spec', 'shk', 'long']) {
        for (const [id] of City.DAYS[g].main) assert.equal(L.stepsOf(id).length, 4, id);
        for (const id of City.DAYS[g].side) assert.deepEqual(L.stagesOf(id), [0, 1, 2, 3, 4], id);
    }
    assert.deepEqual(L.stagesOf('own_x1'), [0, 1, 2, 3, 4]);
});
test('в финал ведут только места с разными ответами', () => {
    for (const { main } of Object.values(City.DAYS)) for (const [id] of main) assert.equal(window.WHEELS_LIBRARY[id].middle.length, 6, id);
});
