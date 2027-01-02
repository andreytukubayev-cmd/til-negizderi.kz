// Раздел малышей (deti.html): темы, возраст и фразы. Рисунки в js/deti-art.js, игры в js/deti.js.
// Каждая тема это одна вещь (яблоко, мяч, вода...) и только бытовые фразы про неё: их говорят дома каждый день.
// Только то, что ребёнок сам делает или видит. Колесо есть у старших: снаружи фразы темы, внутри близкие. «Анашым, алма берші».
const KidsCore = (() => {
    // old: к старшим просьба вежливая. call: обращение
    const FAMILY = [
        { id: 'mama', kk: 'Ана', call: 'Анашым', ru: 'Мама' }, { id: 'papa', kk: 'Әке', call: 'Әке', ru: 'Папа' },
        { id: 'granny', kk: 'Әже', call: 'Әже', ru: 'Бабушка', old: true }, { id: 'grandpa', kk: 'Ата', call: 'Ата', ru: 'Дедушка', old: true },
        { id: 'sister', kk: 'Әпке', call: 'Әпке', ru: 'Сестра' }, { id: 'brother', kk: 'Аға', call: 'Аға', ru: 'Брат' }
    ];
    const COLORS = [   // ru: мужской, женский, средний род
        { id: 'red', kk: 'Қызыл', ru: ['Красный', 'Красная', 'Красное'] }, { id: 'yellow', kk: 'Сары', ru: ['Жёлтый', 'Жёлтая', 'Жёлтое'] },
        { id: 'blue', kk: 'Көк', ru: ['Синий', 'Синяя', 'Синее'] }, { id: 'green', kk: 'Жасыл', ru: ['Зелёный', 'Зелёная', 'Зелёное'] },
        { id: 'white', kk: 'Ақ', ru: ['Белый', 'Белая', 'Белое'] }, { id: 'black', kk: 'Қара', ru: ['Чёрный', 'Чёрная', 'Чёрное'] }
    ];
    // Сценка: что ребёнок делает или видит сам. from: с какого возраста (0 младшие, 1 средние, 2 старшие). polite: просьба к старшим
    const scene = (id, from, kk, ru, polite) => ({ id, from, kk, ru, polite: polite || kk });
    const THEMES = [
        {
            id: 'apple', from: 0, kk: 'Алма', ru: 'Яблоко', paint: ['алма', 'яблоко', 2], scenes: [
                scene('give', 0, 'Алма берші', 'Дай яблоко', 'Алма беріңізші'), scene('eat', 0, 'Алма же', 'Ешь яблоко', 'Алма жеңіз'),
                scene('sweet', 0, 'Алма тәтті', 'Яблоко сладкое'), scene('over', 0, 'Алма бітті', 'Яблоко кончилось'),
                scene('where', 1, 'Алма қайда?', 'Где яблоко?'), scene('many', 2, 'Алма көп', 'Яблок много')]
        },
        {
            id: 'ball', from: 0, kk: 'Доп', ru: 'Мяч', paint: ['доп', 'мяч', 0], scenes: [
                scene('give', 0, 'Допты берші', 'Дай мяч', 'Допты беріңізші'), scene('throw', 0, 'Допты лақтыр', 'Брось мяч', 'Допты лақтырыңыз'),
                scene('catch', 0, 'Допты ұста', 'Поймай мяч', 'Допты ұстаңыз'), scene('where', 0, 'Доп қайда?', 'Где мяч?'),
                scene('play', 1, 'Доп ойнайық', 'Давай играть в мяч'), scene('big', 2, 'Доп үлкен', 'Мяч большой')]
        },
        {
            id: 'cat', from: 0, kk: 'Мысық', ru: 'Кошка', paint: ['мысық', 'кошка', 1], scenes: [
                scene('sleep', 0, 'Мысық ұйықтап жатыр', 'Кошка спит'), scene('play', 0, 'Мысық ойнап жүр', 'Кошка играет'),
                scene('pet', 0, 'Мысықты сипа', 'Погладь кошку', 'Мысықты сипаңыз'), scene('run', 0, 'Мысық қашып кетті', 'Кошка убежала'),
                scene('where', 1, 'Мысық қайда?', 'Где кошка?'), scene('big', 2, 'Мысық үлкен', 'Кошка большая')]
        },
        {
            id: 'water', from: 0, kk: 'Су', ru: 'Вода', paint: ['кесе', 'чашка', 1], scenes: [
                scene('give', 0, 'Су берші', 'Дай воды', 'Су беріңізші'), scene('drink', 0, 'Су іш', 'Пей воду', 'Су ішіңіз'),
                scene('cold', 0, 'Су суық', 'Вода холодная'), scene('spill', 0, 'Су төгілді', 'Вода разлилась'),
                scene('hot', 1, 'Су ыстық', 'Вода горячая'), scene('over', 2, 'Су бітті', 'Вода кончилась')]
        },
        {
            id: 'hat', from: 1, kk: 'Бөрік', ru: 'Шапка', paint: ['бөрік', 'шапка', 1], scenes: [
                scene('give', 1, 'Бөрікті берші', 'Дай шапку', 'Бөрікті беріңізші'), scene('on', 1, 'Бөрікті ки', 'Надень шапку', 'Бөрікті киіңіз'),
                scene('warm', 1, 'Бөрік жылы', 'Шапка тёплая'), scene('small', 1, 'Бөрік кішкентай', 'Шапка маленькая'),
                scene('big', 1, 'Бөрік үлкен', 'Шапка большая'), scene('where', 2, 'Бөрік қайда?', 'Где шапка?')]
        },
        {
            id: 'book', from: 2, kk: 'Кітап', ru: 'Книга', paint: ['кітап', 'книга', 1], scenes: [
                scene('give', 2, 'Кітапты берші', 'Дай книгу', 'Кітапты беріңізші'), scene('open', 2, 'Кітапты аш', 'Открой книгу', 'Кітапты ашыңыз'),
                scene('read', 2, 'Кітапты оқы', 'Читай книгу', 'Кітапты оқыңыз'), scene('good', 2, 'Кітап қызық', 'Книга интересная'),
                scene('close', 2, 'Кітапты жап', 'Закрой книгу', 'Кітапты жабыңыз'), scene('where', 2, 'Кітап қайда?', 'Где книга?')]
        }
    ];
    // Возраст: три мальчика разного роста. say: пока звучит, мальчик подсвечен. games: шаги темы по порядку
    const AGES = [
        { id: 'small', years: [3, 4, 5], say: ['Кішкентай', 'Маленький'], games: ['meet', 'find', 'paint'], colors: 4, cards: 2, pause: 900 },
        { id: 'middle', years: [6, 7], say: ['Орташа', 'Средний'], games: ['meet', 'find', 'paint'], colors: 6, cards: 3, pause: 2500 },
        { id: 'big', years: [8, 9, 10], say: ['Үлкен', 'Большой'], games: ['meet', 'find', 'build', 'wheel'], colors: 6, cards: 4, pause: 4000 }
    ];
    const level = age => AGES.indexOf(age);
    const themesFor = age => THEMES.filter(t => t.from <= level(age));
    const scenesFor = (t, age) => t.scenes.map((_, i) => i).filter(i => t.scenes[i].from <= level(age));
    // Что говорит ведущая: сначала по-казахски, потом по-русски
    const TALK = {
        hello: ['Сәлем!', 'Привет!'], age: ['Сен қандайсың?', 'А ты какой? Нажми на себя!'], choose: ['Таңда!', 'Выбирай!'],
        touch: ['', 'Нажми на картинку!'], find: ['', 'Слушай и нажми на картинку!'], again: ['Тағы бір рет!', 'Ещё разок!'],
        paint: ['Бояйық!', 'Давай красить! Нажми на краску.'], build: ['', 'Собери фразу по порядку!'], wheel: ['', 'Крути колесо! Найди картинку, которую я назову.'],
        good: ['Жарайсың!', 'Молодец!'], great: ['Өте жақсы!', 'Отлично!']
    };
    const low = s => s[0].toLowerCase() + s.slice(1);
    const sceneOf = (t, i) => [t.scenes[i].kk, t.scenes[i].ru];
    const ask = (t, i, who) => { const f = FAMILY[who], s = t.scenes[i]; return [`${f.call}, ${low(f.old ? s.polite : s.kk)}`, `${f.ru}, ${low(s.ru)}`]; };
    const where = t => [`${t.kk} қайда?`, `Где ${low(t.ru)}?`];
    const here = t => [`Міне, ${low(t.kk)}`, `Вот ${low(t.ru)}`];
    const painted = (t, c) => [`${COLORS[c].kk} ${t.paint[0]}`, `${COLORS[c].ru[t.paint[2]]} ${t.paint[1]}`];

    function audioName(text, voice) {   // как в js/learn.js
        let h = 0x811c9dc5;
        const norm = String(text).toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
        for (const c of norm) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0;
        return voice + h.toString(16).padStart(8, '0');
    }
    // Все фразы для озвучки: казахские голосом f, русские голосом w
    function phrases() {
        const list = [], add = ([kk, ru]) => { if (kk) list.push([kk, 'f']); if (ru) list.push([ru, 'w']); };
        Object.values(TALK).forEach(add);
        AGES.forEach(a => add(a.say));
        for (const t of THEMES) {
            add([t.kk, t.ru]); add(here(t)); add([`${t.kk} қайда?`, `Где ${low(t.ru)}?`]);
            COLORS.forEach((_, c) => add(painted(t, c)));
            t.scenes.forEach((_, i) => { add(sceneOf(t, i)); FAMILY.forEach((_, who) => add(ask(t, i, who))); });
        }
        return [...new Map(list.map(([text, voice]) => [audioName(text, voice), { text, voice, name: audioName(text, voice) }])).values()];
    }
    return { THEMES, FAMILY, COLORS, AGES, TALK, themesFor, scenesFor, sceneOf, ask, where, here, painted, audioName, phrases };
})();
if (typeof module !== 'undefined') module.exports = KidsCore;
