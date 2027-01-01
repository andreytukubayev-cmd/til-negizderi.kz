// Список фраз для озвучки: вопросы и реакции мужским голосом, ответы женским, переводы русским диктором
const C = require('../js/learn.js');
global.window = {}; global.document = { addEventListener() {} };
require('../js/wheels_library.js');
const bank = C.buildBank(window.WHEELS_LIBRARY);
const all = [
    ...bank.map(b => ({ text: b.kk, voice: b.circle === 'middle' ? 'f' : 'm' })),
    ...C.BASICS.map(b => ({ text: b.kk, voice: 'f' })),
    ...bank.map(b => ({ text: b.ru, voice: 'r' }))
].map(p => ({ ...p, name: C.audioName(p.text, p.voice) }));
console.log(JSON.stringify([...new Map(all.map(p => [p.name, p])).values()]));
