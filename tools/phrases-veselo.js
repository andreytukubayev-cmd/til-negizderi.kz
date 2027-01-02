// Список фраз нулевого уровня «Весёлый казахский». Озвучка лежит отдельно, в audio/veselo:
//   node tools/phrases-veselo.js > phrases.json
//   AUDIO=audio/veselo python tools/make-audio.py ... ; AUDIO=audio/veselo python tools/make-audio-women.py ... ; AUDIO=audio/veselo python tools/talker/levels.py
console.log(JSON.stringify(require('../js/veselo-words.js').phrases()));
