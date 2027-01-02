// Картинки живого входа в раздел малышей (первый экран и шапка сайта): node tools/deti-door.js
// Отдельные файлы, чтобы основной сайт не загружал рисунки всего раздела. Движение описано в learn.css.
const fs = require('node:fs'), out = `${__dirname}/../scene/deti`;
global.window = { Kids: require('../js/deti-words.js') };
require('../js/deti-art.js');
const Art = window.KidsArt, style = '<style>.eye-shut{display:none}</style>';
const save = (name, inner, box) => fs.writeFileSync(`${out}/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${style}${inner}</svg>`);
fs.mkdirSync(out, { recursive: true });
['cat', 'dog', 'camel', 'bird'].forEach(id => save(id, Art.animal(id), '-2 0 106 94'));
// Маленькое колесо с картинками
const at = (r, d) => `${(r * Math.sin(d * Math.PI / 180)).toFixed(2)} ${(-r * Math.cos(d * Math.PI / 180)).toFixed(2)}`;
save('wheel', `<circle r="50" fill="#22313a"/>${['#ff9d94', '#ffd35c', '#8fdc9f', '#7edbe3', '#9dbdff', '#d2a9ff'].map((c, i) => `<path d="M0 0L${at(47, i * 60 - 30)}A47 47 0 0 1 ${at(47, i * 60 + 30)}Z" fill="${c}" stroke="#22313a" stroke-width="1.500"/><g transform="rotate(${i * 60}) translate(-11 -42) scale(.22)">${Art.thing(window.Kids.THEMES[i])}</g>`).join('')}<circle r="9" fill="#ffcb2e" stroke="#22313a" stroke-width="2"/>`, '-50 -50 100 100');
