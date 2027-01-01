// Список фраз для озвучки: вопросы и реакции мужским голосом, ответы женским
const C = require('../js/learn.js');
global.window = {}; global.document = { addEventListener() {} };
require('../js/wheels_library.js');
const all = [
    ...C.buildBank(window.WHEELS_LIBRARY).map(b => ({ kk: b.kk, voice: b.circle === 'middle' ? 'f' : 'm' })),
    ...C.BASICS.map(b => ({ kk: b.kk, voice: 'f' }))
].map(p => ({ ...p, name: C.audioName(p.kk, p.voice) }));
console.log(JSON.stringify([...new Map(all.map(p => [p.name, p])).values()]));
