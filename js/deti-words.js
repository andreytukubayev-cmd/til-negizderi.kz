// Раздел малышей (deti.html): темы, возраст и фразы. Рисунки в js/deti-art.js, игры в js/deti.js.
// Каждая тема это одна вещь (яблоко, мяч, вода...) и только бытовые фразы про неё: их говорят дома каждый день.
// Колёса: снаружи шесть фраз темы, внутри шесть близких. «Анашым, алманы жуып берші». Любой поворот даёт правильную фразу.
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
    // Сценка: что происходит, по-казахски (для старших вторым), по-русски
    const scene = (id, kk, ru, polite) => ({ id, kk, ru, polite: polite || kk });
    const THEMES = [
        {
            id: 'apple', kk: 'Алма', ru: 'Яблоко', paint: ['алма', 'яблоко', 2], scenes: [
                scene('want', 'Алма жегім келеді', 'Хочу яблоко'), scene('give', 'Алма берші', 'Дай яблоко', 'Алма беріңізші'),
                scene('wash', 'Алманы жуып берші', 'Помой яблоко', 'Алманы жуып беріңізші'), scene('cut', 'Алманы кесіп берші', 'Порежь яблоко', 'Алманы кесіп беріңізші'),
                scene('yummy', 'Алма тәтті', 'Яблоко сладкое'), scene('over', 'Алма бітті', 'Яблоко кончилось')]
        },
        {
            id: 'ball', kk: 'Доп', ru: 'Мяч', paint: ['доп', 'мяч', 0], scenes: [
                scene('mine', 'Бұл менің добым', 'Это мой мяч'), scene('give', 'Допты берші', 'Дай мяч', 'Допты беріңізші'),
                scene('throw', 'Допты лақтыршы', 'Брось мяч', 'Допты лақтырыңызшы'), scene('catch', 'Допты ұстап ал', 'Поймай мяч', 'Допты ұстап алыңыз'),
                scene('play', 'Доп ойнайық', 'Давай играть в мяч'), scene('lost', 'Доп жоғалып қалды', 'Мяч потерялся')]
        },
        {
            id: 'water', kk: 'Су', ru: 'Вода', paint: ['кесе', 'чашка', 1], scenes: [
                scene('want', 'Су ішкім келеді', 'Хочу воды'), scene('give', 'Су берші', 'Дай воды', 'Су беріңізші'),
                scene('pour', 'Су құйып берші', 'Налей воды', 'Су құйып беріңізші'), scene('cold', 'Су суық', 'Вода холодная'),
                scene('hot', 'Су ыстық', 'Вода горячая'), scene('spill', 'Су төгіліп қалды', 'Вода разлилась')]
        },
        {
            id: 'cat', kk: 'Мысық', ru: 'Кошка', paint: ['мысық', 'кошка', 1], scenes: [
                scene('sleep', 'Мысық ұйықтап жатыр', 'Кошка спит'), scene('play', 'Мысық ойнап жүр', 'Кошка играет'),
                scene('hungry', 'Мысықтың қарны ашты', 'Кошка проголодалась'), scene('milk', 'Мысыққа сүт берші', 'Дай кошке молока', 'Мысыққа сүт беріңізші'),
                scene('pet', 'Мысықты сипашы', 'Погладь кошку', 'Мысықты сипаңызшы'), scene('run', 'Мысық қашып кетті', 'Кошка убежала')]
        },
        {
            id: 'hat', kk: 'Бөрік', ru: 'Шапка', paint: ['бөрік', 'шапка', 1], scenes: [
                scene('give', 'Бөрікті берші', 'Дай шапку', 'Бөрікті беріңізші'), scene('on', 'Бөрікті кигізіп қойшы', 'Надень мне шапку', 'Бөрікті кигізіп қойыңызшы'),
                scene('off', 'Бөрікті шешіп берші', 'Сними с меня шапку', 'Бөрікті шешіп беріңізші'), scene('warm', 'Бөрік жылы', 'Шапка тёплая'),
                scene('small', 'Бөрік кішкентай', 'Шапка маленькая'), scene('big', 'Бөрік үлкен', 'Шапка большая')]
        },
        {
            id: 'book', kk: 'Кітап', ru: 'Книга', paint: ['кітап', 'книга', 1], scenes: [
                scene('give', 'Кітапты берші', 'Дай книгу', 'Кітапты беріңізші'), scene('read', 'Кітап оқып берші', 'Почитай книгу', 'Кітап оқып беріңізші'),
                scene('open', 'Кітапты ашшы', 'Открой книгу', 'Кітапты ашыңызшы'), scene('close', 'Кітапты жапшы', 'Закрой книгу', 'Кітапты жабыңызшы'),
                scene('good', 'Кітап қызық', 'Книга интересная'), scene('torn', 'Кітап жыртылып қалды', 'Книга порвалась')]
        }
    ];
    // Возраст выбирают по картинке: маленький, средний и большой зверь. games: шаги темы по порядку
    const AGES = [
        { id: 'small', years: [3, 4, 5], animal: 'cat', say: ['', 'Мне три, четыре или пять лет'], games: ['words', 'hide', 'paint', 'wheel'] },
        { id: 'middle', years: [6, 7], animal: 'sheep', say: ['', 'Мне шесть или семь лет'], games: ['words', 'bubbles', 'pairs', 'wheel'] },
        { id: 'big', years: [8, 9, 10], animal: 'horse', say: ['', 'Мне восемь, девять или десять лет'], games: ['words', 'pairs', 'bubbles', 'build', 'wheel'] }
    ];
    // Что говорит ведущая: сначала по-казахски, потом по-русски
    const TALK = {
        age: ['Сәлем!', 'Привет! Сколько тебе лет?'], hello: ['Сәлем!', 'Привет! Во что будем играть?'],
        words: ['', 'Слушай и повторяй за мной!'], find: ['', 'А теперь найди картинку!'],
        hide: ['Жасырынбақ ойнайық!', 'Давай играть в прятки!'], empty: ['Мұнда жоқ', 'Здесь нет'],
        paint: ['Бояйық!', 'Давай раскрашивать!'], bubbles: ['Көпіршікті ұста!', 'Лови пузырь, который я назову!'],
        pairs: ['Жұбын тап!', 'Найди пару!'], build: ['', 'Собери фразу по порядку!'], wheel: ['', 'Крути колёса! Сложи картинку, которую я назову.'], free: ['', 'А теперь крути сам, как хочешь!'],
        good: ['Жарайсың!', 'Молодец!'], great: ['Өте жақсы!', 'Отлично!']
    };
    const low = s => s[0].toLowerCase() + s.slice(1);
    const sceneOf = (t, i) => [t.scenes[i].kk, t.scenes[i].ru];
    const ask = (t, i, who) => { const f = FAMILY[who], s = t.scenes[i]; return [`${f.call}, ${low(f.old ? s.polite : s.kk)}`, `${f.ru}, ${low(s.ru)}`]; };
    const where = t => [`${t.kk} қайда?`, t.id === 'ball' ? 'Где мяч?' : `Где ${low(t.ru)}?`];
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
            add([t.kk, t.ru]); add(where(t)); add(here(t));
            COLORS.forEach((_, c) => add(painted(t, c)));
            t.scenes.forEach((_, i) => { add(sceneOf(t, i)); FAMILY.forEach((_, who) => add(ask(t, i, who))); });
        }
        return [...new Map(list.map(([text, voice]) => [audioName(text, voice), { text, voice, name: audioName(text, voice) }])).values()];
    }
    return { THEMES, FAMILY, COLORS, AGES, TALK, sceneOf, ask, where, here, painted, audioName, phrases };
})();
if (typeof module !== 'undefined') module.exports = KidsCore;
