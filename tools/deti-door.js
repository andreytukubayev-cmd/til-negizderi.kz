// Картинки живого входа в раздел малышей (первый экран и шапка сайта): node tools/deti-door.js
// Отдельные файлы, чтобы основной сайт не загружал рисунки всего раздела. Движение описано в learn.css.
const fs = require('node:fs'), out = `${__dirname}/../scene/deti`;
global.window = { Kids: require('../js/deti-words.js') };
require('../js/deti-art.js');
const Art = window.KidsArt, style = '<style>.eye-shut{display:none}</style>';
const save = (name, inner, box) => fs.writeFileSync(`${out}/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${style}${inner}</svg>`);
fs.mkdirSync(out, { recursive: true });
['cat', 'dog', 'camel', 'bird'].forEach(id => save(id, Art.word('animal', window.Kids.ANIMALS.findIndex(a => a.id === id)), '-2 0 106 94'));
save('paw', '<path d="M12 50Q8 26 18 12" fill="none" stroke="#f4a04a" stroke-width="12" stroke-linecap="round"/><circle cx="19" cy="11" r="9" fill="#f4a04a"/><circle cx="19" cy="12" r="4" fill="#ffb3b0"/><circle cx="13" cy="5.500" r="1.900" fill="#ffb3b0"/><circle cx="20" cy="3.800" r="1.900" fill="#ffb3b0"/><circle cx="25.500" cy="8" r="1.900" fill="#ffb3b0"/>', '0 0 36 58');
// Маленькое колесо с картинками
const at = (r, d) => `${(r * Math.sin(d * Math.PI / 180)).toFixed(2)} ${(-r * Math.cos(d * Math.PI / 180)).toFixed(2)}`;
save('wheel', `<circle r="50" fill="#22313a"/>${['#ff9d94', '#ffd35c', '#8fdc9f', '#7edbe3', '#9dbdff', '#d2a9ff'].map((c, i) => `<path d="M0 0L${at(47, i * 60 - 30)}A47 47 0 0 1 ${at(47, i * 60 + 30)}Z" fill="${c}" stroke="#22313a" stroke-width="1.500"/><g transform="rotate(${i * 60}) translate(-11 -42) scale(.22)">${Art.word('thing', i)}</g>`).join('')}<circle r="9" fill="#ffcb2e" stroke="#22313a" stroke-width="2"/>`, '-50 -50 100 100');
