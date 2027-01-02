// Список фраз раздела малышей. Озвучка лежит отдельно, в audio/deti:
//   node tools/phrases-deti.js > phrases.json
//   AUDIO=audio/deti python tools/make-audio.py ... ; AUDIO=audio/deti python tools/make-audio-women.py ... ; AUDIO=audio/deti python tools/talker/levels.py
console.log(JSON.stringify(require('../js/deti-words.js').phrases()));
