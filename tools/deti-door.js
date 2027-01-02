// Картинки входа в детский раздел (первый экран и шапка сайта): node tools/deti-door.js
// Отдельные файлы, чтобы основной сайт не загружал рисунки всего раздела.
// Кошка названа kitty: файл cat.svg со старым рисунком ещё лежит в памяти у тех, кто уже заходил.
const fs = require('node:fs'), out = `${__dirname}/../scene/deti`;
global.window = { Kids: require('../js/deti-words.js') };
require('../js/deti-art.js');
const Art = window.KidsArt;
const save = (name, svg) => fs.writeFileSync(`${out}/${name}.svg`, svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
['small', 'middle', 'big'].forEach((name, i) => save(name, Art.grown(i, i === 1)));
for (const t of window.Kids.THEMES.slice(0, 3)) save(t.id === 'cat' ? 'kitty' : t.id, Art.svg(Art.thing(t), '8 2 84 94'));
