const test = require('node:test'), assert = require('node:assert');
global.window ||= {}; global.document ||= { addEventListener() {} };
require('../js/wheels_library.js');
const A = require('../js/answers.js'), W = window.WHEELS_LIBRARY;
test('у каждой парной темы есть список подходящих ответов', () => {
    for (const [id, t] of Object.entries(W)) {
        if (t.isVariative) continue;
        assert.match(A.ALSO[id] ?? 'нет', /^[0-5]*(,[0-5]*){5}$/, id);
        // Игре нужно три вопроса, к которым подходит не всё подряд
        assert.ok([0, 1, 2, 3, 4, 5].filter(q => A.wrong(id, t, q).length > 1).length >= 3, id);
    }
});
test('ответ по смыслу принимается, явная нелепость нет', () => {
    const t = W.stud_stolovaya;
    assert.ok(A.fits('stud_stolovaya', t, 1, 2));    // «У вас есть суп?» «500 тенге»
    assert.ok(!A.fits('stud_stolovaya', t, 5, 4));
    assert.ok(!A.alike('Где касса?', 'Да, конечно'));
    assert.ok(A.alike('Что посоветуете?', 'Возьмите плов'));
});
