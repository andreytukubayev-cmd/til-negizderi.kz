// Список фраз для озвучки. Вопросы и реакции говорит парень (m), ответы девушка (f).
// Перевод каждый повторяет своим голосом: r мужской русский, w женский русский
const C = require('../js/learn.js');
global.window = {}; global.document = { addEventListener() {} };
require('../js/wheels_library.js');
const bank = C.buildBank(window.WHEELS_LIBRARY);
const all = [
    ...bank.map(b => ({ text: b.kk, voice: b.circle === 'middle' ? 'f' : 'm' })),
    ...C.BASICS.map(b => ({ text: b.kk, voice: 'f' })),
    ...[...Object.values(C.GAME_DEMO), ...require('../js/guide.js').texts, ...require('../js/klass.js').RULES.map(r => r.text)].map(text => ({ text, voice: 'r' })),
    ...bank.map(b => ({ text: b.ru, voice: b.circle === 'middle' ? 'w' : 'r' }))
].map(p => ({ ...p, name: C.audioName(p.text, p.voice) }));
console.log(JSON.stringify([...new Map(all.map(p => [p.name, p])).values()]));
