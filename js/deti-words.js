// Раздел малышей (deti.html): слова, миры и правила. Читать ребёнку не нужно: всё звучит, а картинки рисует js/deti-art.js.
// Мир это колёса с картинками: два или три кольца, по шесть картинок. Любой поворот складывается в правильную фразу.
const KidsCore = (() => {
    // f: после 1, 2-4 и 5-6 по-русски; to: «кому» по-казахски и по-русски
    const ANIMALS = [
        { id: 'cat', kk: 'мысық', ru: 'кошка', f: ['одна кошка', 'кошки', 'кошек'], to: ['мысыққа', 'кошке'] },
        { id: 'dog', kk: 'ит', ru: 'собака', f: ['одна собака', 'собаки', 'собак'], to: ['итке', 'собаке'] },
        { id: 'horse', kk: 'жылқы', ru: 'лошадь', f: ['одна лошадь', 'лошади', 'лошадей'], to: ['жылқыға', 'лошади'] },
        { id: 'sheep', kk: 'қой', ru: 'овца', f: ['одна овца', 'овцы', 'овец'], to: ['қойға', 'овце'] },
        { id: 'camel', kk: 'түйе', ru: 'верблюд', f: ['один верблюд', 'верблюда', 'верблюдов'], to: ['түйеге', 'верблюду'] },
        { id: 'bird', kk: 'құс', ru: 'птица', f: ['одна птица', 'птицы', 'птиц'], to: ['құсқа', 'птице'] }
    ];
    const COLORS = [   // ru: мужской, женский, средний род
        { id: 'red', kk: 'қызыл', ru: ['красный', 'красная', 'красное'] }, { id: 'yellow', kk: 'сары', ru: ['жёлтый', 'жёлтая', 'жёлтое'] },
        { id: 'blue', kk: 'көк', ru: ['синий', 'синяя', 'синее'] }, { id: 'green', kk: 'жасыл', ru: ['зелёный', 'зелёная', 'зелёное'] },
        { id: 'white', kk: 'ақ', ru: ['белый', 'белая', 'белое'] }, { id: 'black', kk: 'қара', ru: ['чёрный', 'чёрная', 'чёрное'] }
    ];
    const THINGS = [
        { id: 'apple', kk: 'алма', ru: 'яблоко', g: 2 }, { id: 'ball', kk: 'доп', ru: 'мяч', g: 0 }, { id: 'car', kk: 'машина', ru: 'машина', g: 1 },
        { id: 'flower', kk: 'гүл', ru: 'цветок', g: 0 }, { id: 'balloon', kk: 'шар', ru: 'шарик', g: 0 }, { id: 'house', kk: 'үй', ru: 'домик', g: 0 }
    ];
    const NUMBERS = [
        { id: '1', kk: 'бір', ru: 'один' }, { id: '2', kk: 'екі', ru: 'два' }, { id: '3', kk: 'үш', ru: 'три' },
        { id: '4', kk: 'төрт', ru: 'четыре' }, { id: '5', kk: 'бес', ru: 'пять' }, { id: '6', kk: 'алты', ru: 'шесть' }
    ];
    const ACTIONS = [
        { id: 'sleep', kk: 'ұйықтайды', ru: 'спит' }, { id: 'run', kk: 'жүгіреді', ru: 'бежит' }, { id: 'jump', kk: 'секіреді', ru: 'прыгает' },
        { id: 'eat', kk: 'тамақ жейді', ru: 'ест' }, { id: 'sing', kk: 'ән айтады', ru: 'поёт' }, { id: 'dance', kk: 'билейді', ru: 'танцует' }
    ];
    const FOODS = [
        { id: 'water', kk: 'су', ru: 'вода', give: 'воды' }, { id: 'milk', kk: 'сүт', ru: 'молоко', give: 'молока' }, { id: 'pear', kk: 'алмұрт', ru: 'груша', give: 'грушу' },
        { id: 'bread', kk: 'нан', ru: 'хлеб', give: 'хлеба' }, { id: 'meat', kk: 'ет', ru: 'мясо', give: 'мяса' }, { id: 'carrot', kk: 'сәбіз', ru: 'морковка', give: 'морковку' }
    ];
    const big = s => s[0].toUpperCase() + s.slice(1);
    const count = (n, a) => n === 0 ? a.f[0] : `${NUMBERS[n].ru === 'два' && a.id !== 'camel' ? 'две' : NUMBERS[n].ru} ${a.f[n < 4 ? 1 : 2]}`;
    const where = w => `${big(w.kk)} қайда?`;

    // rings: от внешнего кольца к внутреннему. ask: вопрос «найди» к слову кольца. say: фраза целиком, номера по кольцам
    const WORLDS = [
        {
            id: 'colors', kk: 'Түстер', ru: 'Цвета', rings: [
                { kind: 'thing', words: THINGS, ask: where }, { kind: 'color', words: COLORS, ask: w => `${big(w.kk)} түс қайда?`, ru: w => w.ru[0] }],
            say: ([t, c]) => [big(`${COLORS[c].kk} ${THINGS[t].kk}`), big(`${COLORS[c].ru[THINGS[t].g]} ${THINGS[t].ru}`)]
        },
        {
            id: 'numbers', kk: 'Сандар', ru: 'Числа', rings: [
                { kind: 'animal', words: ANIMALS, ask: where }, { kind: 'number', words: NUMBERS, ask: w => `${big(w.kk)} саны қайда?` }],
            say: ([a, n]) => [big(`${NUMBERS[n].kk} ${ANIMALS[a].kk}`), big(count(n, ANIMALS[a]))]
        },
        {
            id: 'actions', kk: 'Кім не істейді?', ru: 'Кто что делает?', rings: [
                { kind: 'animal', words: ANIMALS, ask: where }, { kind: 'action', words: ACTIONS, ask: w => `Кім ${w.kk}?` }],
            say: ([a, d]) => [big(`${ANIMALS[a].kk} ${ACTIONS[d].kk}`), big(`${ANIMALS[a].ru} ${ACTIONS[d].ru}`)]
        },
        {
            id: 'feed', kk: 'Тамақ бер!', ru: 'Накорми!', rings: [
                { kind: 'animal', words: ANIMALS, ask: where }, { kind: 'food', words: FOODS, ask: where }],
            say: ([a, f]) => [big(`${ANIMALS[a].to[0]} ${FOODS[f].kk} бер`), big(`дай ${ANIMALS[a].to[1]} ${FOODS[f].give}`)]
        },
        {   // Большое колесо: три кольца, 216 картинок. Новых слов нет, поэтому перевода тоже нет
            id: 'big', kk: 'Үлкен дөңгелек', ru: 'Большое колесо', rings: [
                { kind: 'animal', words: ANIMALS }, { kind: 'color', words: COLORS }, { kind: 'number', words: NUMBERS }],
            say: ([a, c, n]) => [big(`${NUMBERS[n].kk} ${COLORS[c].kk} ${ANIMALS[a].kk}`), '']
        }
    ];
    // Что говорит ведущая: сначала по-казахски, потом по-русски
    const TALK = {
        hello: ['Сәлем!', 'Привет! Выбирай картинку.'], repeat: ['', 'Слушай и повторяй за мной!'], find: ['', 'А теперь найди картинку!'],
        turn: ['', 'Крути колёса! Сложи картинку, которую я назову.'], free: ['', 'А теперь крути сам, как хочешь!'],
        good: ['Жарайсың!', 'Молодец!'], great: ['Өте жақсы!', 'Отлично!'], yes: ['Дұрыс!', 'Правильно!'], again: ['Тағы да!', 'Ещё раз!']
    };
    const wordRu = (ring, w) => big(ring.ru ? ring.ru(w) : w.ru);
    // Сколько шагов в мире: слова каждого кольца, потом колёса
    const stepsOf = w => w.id === 'big' ? ['wheel'] : [0, 1, 'wheel'];

    function audioName(text, voice) {   // как в js/learn.js
        let h = 0x811c9dc5;
        const norm = String(text).toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
        for (const c of norm) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0;
        return voice + h.toString(16).padStart(8, '0');
    }
    const combos = w => w.rings.reduce((all, r) => all.flatMap(c => r.words.map((_, i) => [...c, i])), [[]]);
    // Все фразы для озвучки: казахские голосом f, русские голосом w
    function phrases() {
        const list = [], add = (kk, ru) => { if (kk) list.push([kk, 'f']); if (ru) list.push([ru, 'w']); };
        for (const t of Object.values(TALK)) add(...t);
        for (const w of WORLDS) {
            add(w.kk, w.ru);
            for (const r of w.rings) for (const x of r.words) add(big(x.kk), wordRu(r, x)), r.ask && add(r.ask(x));
            for (const c of combos(w)) add(...w.say(c));
        }
        return [...new Map(list.map(([text, voice]) => [audioName(text, voice), { text, voice, name: audioName(text, voice) }])).values()];
    }
    return { WORLDS, TALK, ANIMALS, COLORS, THINGS, NUMBERS, ACTIONS, FOODS, big, wordRu, stepsOf, combos, audioName, phrases };
})();
if (typeof module !== 'undefined') module.exports = KidsCore;
