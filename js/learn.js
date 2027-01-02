// js/learn.js — уроки, повторение, словарь и прогресс.
// Работает без ИИ: все упражнения строятся из фраз WHEELS_LIBRARY.

const LearnCore = (() => {
    // Через сколько дней повторять фразу на каждом уровне
    const INTERVALS = [0, 1, 2, 4, 9, 21, 45];
    const LEARNED_BOX = 4;
    const CIRCLES = ['outer', 'middle', 'inner'];
    const CIRCLE_RU = { outer: 'Вопрос', middle: 'Ответ', inner: 'Реакция' };
    // Этапы уровня. Уровень — это тема маршрута, а не «уровень языка»: его мы не измеряем
    const STAGES = [
        { kind: 'lesson', name: 'Первые два диалога', about: 'слушаем и понимаем' },
        { kind: 'lesson', name: 'Ещё два диалога', about: 'слушаем и говорим' },
        { kind: 'lesson', name: 'Последние два диалога', about: 'слушаем и говорим' },
        { kind: 'wheels', name: 'Игра на колёсах', about: 'подобрать три ответа' },
        { kind: 'scene', name: 'Ваша роль в сцене', about: 'ответить собеседнику вслух' },
        // Номера записаны в прогрессе людей, поэтому новые этапы добавляем только в конец
        { kind: 'wheels', hard: 'kk', name: 'Без перевода', about: 'на колёсах только казахский' },
        { kind: 'wheels', hard: 'ear', name: 'На слух', about: 'слов на колёсах нет, только голос' }
    ];
    // Ступени места: меняем здесь, и они меняются сразу во всех местах. stages это номера из STAGES
    const TOGETHER = { name: 'С переводом', about: 'слушаем, понимаем и собираем разговоры', stages: [0, 1, 2, 3] };
    const LADDER = [TOGETHER, { stages: [5] }, { stages: [6] }, { name: 'Говорю сам', about: 'вы вместо парня, вслух', stages: [4] }];
    // В переулках и в наборах пользователей лесенка короткая
    const SHORT = [TOGETHER, { stages: [4] }];
    const City = typeof CityCore === 'undefined' ? require('./map.js') : CityCore;
    const onMainRoad = theme => { const at = City.spot(theme.split('_')[0], theme); return !!at && !at.side; };
    const stepsOf = theme => (onMainRoad(theme) ? LADDER : SHORT).map(s => ({ ...STAGES[s.stages[0]], ...s }));
    const stagesOf = theme => stepsOf(theme).flatMap(s => s.stages);
    // Уровни идут по порядку: короткие фразы, город по занятию, длинные разговоры. PASS верных из восьми открывают следующий
    const PASS = 6, CITIES = ['stud', 'prof', 'spec', 'shk'];
    const levelOf = g => g === 'easy' ? 1 : CITIES.includes(g) ? 2 : g === 'long' ? 3 : 0;
    const levelPassed = (p, n) => (n === 1 ? ['easy'] : n === 2 ? CITIES : ['long']).some(g => (p.lessons[`${g}_final:0`] || 0) >= PASS);
    // Кто занимался на уровне раньше, для того он остаётся открытым
    const levelOpen = (p, n) => n < 2 || levelPassed(p, n - 1) || Object.keys(p.lessons).some(k => levelOf(k.split('_')[0]) >= n);
    const RANKS = [[0, 'Новичок'], [100, 'Слушатель'], [300, 'Собеседник'], [700, 'Рассказчик'], [1500, 'Знаток'], [3000, 'Мастер']];
    function rank(xp) {
        const i = RANKS.findLastIndex(([need]) => xp >= need);
        return { name: RANKS[i][1], from: RANKS[i][0], next: RANKS[i + 1] || null };
    }
    const starsFor = (right, total) => right >= total ? 3 : right / total >= 0.75 ? 2 : 1;
    const nextStage = (p, theme) => stagesOf(theme).find(i => !p.lessons[`${theme}:${i}`]) ?? -1;
    const themeStars = (p, theme) => stagesOf(theme).reduce((sum, i) => sum + (p.lessons[`${theme}:${i}`] || 0), 0);

    const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е')
        .replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();

    // Без казахских букв и пробелов: распознавание речи часто путает «қ» и «к»
    const KK = { ә: 'а', ғ: 'г', қ: 'к', ң: 'н', ө: 'о', ұ: 'у', ү: 'у', һ: 'х', і: 'и', ы: 'и' };
    const plain = s => norm(s).replace(/[әғқңөұүһіы]/g, c => KK[c]).replace(/[\s-]/g, '');

    // Насколько сказанное похоже на фразу: от 0 до 1
    function similarity(heard, answer) {
        const a = plain(heard), b = plain(answer);
        if (!a || !b) return 0;
        let row = [...Array(b.length + 1).keys()];
        for (let i = 1; i <= a.length; i++) {
            const next = [i];
            for (let j = 1; j <= b.length; j++) {
                next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
            }
            row = next;
        }
        return 1 - row[b.length] / Math.max(a.length, b.length);
    }

    // Показ игры: парень объясняет, рука крутит колесо
    const GAME_DEMO = {
        rulers: 'Это линейки: вопрос, ответ и мои слова. Двигайте любую пальцем.',
        swap: 'Эта кнопка меняет линейки на колёса и обратно.',
        wheels: 'А это колёса, и фразы на них те же. Пользуйтесь тем, что вам удобнее.',
        slide: 'Двигайте среднюю линейку, пока нужный ответ не встанет в рамку.',
        replySlide: 'Подошло! Теперь на нижней линейке выберите, что скажу я.',
        ask: 'Я спрашиваю, а девушка должна ответить.', find: 'Найдите на среднем колесе нужную фразу.',
        turn: 'Крутите среднее колесо, пока нужный ответ не встанет под стрелку.', check: 'Теперь нажмите кнопку «Проверить».',
        reply: 'Подошло! Теперь на внутреннем колесе выберите, что скажу я.', go: 'Нажмите ещё раз и послушайте весь разговор. Ваша очередь!'
    };
    const BASICS = [
        { ru: 'Привет', kk: 'Сәлем' }, { ru: 'Здравствуйте', kk: 'Сәлеметсіз бе' }, { ru: 'Как дела', kk: 'Қалыңыз қалай' },
        { ru: 'Спасибо', kk: 'Рахмет' }, { ru: 'До свидания', kk: 'Сау болыңыз' }
    ];

    // Имя звукового файла зависит от текста: если фразу изменить, старая озвучка не прозвучит
    function audioName(kk, voice) {
        let h = 0x811c9dc5;
        for (const c of norm(kk)) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0;
        return voice + h.toString(16).padStart(8, '0');
    }

    function dayKey(date = new Date()) {
        const p = n => String(n).padStart(2, '0');
        return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
    }
    function addDays(key, n) {
        const [y, m, d] = key.split('-').map(Number);
        return dayKey(new Date(y, m - 1, d + n));
    }

    const empty = () => ({ v: 1, items: {}, lessons: {}, days: {}, saved: {}, sets: {}, goal: 30 });
    const isEmpty = p => !Object.keys(p.items).length && !Object.keys(p.days).length && !Object.keys(p.saved).length && !Object.keys(p.sets).length;

    function sanitize(raw) {
        const p = empty();
        if (raw && typeof raw === 'object') {
            for (const k of ['items', 'lessons', 'days', 'saved', 'sets']) {
                if (raw[k] && typeof raw[k] === 'object') p[k] = raw[k];
            }
            if ([20, 30, 50, 100].includes(raw.goal)) p.goal = raw.goal;
        }
        return p;
    }

    // Слияние прогресса с двух устройств: ничего выученного не теряем
    function merge(local, remote) {
        const out = sanitize(local), r = sanitize(remote);
        out.items = { ...out.items };
        for (const [id, it] of Object.entries(r.items)) {
            if (!out.items[id] || (it.n || 0) > (out.items[id].n || 0)) out.items[id] = it;
        }
        out.lessons = { ...out.lessons };
        for (const [id, stars] of Object.entries(r.lessons)) out.lessons[id] = Math.max(out.lessons[id] || 0, stars);
        out.days = { ...out.days };
        for (const [d, xp] of Object.entries(r.days)) out.days[d] = Math.max(out.days[d] || 0, xp);
        for (const key of ['saved', 'sets']) {
            out[key] = { ...out[key] };
            for (const [id, s] of Object.entries(r[key])) {
                const mine = out[key][id];
                if (!mine || (s.t || 0) > (mine.t || 0)) out[key][id] = s;
            }
        }
        return out;
    }

    function grade(progress, id, correct, today = dayKey()) {
        const it = progress.items[id] || { b: 0, n: 0 };
        // В тот же день повторный верный ответ не поднимает уровень
        const early = it.d && it.d > today;
        const box = correct ? (early ? it.b : Math.min(it.b + 1, INTERVALS.length - 1)) : Math.min(it.b, 1);
        progress.items[id] = {
            b: box, n: it.n + 1,
            d: correct ? (early ? it.d : addDays(today, INTERVALS[box])) : today
        };
    }

    const addXp = (p, xp, today = dayKey()) => { p.days[today] = (p.days[today] || 0) + xp; };
    const totalXp = p => Object.values(p.days).reduce((a, b) => a + b, 0);

    function streak(p, today = dayKey()) {
        let n = 0, d = p.days[today] ? today : addDays(today, -1);
        while (p.days[d]) { n++; d = addDays(d, -1); }
        return n;
    }

    // Плоский список фраз из тем и сохранённых переводов
    function buildBank(library, saved = {}) {
        const bank = [];
        for (const [theme, t] of Object.entries(library || {})) {
            for (const circle of CIRCLES) {
                (t[circle] || []).forEach((p, i) => {
                    if (!p.kk || !p.ru || /^Сектор \d$/.test(p.kk)) return;
                    bank.push({ id: `${theme}:${circle}:${i}`, theme, circle, sector: i, kk: p.kk, ru: p.ru, title: t.titleRu || theme });
                });
            }
        }
        for (const [id, s] of Object.entries(saved)) {
            if (!s.del && s.kk && s.ru) bank.push({ id, theme: 'my', circle: 'my', sector: 0, kk: s.kk, ru: s.ru, title: 'Мои фразы' });
        }
        return bank;
    }

    const due = (p, bank, today = dayKey()) => bank.filter(b => p.items[b.id] && p.items[b.id].d <= today)
        .sort((a, b) => p.items[a.id].d < p.items[b.id].d ? -1 : 1);

    // Урок = два мини-диалога (сектора колеса) по три фразы
    const lessonItems = (bank, theme, lesson) => bank
        .filter(b => b.theme === theme && Math.floor(b.sector / 2) === lesson)
        .sort((a, b) => a.sector - b.sector || CIRCLES.indexOf(a.circle) - CIRCLES.indexOf(b.circle));

    function shuffle(list, rnd = Math.random) {
        const a = [...list];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(rnd() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function options(item, bank, side, rnd = Math.random) {
        const other = side === 'kk' ? 'ru' : 'kk';
        const used = new Set([norm(item[side])]);
        const picked = [];
        const take = pool => {
            for (const b of shuffle(pool, rnd)) {
                if (picked.length === 3) return;
                // Вариант с тем же смыслом тоже был бы верным, поэтому его не берём
                if (used.has(norm(b[side])) || norm(b[other]) === norm(item[other])) continue;
                used.add(norm(b[side]));
                picked.push(b[side]);
            }
        };
        take(bank.filter(b => b.theme === item.theme && b.circle === item.circle));
        take(bank.filter(b => b.theme === item.theme));
        take(bank);
        return shuffle([item[side], ...picked], rnd);
    }

    const words = s => String(s).replace(/[.,!?;:«»"()]/g, ' ').split(/\s+/).filter(Boolean);

    function tiles(item, bank, rnd = Math.random) {
        const own = words(item.kk), have = new Set(own.map(norm));
        const extra = [];
        for (const b of shuffle(bank, rnd)) {
            for (const w of words(b.kk)) {
                if (extra.length < 2 && !have.has(norm(w))) { extra.push(w); have.add(norm(w)); }
            }
            if (extra.length === 2) break;
        }
        return shuffle([...own, ...extra], rnd);
    }

    const produce = item => words(item.kk).length > 1 ? 'build' : 'ru2kk';

    // Порядок как у ребёнка: сначала услышать и понять, потом сказать. Письма и правил в уроке нет
    function lessonPlan(items) {
        const plan = [];
        for (let i = 0; i < items.length; i += 3) {
            const part = items.slice(i, i + 3);
            part.forEach(item => plan.push({ type: 'intro', item }));
            shuffle(part).forEach(item => plan.push({ type: 'listen', item }));
            shuffle(part).forEach(item => plan.push({ type: 'ru2kk', item }));
        }
        shuffle(items).forEach(item => plan.push({ type: 'speak', item }));
        return plan;
    }

    function reviewPlan(p, items) {
        return items.map(item => {
            const b = p.items[item.id]?.b || 0;
            return { type: b >= 3 ? 'speak' : b === 2 ? produce(item) : 'listen', item };
        });
    }

    // Поиск фразы в базе: точное совпадение экономит запрос к ИИ
    function findExact(bank, text) {
        const q = norm(text);
        return q ? bank.find(b => norm(b.ru) === q || norm(b.kk) === q) || null : null;
    }
    function findSimilar(bank, text, limit = 3) {
        const stem = w => w.slice(0, Math.max(4, w.length - 2));
        const q = norm(text).split(' ').filter(w => w.length > 2).map(stem);
        if (!q.length) return [];
        const seen = new Set();
        return bank.map(b => {
            const ws = norm(b.ru).split(' ');
            const hits = q.filter(s => ws.some(w => w.startsWith(s))).length;
            return { b, score: hits / Math.max(q.length, ws.filter(w => w.length > 2).length) };
        }).filter(x => x.score >= 0.34).sort((a, b) => b.score - a.score)
            .filter(x => !seen.has(norm(x.b.ru)) && seen.add(norm(x.b.ru)))
            .slice(0, limit).map(x => x.b);
    }

    return { PASS, CITIES, levelOf, levelPassed, levelOpen, INTERVALS, LEARNED_BOX, CIRCLES, CIRCLE_RU, STAGES, onMainRoad, stepsOf, stagesOf, rank, starsFor, nextStage, themeStars, norm, similarity, audioName, BASICS, GAME_DEMO, dayKey, addDays, empty, isEmpty,
        sanitize, merge, grade, addXp, totalXp, streak, buildBank, due, lessonItems, options, tiles, words,
        lessonPlan, reviewPlan, findExact, findSimilar, shuffle };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = LearnCore;

if (typeof document !== 'undefined') window.Learn = (() => {
    const C = LearnCore;
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const $ = id => document.getElementById(id);
    const plural = (n, one, few, many) => {
        const a = n % 10, b = n % 100;
        return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
    };

    /* ---------- Хранение и синхронизация ---------- */
    let uid = null, saveTimer = null, syncFailed = false;
    const storageKey = id => `tn_progress:${id || 'guest'}`;
    const read = id => {
        try { return C.sanitize(JSON.parse(localStorage.getItem(storageKey(id)))); } catch { return C.empty(); }
    };
    let progress = read(null);

    // Свои наборы лежат в прогрессе и встают в библиотеку рядом с готовыми темами
    const liveSets = () => Object.fromEntries(Object.entries(progress.sets).filter(([, s]) => !s.del && window.Sets.valid(s)));
    function placeSets() {
        const sets = liveSets();
        for (const key of Object.keys(window.WHEELS_LIBRARY)) if (key.startsWith('own_') && !sets[key.slice(4)]) delete window.WHEELS_LIBRARY[key];
        for (const [id, s] of Object.entries(sets)) window.WHEELS_LIBRARY[`own_${id}`] = window.Sets.theme(s);
    }
    function saveSet(set, id = Date.now().toString(36)) {
        progress.sets[id] = { ru: set.ru, kk: set.kk, p: set.p, t: Date.now(), ...(set.pub && { pub: set.pub }) };
        placeSets();
        save();
        return `own_${id}`;
    }
    function removeSet(id) {
        progress.sets[id] = { del: 1, t: Date.now() };
        for (const key of Object.keys(progress.items)) if (key.startsWith(`own_${id}:`)) delete progress.items[key];
        openTheme = null;
        placeSets();
        save();
        if (window.currentTheme === `own_${id}`) window.loadTheme(Object.keys(window.WHEELS_LIBRARY)[0]);
    }

    function save() {
        try { localStorage.setItem(storageKey(uid), JSON.stringify(progress)); } catch (e) { console.warn('Прогресс не сохранён:', e); }
        renderHeader();
        if (uid) { clearTimeout(saveTimer); saveTimer = setTimeout(push, 2500); }
    }
    let loaded = null;
    async function push() {
        clearTimeout(saveTimer); saveTimer = null;
        if (!uid || !window.supabaseClient) return;
        // Пока не прочитали, что лежит в аккаунте, ничего туда не пишем: иначе затрём занятия с другого устройства
        if (loaded !== uid) {
            const id = uid, got = await window.supabaseClient.from('learning_progress').select('data').eq('user_id', id).maybeSingle();
            if (uid !== id) return;
            if (got.error) { syncFailed = true; return; }
            if (got.data) { progress = C.merge(progress, got.data.data); placeSets(); localStorage.setItem(storageKey(uid), JSON.stringify(progress)); }
            loaded = id;
        }
        const { error } = await window.supabaseClient.from('learning_progress')
            .upsert({ user_id: uid, data: progress, updated_at: new Date().toISOString() });
        syncFailed = !!error;
        if (error) console.warn('Прогресс сохранён только на этом устройстве:', error.message);
    }
    async function setUser(id) {
        if (id === uid) return;
        uid = id;
        loaded = null;
        let next = read(id);
        if (id) {
            const { data, error } = await window.supabaseClient.from('learning_progress').select('data').eq('user_id', id).maybeSingle();
            if (uid !== id) return;
            syncFailed = !!error;
            if (!error) loaded = id;
            if (data) next = C.merge(next, data.data);
            const guest = read(null);
            if (!error && C.isEmpty(next) && !C.isEmpty(guest)) {
                next = guest;
                localStorage.removeItem(storageKey(null));
            } else if (Object.keys(guest.sets).length) {
                // Наборы, собранные до входа, переходят в аккаунт
                next = C.merge(next, { sets: guest.sets });
                guest.sets = {};
                localStorage.setItem(storageKey(null), JSON.stringify(guest));
            }
        }
        progress = next;
        placeSets();
        window.Sets.load();
        save();
        if (!session) render();
    }

    /* ---------- Данные ---------- */
    const bank = () => C.buildBank(window.WHEELS_LIBRARY, progress.saved);
    const GROUPS = [
        ['stud', 'Учёба', 'Я учусь', 'столовая, пары, общежитие'], ['prof', 'Преподавание', 'Я преподаю', 'уроки, собрания, педсовет'],
        ['spec', 'Госслужба', 'Я на госслужбе', 'приём граждан, документы, звонки'], ['shk', 'Школа', 'Я учусь в школе', 'уроки, перемена, друзья'],
        ['easy', 'Короткие фразы'], ['long', 'Длинные разговоры'],
        ['class', 'Уроки учителя'], ['own', 'Мои наборы'], ['custom', 'Общие темы']
    ];
    // Две темы называются одинаково, различаем их собеседником
    const TITLES = { spec_telefon_grazhdanin: 'Звонок гражданина', spec_telefon_kollegi: 'Звонок коллеге' };
    const titleOf = id => TITLES[id] || String(window.WHEELS_LIBRARY[id]?.titleRu || id).split(' / ')[0].trim();
    // На узком экране задания и колёса показываются по очереди, переключатель внизу всегда на виду
    const narrow = window.matchMedia('(max-width: 719px), (max-height: 500px) and (max-width: 1099px)');
    let view = 'learn', group = localStorage.getItem('tn_group'), openTheme = null, query = '', session = null, checking = false, chatStage = false;

    /* ---------- Озвучка: готовые файлы из папки audio, их делает tools/make-audio.py ---------- */
    let recorded = new Set(), playId = 0, player = null;
    // Пока список записей не пришёл, фразы ждут его, иначе готовую запись начал бы делать сервер
    let listed = fetch('audio/index.json').then(r => r.json()).then(list => { recorded = new Set(list); if (!session) render(); })
        .catch(e => console.warn('Озвучка не загружена:', e)).then(() => { listed = null; });
    const fileFor = (kk, voice) => (voice === 'r' ? ['r', 'w'] : voice === 'w' ? ['w', 'r'] : [voice, 'm', 'f']).filter(Boolean).map(v => C.audioName(kk, v)).find(n => recorded.has(n));
    // Для новых фраз голос делает наш сервер (api/voice.mjs). Если он недоступен, персонаж говорит без звука
    let voiceDown = false;
    const made = new Map();
    const canSay = kk => !!fileFor(kk) || !voiceDown;
    function preload(text, voice = 'm') {
        if (listed) return listed.then(() => preload(text, voice) || Promise.reject(new Error('нет записи')));
        const name = fileFor(text, voice), key = name ? `audio/${name}.mp3` : `/api/voice?v=${voice}${/[rw]/.test(voice) ? '&n=2' : ''}&t=${encodeURIComponent(text)}`;
        if (!name && (voiceDown || text.length > 160)) return null;
        if (!made.has(key)) {
            if (made.size > 80) made.delete(made.keys().next().value);
            // Через fetch файл попадает в кэш и звучит без интернета
            window.Sound.loading++;
            made.set(key, fetch(key, { priority: 'high' }).then(async r => {
                if (!r.ok || !/^audio|octet/.test(r.headers.get('content-type') || 'audio')) throw new Error(r.status);
                const blob = await r.blob();
                return { name, blob, levels: name ? null : await window.Talker.measure(blob) };
            }).catch(e => {
                made.delete(key);
                if (!name && !/^4/.test(e.message)) { voiceDown = true; setTimeout(() => { voiceDown = false; }, 60000); }
                throw e;
            }).finally(() => { window.Sound.loading--; }));
        }
        return made.get(key);
    }

    function hush() {
        playId++;
        player?.stop();
        player = null;
    }
    // Возвращает false, если озвучить фразу нечем
    function say(text, { voice, slow, onStart, onEnd, onFail } = {}) {
        hush();
        const id = playId, sound = preload(text, voice), end = () => { if (id === playId) onEnd?.(); };
        if (!sound) return false;
        sound.then(async ({ name, blob, levels }) => {
            if (id !== playId) return;
            const voiceNow = await window.Sound.play(blob, { rate: slow ? 0.7 : 1, onEnd: end, alive: () => id === playId });
            if (!voiceNow) return;
            player = voiceNow;
            onStart?.({ name, levels, player });
        }).catch(e => {
            console.warn('Не удалось озвучить:', e.message);
            if (id !== playId) return;
            if (onFail) onFail(e); else setTimeout(end, 1500);
        });
        return true;
    }
    const sayBtn = kk => canSay(kk) ? `<button type="button" class="ln-say" data-say="${esc(kk)}" aria-label="Прослушать">🔊</button>` : '';

    /* ---------- Микрофон: распознаёт сам браузер, бесплатно ---------- */
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let micWorks = !!Recognition, mic = null;
    function listenMic() {
        const s = session, { item } = s.plan[s.i], note = $('micNote');
        if (mic) return mic.stop();
        hush();
        mic = new Recognition();
        mic.lang = 'kk-KZ';
        mic.maxAlternatives = 3;
        const mine = () => session === s && s.plan[s.i]?.item === item && !s.locked;
        mic.onresult = e => {
            if (!mine()) return;
            const heard = [...e.results[0]].map(a => a.transcript);
            if (heard.some(h => C.similarity(h, item.kk) >= 0.7)) return answer('ok');
            note.textContent = `Услышал: «${heard[0]}». Попробуйте ещё раз или откройте ответ.`;
        };
        mic.onerror = e => {
            if (!mine()) return;
            if (e.error === 'no-speech' || e.error === 'aborted') { note.textContent = 'Ничего не услышал. Попробуйте ещё раз.'; return; }
            micWorks = false;
            $('micBtn')?.remove();
            note.textContent = e.error === 'not-allowed' ? 'Микрофон выключен. Скажите вслух и проверьте себя сами.'
                : 'Этот браузер не распознаёт казахскую речь. Скажите вслух и проверьте себя сами.';
        };
        mic.onend = () => { mic = null; $('micBtn')?.classList.remove('live'); };
        $('micBtn').classList.add('live');
        note.textContent = 'Говорите…';
        mic.start();
    }
    const stopMic = () => { if (mic) { mic.onresult = mic.onerror = null; mic.abort(); mic = null; } };

    /* ---------- Шапка и разделы ---------- */
    function renderHeader() {
        const today = progress.days[C.dayKey()] || 0, days = C.streak(progress);
        const stars = Object.entries(progress.lessons).reduce((sum, [k, n]) => k.includes('_final:') ? sum : sum + n, 0), done = Math.min(1, today / progress.goal);
        $('learnBadges').innerHTML = C.isEmpty(progress) ? '' : `<span aria-label="Очки за сегодня: ${today}, цель ${progress.goal}"><i class="ln-ring" style="--done:${done * 360}deg"></i><b>${today}</b>${done < 1 ? `<u> из ${progress.goal}</u>` : ''}</span>
            ${stars ? `<span aria-label="Всего звёзд: ${stars}"><em>★</em><b>${stars}</b></span>` : ''}
            ${days > 1 ? `<span class="ln-days"><b>${days}</b> ${plural(days, 'день', 'дня', 'дней')} подряд</span>` : ''}`;
    }
    function show(name) {
        if (name === 'wheel' && !narrow.matches) name = 'learn';
        view = name;
        document.body.dataset.view = name;
        document.querySelectorAll('.ln-tab').forEach(t => {
            const on = t.dataset.view === name;
            t.classList.toggle('active', on);
            t.setAttribute('aria-selected', on);
        });
        if (name !== 'learn') endListen();
        stopTalk();
        if (name !== 'dict') phraseStage = false;
        $('chatView').hidden = name !== 'chat';
        if (name === 'chat') window.Sets.loadFuel();
        $('learnView').hidden = name === 'chat' || name === 'wheel';
        // К незаконченному занятию можно вернуться с колёс и из словаря
        if (name === 'learn' && session) {
            dock();
            if ($('learnView').querySelector('.ln-top')) return;
            if (session.locked && session.plan[session.i].type !== 'intro') session.i++;   // на это задание уже ответили
            return step();
        }
        if (name !== 'wheel') stopMic();
        dock();
        if (name !== 'chat' && name !== 'wheel') render();
        $('learnView').scrollTop = 0;
        window.Guide?.visit();
    }
    function render() {
        // Школьникам чат с ИИ не показываем: условия DeepSeek не рассчитаны на детей младше 14 лет
        document.body.dataset.group = ['easy', 'long'].includes(group) ? pathOf() : group || '';
        renderHeader();
        if (view === 'chat' || view === 'wheel') return;
        ({ learn: renderRoute, dict: renderDict, stats: renderStats })[view]();
    }

    /* ---------- Маршрут: уровни и этапы ---------- */
    // Занятие человека: им определяется город второго уровня
    if (C.CITIES.includes(group)) localStorage.setItem('tn_path', group);
    const pathOf = () => localStorage.getItem('tn_path') || (C.CITIES.includes(group) ? group : 'stud');
    const levelName = n => n === 1 ? 'Короткие фразы' : n === 2 ? GROUPS.find(g => g[0] === pathOf())[1] : 'Длинные разговоры';
    const levelGroup = n => n === 1 ? 'easy' : n === 2 ? pathOf() : 'long';
    let lockedLevel = 0;   // на какой закрытый уровень человек нажал
    function chooseGroup(g, first) {
        if (C.CITIES.includes(g)) localStorage.setItem('tn_path', g);
        const n = C.levelOf(g), open = C.levelOpen(progress, n);
        lockedLevel = open || first ? 0 : n;
        group = open ? g : levelGroup([2, 1].find(k => k < n && C.levelOpen(progress, k)));
        localStorage.setItem('tn_group', group);
    }
    const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z"/></svg>';
    // Нулевой уровень, «Весёлый казахский», живёт на своей странице veselo.html
    const zeroDone = () => localStorage.getItem('tn_level0') === '1';
    function levelBar(shown) {
        const here = C.levelOf(shown);
        if (!here) return '';
        return `<nav class="ln-levels" aria-label="Уровни"><a href="/veselo" class="${zeroDone() ? 'won' : ''}" aria-label="Уровень 0: весёлый казахский${zeroDone() ? ', пройден' : ''}"><small><i>${zeroDone() ? '★' : 0}</i><em>Уровень 0</em></small><span>Весёлый</span></a>${[1, 2, 3].map(n => {
            const open = C.levelOpen(progress, n), won = C.levelPassed(progress, n);
            return `<button type="button" data-level="${n}" class="${won ? 'won' : ''} ${open ? '' : 'locked'}" ${n === here ? 'aria-current="true"' : ''} aria-label="Уровень ${n}: ${levelName(n)}${won ? ', пройден' : open ? '' : ', закрыт'}"><small><i>${open ? won ? '★' : n : LOCK}</i><em>Уровень ${n}</em></small><span>${n === 1 ? 'Короткие' : n === 3 ? 'Беседы' : levelName(n)}</span></button>`;
        }).join('')}</nav>
            ${lockedLevel ? `<p class="ln-lock" role="status">«${levelName(lockedLevel)}» откроется после проверки уровня ${here}. Если это уже легко, пройдите её сейчас: восемь коротких разговоров. <button type="button" class="ln-btn" data-final>Пройти проверку</button></p>` : ''}`;
    }
    const themesOf = g => window.City.order(g, Object.keys(window.WHEELS_LIBRARY || {}).filter(id => id.startsWith(g + '_')));
    let openStep = null;
    const star = (n, label = '') => `<span class="ln-stars" role="img" aria-label="${label || 'Звёзд: ' + n + ' из 3'}">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;
    const ICONS = {
        lesson: '<path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
        wheels: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v5M12 16v5M4.2 7.5l4.300 2.5M15.5 14l4.300 2.5M19.800 7.5 15.5 10M8.5 14l-4.300 2.5"/>',
        scene: '<path d="M4 5h16v11h-9l-4 4v-4H4z"/><path d="M8 9h8M8 12h5"/>'
    };
    const icon = kind => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[kind]}</svg>`;

    /* ---------- Слушать: диалоги темы идут подряд, нажимать ничего не нужно ---------- */
    let listening = null, awake = null;
    const themeDialog = (theme, n) => ['outer', 'middle', 'inner'].map(r => window.WHEELS_LIBRARY[theme][r][n]);
    // Экран телефона не гаснет, пока идёт прослушивание
    async function keepAwake(on) {
        try {
            if (on && !awake) { awake = true; awake = await navigator.wakeLock.request('screen'); if (!listening) keepAwake(false); }
            else if (!on && awake) { const lock = awake; awake = null; await lock.release?.(); }
        } catch (e) { awake = null; }
    }
    function startListen(theme) {
        openTheme = theme;
        stopMic();
        if (window.Device?.game) window.stopMission();
        if (window.currentTheme !== theme) window.loadTheme(theme);
        listening = { theme, n: 0, line: -1, state: 'play' };
        keepAwake(true);
        playListen();
    }
    function playListen() {
        const l = listening, { theme, n } = l;
        l.state = 'play'; l.line = -1;
        dock();
        window.Device.follow({ theme, sector: n }, false);
        window.Scene.play(theme, themeDialog(theme, n), {
            repeat: true,
            onLine: i => { l.line = i; drawListen(); },
            onRepeat: ms => { const bar = $('learnView').querySelector('.now .ln-wait i'); if (bar) { bar.style.transition = `width ${ms}ms linear`; bar.getBoundingClientRect(); bar.style.width = '100%'; } },
            onStop: () => { if (listening === l && l.state === 'play') { l.state = 'pause'; drawListen(); } },
            onEnd: () => {
                if (listening !== l) return;
                if (n < 5) { l.n++; return playListen(); }
                l.state = 'end'; l.line = -1;
                C.addXp(progress, 5);
                save();
                window.Sfx.win();
                drawListen();
            }
        });
        drawListen();
    }
    function endListen() {
        if (!listening) return;
        const playing = listening.state === 'play';
        listening = null;
        keepAwake(false);
        if (playing) window.Scene.stop();
        dock();
    }
    function drawListen() {
        const { theme, n, line, state } = listening, list = themesOf(theme.split('_')[0]), after = list[list.indexOf(theme) + 1];
        $('learnView').innerHTML = state === 'end' ? `<section class="ln-task"><p class="ln-kicker">${esc(titleOf(theme))}</p><h2>Вы прослушали всю тему</h2>
                <p class="ln-note">Плюс 5 очков. Теперь фразы легче узнать в занятии.</p>
                <button type="button" class="ln-btn wide" data-listen-end>К занятиям темы</button>
                <button type="button" class="ln-btn ghost wide" data-listen="${esc(theme)}">Послушать ещё раз</button>
                ${after ? `<button type="button" class="ln-btn ghost wide" data-listen="${esc(after)}">Слушать дальше: ${esc(titleOf(after))}</button>` : ''}</section>`
            : `<section class="ln-task ln-hear"><p class="ln-kicker">${esc(titleOf(theme))}. Диалог ${n + 1} из 6</p><h2>Слушайте и повторяйте</h2>
                <ul>${themeDialog(theme, n).map((l, i) => `<li class="${i === line ? 'now' : i < line ? 'past' : ''}"><b lang="kk">${esc(l.kk)}</b><span>${esc(l.ru)}</span><span class="ln-wait"><i></i></span></li>`).join('')}</ul>
                ${window.Device?.sound === false ? '<p class="ln-note" role="alert">Звук выключен. Его включает ручка «Звук» на вкладке с колёсами.</p>' : ''}
                <div class="ln-foot"><button type="button" class="ln-btn" data-listen-pause>${state === 'pause' ? 'Продолжить' : 'Пауза'}</button>
                <button type="button" class="ln-btn ghost" data-listen-next>Дальше</button>
                <button type="button" class="ln-btn ghost" data-listen-end>Закончить</button></div></section>`;
    }

    // Хозяин сайта находит проверку и на первом экране, и в «Итогах»; на маршруте она вверху, когда что-то ждёт
    const checkButton = always => window.Sets?.admin && (always || window.Sets.waiting) ? `<button type="button" class="ln-btn ghost wide ln-check" data-check-sets>Проверка заявок${window.Sets.waiting ? `: ${window.Sets.waiting}` : ''}</button>` : '';

    let routed = null;
    function renderRoute() {
        if (listening) return drawListen();
        if (final?.n < 8) return drawFinal();
        const chosen = GROUPS.some(g => g[0] === group);
        if (!chosen && !checking) return renderWelcome();
        if (!window.Learn) return;
        const extra = g => ['class', 'own', 'custom'].includes(g) && !themesOf(g).length;
        // Общие темы приходят из базы позже, поэтому сам выбор не сбрасываем
        const shown = !chosen ? '' : extra(group) ? 'stud' : group;
        const chips = () => `<div class="ln-chips" role="group" aria-label="Сменить маршрут">${GROUPS.filter(g => !extra(g[0]))
            .filter(g => !['easy', 'long'].includes(g[0])).map(g => `<button type="button" class="ln-chip ${(g[0] === shown || C.levelOf(shown) && g[0] === pathOf()) && !checking ? 'active' : ''}" data-group="${g[0]}">${g[1]}</button>`).join('')}
            <a class="ln-chip" href="/deti?go">Малышам</a>
            ${window.Sets.admin ? `<button type="button" class="ln-chip ${checking ? 'active' : ''}" data-check-sets>Проверка${window.Sets.waiting ? `: ${window.Sets.waiting}` : ''}</button>` : ''}</div>`;
        if (checking) { $('learnView').innerHTML = window.Sets.review() + chips(); return; }
        const themes = themesOf(shown);
        const current = themes.find(id => C.nextStage(progress, id) >= 0) || themes[0];
        const id = themes.includes(openTheme) ? openTheme : current;
        const next = C.nextStage(progress, id), fresh = C.isEmpty(progress);
        const waiting = C.due(progress, bank()).length;
        const xp = C.totalXp(progress), rank = C.rank(xp);
        // Колёса показывают ту же тему, что и маршрут
        // На телефоне колёса на другой вкладке, там тему меняем, только когда сменилась тема маршрута
        if ((!narrow.matches || routed !== id) && window.currentTheme !== id && !window.Device?.game && !window.isConstructorMode) window.loadTheme(id);
        routed = id;
        const spot = window.City.spot(shown, id), most = t => C.stagesOf(t).length * 3;
        const map = window.City.has(shown) ? window.City.draw(shown, themes.map(t => ({ id: t, name: titleOf(t), stars: C.themeStars(progress, t), full: C.nextStage(progress, t) < 0 })), id, current, { won: finalBest(shown) >= PASS, open: finalOpen(shown) }) : '';
        const best = finalBest(shown), level = C.levelOf(shown), up = level && level < 3 && best >= PASS ? level + 1 : 0;
        $('learnView').innerHTML = `${checkButton()}${levelBar(shown)}
            <section class="ln-hero ${map ? 'with-map' : ''}">
                ${up && !Object.keys(progress.lessons).some(k => C.levelOf(k.split('_')[0]) >= up) ? `<button type="button" class="ln-tour" data-level="${up}">Открыт уровень ${up}: ${levelName(up)}</button>`
                    : map && finalOpen(shown) && !(level === 1 && best >= PASS) ? `<button type="button" class="ln-tour" data-final>${best >= PASS ? 'Ваша грамота' : level === 2 ? 'Финал: пройти вечер без подсказок' : 'Проверка уровня: без подсказок'}</button>` : ''}
                ${map && !localStorage.getItem('tn_tour') ? tourButton('Показать, как всё работает') : ''}
                <div class="ln-now"><div><p class="ln-kicker">${!spot ? `Тема ${themes.indexOf(id) + 1} из ${themes.length}` : spot.side ? 'По пути' : `${spot.time}, место ${spot.main + 1} из 8`}</p><h2>${esc(titleOf(id))}</h2></div>
                    ${C.themeStars(progress, id) ? `<small aria-label="Звёзд за тему: ${C.themeStars(progress, id)} из ${most(id)}"><em>★</em> ${C.themeStars(progress, id)} из ${most(id)}</small>` : ''}</div>
                <button type="button" class="ln-btn wide ln-start" data-stage="${Math.max(0, next)}" data-theme="${esc(id)}">${next < 0 ? 'Пройти ещё раз' : C.themeStars(progress, id) ? 'Продолжить' : 'Начать'}</button>
                ${map}
                <ol class="ln-stages">${C.stepsOf(id).map((s, n) => {
                    const got = s.stages.map(i => progress.lessons[`${id}:${i}`] || 0), passed = got.filter(Boolean).length, many = s.stages.length > 1, now = s.stages.includes(next);
                    const open = many && (openStep === id + n || openStep === null && now);
                    return `<li><button type="button" class="${now ? 'now' : ''} ${passed === got.length ? 'done' : ''}" ${many ? `data-step="${esc(id + n)}" aria-expanded="${open}"` : `data-stage="${s.stages[0]}" data-theme="${esc(id)}"`}>
                        <i class="ln-step">${passed === got.length ? '★' : n + 1}</i><span><b>${s.name}</b><small>${s.about}</small></span>${many ? `<small>${passed} из ${got.length}</small>` : got[0] ? star(got[0]) : ''}</button>
                        ${open ? `<ol>${s.stages.map((i, k) => `<li><button type="button" class="${i === next ? 'now' : ''} ${got[k] ? 'done' : ''}" data-stage="${i}" data-theme="${esc(id)}">${icon(C.STAGES[i].kind)}<span><b>${C.STAGES[i].name}</b><small>${C.STAGES[i].about}</small></span>${got[k] ? star(got[k]) : ''}</button></li>`).join('')}</ol>` : ''}</li>`;
                }).join('')}</ol>
                <button type="button" class="ln-btn ghost wide" data-listen="${esc(id)}">Просто слушать тему</button>
                ${map && best < PASS && !finalOpen(shown) ? `<button type="button" class="ln-btn ghost wide" data-final>Уже умеете? Пройти проверку уровня</button>` : ''}
                ${map && localStorage.getItem('tn_tour') ? '<button type="button" class="ln-btn ghost wide" data-tour>Показать обучение ещё раз</button>' : ''}
                ${id.startsWith('own_') ? window.Sets.tools(id.slice(4)) : window.Sets.adminTools(id)}
                ${waiting ? `<button type="button" class="ln-btn ghost wide" data-review>Вспомнить ${Math.min(waiting, 15)} ${plural(Math.min(waiting, 15), 'фразу', 'фразы', 'фраз')}</button>` : ''}
            </section>
            ${fresh ? '' : `<p class="ln-rank"><b>${rank.name}</b><span class="ln-meter"><i style="width:${rank.next ? (xp - rank.from) / (rank.next[0] - rank.from) * 100 : 100}%"></i></span>
                <small>${rank.next ? `ещё ${rank.next[0] - xp} ${plural(rank.next[0] - xp, 'очко', 'очка', 'очков')} до звания «${rank.next[1]}»` : 'высшее звание'}</small></p>`}
            ${map ? '' : `<h3 class="ln-h">Маршрут</h3>
            <ol class="ln-route">${themes.map((t, i) => {
                const stars = C.themeStars(progress, t), full = C.nextStage(progress, t) < 0;
                return `<li class="${full ? 'full' : stars ? 'part' : ''}"><button type="button" data-open="${esc(t)}" ${t === id ? 'aria-current="true"' : ''}>
                    <i>${i + 1}</i><b>${esc(titleOf(t))}</b>${stars ? `<small>★ ${stars} из ${most(t)}</small>` : t === current ? '<small>вы здесь</small>' : ''}</button></li>`;
            }).join('')}</ol>`}
            ${shown === 'prof' || shown === 'own' ? window.Sets.authorCard() : ''}${fresh ? '' : window.Support.card('route')}${chips()}${author}`;
        if (map) window.City.go(shown, id);
    }
    // Автор и методика: спокойная карточка внизу маршрута
    const author = `<button type="button" class="ln-author" data-menu="about"><img src="as-small.jpg" alt=""><span><b>О методике</b><small>Автор: Тукубаев А.С.</small></span><i aria-hidden="true">›</i></button>`;
    const tourButton = text => `<button type="button" class="ln-tour" data-tour><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>${text}</button>`;
    // Обучение: парень показывает игру на колёсах, потом человек сам собирает один разговор
    let tour = false;
    function startTour(theme) {
        tour = false;
        endListen();
        openTheme = theme;
        session = null;
        if (window.Device?.game) window.stopMission();
        if (window.currentTheme !== theme) window.loadTheme(theme);
        window.Device.follow(null, false);
        dock();
        $('learnView').innerHTML = `<section class="ln-task"><p class="ln-kicker">${esc(titleOf(theme))}</p><h2>Первый разговор</h2>
            <ol><li>Сначала смотрите: парень покажет линейки и колёса.</li><li>Потом соберите разговор сами.</li></ol>
            <button type="button" class="ln-btn ghost" data-abort>На главную</button></section>`;
        window.startMission(1, () => {
            localStorage.setItem('tn_tour', '1');
            $('learnView').innerHTML = `<section class="ln-result">${star(3)}<h2>Ваш первый разговор собран!</h2>
                <button type="button" class="ln-btn wide" data-home>К карте города</button></section>`;
            // Никуда не перекидываем: парень с этого же экрана говорит, куда нажать
            window.Guide?.start('finish');
        }, null, '', 'tour');
        if (narrow.matches) show('wheel');
    }
    /* ---------- Финал: вечером человек проходит все восемь мест без перевода, по одному разговору ---------- */
    const PASS = C.PASS, preview = new URLSearchParams(location.search).has('final');   // ?final=1 показывает финал заранее, ничего не записывая
    let final = null;
    const mainPlaces = g => (window.City.days[g]?.main || []).map(m => m[0]);
    const finalBest = g => progress.lessons[`${g}_final:0`] || 0;
    const finalOpen = g => !!mainPlaces(g).length && (preview || finalBest(g) >= PASS || mainPlaces(g).every(t => C.nextStage(progress, t) < 0));
    function openFinal() {
        const g = window.City.has(group) ? group : 'stud';
        if (finalBest(g) >= PASS) return drawDiploma(g, finalBest(g));
        final = { g, n: 0, right: 0 };
        drawFinal();
        window.Guide?.start(g === 'easy' || g === 'long' || !finalOpen(g) ? 'check' : 'final');
    }
    function drawFinal() {
        const { g, n, right } = final, list = mainPlaces(g), id = list[n];
        endListen();
        session = null;
        dock();
        $('learnView').innerHTML = `<section class="ln-hero ln-final with-map"><div class="ln-now"><div><p class="ln-kicker">Проверка, место ${n + 1} из 8</p><h2>${esc(titleOf(id))}</h2></div></div>
            <button type="button" class="ln-btn wide ln-start" data-final-go>${n ? 'Дальше' : 'Начать'}</button>
            <div class="ln-lamps" role="img" aria-label="Верно с первого раза: ${right}">${list.map((_, i) => `<i class="${final.log?.[i] === true ? 'on' : final.log?.[i] === false ? 'off' : ''}"></i>`).join('')}</div>
            ${window.City.draw(g, themesOf(g).map(t => ({ id: t, name: titleOf(t), stars: 0, full: list.indexOf(t) >= 0 && list.indexOf(t) < n })), id, id, { evening: true })}
            <button type="button" class="ln-btn ghost wide" data-abort>На главную</button></section>`;
        $('learnView').scrollTop = 0;
        window.City.go(g, id);
    }
    function playFinal() {
        const run = final, theme = mainPlaces(run.g)[run.n];
        if (window.Device?.game) window.stopMission();
        window.loadTheme(theme);
        $('learnView').innerHTML = `<section class="ln-task"><p class="ln-kicker">Проверка, место ${run.n + 1} из 8</p><h2>${esc(titleOf(theme))}</h2>
            <p class="ln-note">На колёсах только казахский. Найдите подходящий ответ с первого раза.</p><button type="button" class="ln-btn ghost" data-abort>На главную</button></section>`;
        window.startMission(1, errors => {
            if (final !== run) return;
            (run.log ||= []).push(!errors);
            if (!errors) run.right++;
            run.n++;
            if (view !== 'learn') show('learn');
            if (run.n < 8) return drawFinal();
            const { g, right } = run;
            final = null;
            if (!preview) { C.addXp(progress, 50); progress.lessons[`${g}_final:0`] = Math.max(finalBest(g), right); save(); }
            lockedLevel = 0;
            if (right >= PASS && g === 'easy') {
                window.Sfx.win();
                $('learnView').innerHTML = `<section class="ln-result">${star(3)}<h2>Уровень 1 пройден!</h2><p>Верных ответов с первого раза: ${right} из 8. Открыт уровень 2, там разговоры подлиннее.</p>
                    <button type="button" class="ln-btn wide" data-level="2">Дальше: ${levelName(2)}</button><button type="button" class="ln-btn ghost wide" data-home>Остаться на коротких фразах</button></section>`;
                return;
            }
            if (right >= PASS) { drawDiploma(g, right); return window.Guide?.start('diploma'); }
            $('learnView').innerHTML = `<section class="ln-result">${star(2)}<h2>${right} из 8 с первого раза</h2><p>Нужно ${PASS}. Пройдите ещё несколько мест на карте и попробуйте снова.</p>
                <button type="button" class="ln-btn wide" data-final>Попробовать ещё раз</button><button type="button" class="ln-btn ghost wide" data-home>К карте города</button></section>`;
        }, null, 'kk', false);
        window.Device.game.exam = true;
        if (narrow.matches) show('wheel');
    }
    function drawDiploma(g, right) {
        final = null;
        $('learnView').innerHTML = `<section class="ln-result ln-diploma"><h2>День пройден!</h2><canvas role="img" aria-label="Грамота: пройдено восемь ситуаций на казахском"></canvas>
            <input type="text" class="ln-search" maxlength="60" placeholder="Ваше имя и фамилия" aria-label="Имя для грамоты" autocomplete="name" value="${esc(localStorage.getItem('tn_name') || '')}">
            <button type="button" class="ln-btn wide" data-diploma>Сохранить грамоту</button>${C.levelOf(g) === 2 ? '<button type="button" class="ln-btn wide" data-level="3">Открыт уровень 3: длинные разговоры</button>' : ''}<button type="button" class="ln-btn ghost wide" data-home>К карте города</button>${window.Support.card('final')}</section>`;
        const box = $('learnView').querySelector('.ln-diploma'), field = box.querySelector('input'), paint = () => window.Diploma.draw(box.querySelector('canvas'), {
            name: field.value.trim(), places: mainPlaces(g).map(titleOf), right, sample: preview && finalBest(g) < PASS,
            date: new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
        });
        field.addEventListener('input', () => { localStorage.setItem('tn_name', field.value.trim()); paint(); });
        paint();
        $('learnView').scrollTop = 0;
    }
    function renderWelcome() {
        // Вход для тех, кто не читает: дети, мяч и кошка. Движется только рука, она показывает, куда нажать
        const pic = (name, cls = name) => `<img class="${cls}" src="scene/deti/${name}.svg" alt="">`;
        $('learnView').innerHTML = `${checkButton(true)}<a class="kids-door" href="/deti?go" aria-label="Детям: картинки и голос, читать не нужно"><i class="sun"></i><i class="hill"></i>
            ${pic('apple')}${pic('small', 'boy b1')}${pic('middle', 'boy b2')}${pic('big', 'boy b3')}${pic('kitty', 'cat')}${pic('ball')}
            <svg class="finger" viewBox="0 0 48 60" aria-hidden="true"><path d="M17 4a5 5 0 0 1 10 0v19l12 3c4 1 6 4 5 8l-3 15c-1 5-4 8-9 8H21c-4 0-6-2-8-5L3 37c-3-5 3-9 7-5l7 7z"/></svg></a>
            <section class="ln-welcome">
            <h2>Заговорите по‑казахски с первого диалога</h2>
            <p>Сначала вы слушаете и понимаете, потом отвечаете сами. Без правил и таблиц.</p>
            <a class="ln-zero" href="/veselo"><b>${zeroDone() ? 'Весёлый казахский ★' : 'Начать с нуля'}</b><span>${zeroDone() ? 'нулевой уровень пройден, можно повторить' : 'из слов, которые вы уже знаете: <i lang="kk">кафе<u>демін</u></i>, <i lang="kk">такси<u>мен</u></i>'}</span></a>
            <h3>${zeroDone() ? 'Где вам нужен казахский?' : 'Или сразу выберите занятие'}</h3>
            ${GROUPS.slice(0, 4).map(g => `<button type="button" class="ln-choice" data-group="${g[0]}"><b>${g[2]}</b><span>${g[3]}</span></button>`).join('')}
            ${tourButton('Показать, как всё работает')}
        </section>${author}`;
    }

    // Единственное место, откуда запускается любой этап
    function startStage(theme, n) {
        endListen();
        openTheme = theme;
        stopMic();
        if (window.Device?.game) window.stopMission();
        if (window.currentTheme !== theme) window.loadTheme(theme);
        const kind = C.STAGES[n].kind;
        if (kind === 'lesson') {
            return start(C.lessonPlan(C.lessonItems(bank(), theme, n)), (right, total) => complete(theme, n, C.starsFor(right, total)), `${titleOf(theme)}, шаг ${C.stagesOf(theme).indexOf(n) + 1} из ${C.stagesOf(theme).length}`);
        }
        session = null;
        window.Device.follow(null, false);
        dock();
        if (kind === 'wheels') {
            const panel = done => {
                $('learnView').innerHTML = `<section class="ln-task"><p class="ln-kicker">${esc(titleOf(theme))}</p><h2>${C.STAGES[n].hard ? C.STAGES[n].name : 'Игра на колёсах'}</h2>
                    <div class="ln-lamps" role="img" aria-label="Собрано диалогов: ${done} из 3">${[0, 1, 2].map(i => `<i class="${i < done ? 'on' : ''}"></i>`).join('')}</div>
                    ${C.STAGES[n].hard === 'ear' ? '<p class="ln-note">Слов на колёсах нет. Поверните колесо или нажмите на него, и фраза прозвучит.</p>' : C.STAGES[n].hard ? '<p class="ln-note">Русский перевод появится, только когда вы соберёте разговор.</p>' : ''}<ol><li>Парень задаёт вопрос.</li><li>Поверните среднее колесо, чтобы ответ девушки встал под стрелку.</li><li>Нажмите «Проверить». К вопросу может подойти несколько ответов.</li><li>Внутренним колесом выберите, что скажет парень, и послушайте весь разговор.</li></ol>
                    <button type="button" class="ln-btn ghost" data-abort>На главную</button></section>`;
            };
            window.startMission(3, errors => complete(theme, n, 3 - Math.min(2, errors), 10), panel, C.STAGES[n].hard);
        } else {
            $('learnView').innerHTML = `<section class="ln-task"><p class="ln-kicker">${esc(titleOf(theme))}</p><h2>Ваша роль в сцене</h2>
                <ol><li>${manRole(theme) ? 'Вы вместо парня: начинаете разговор и отвечаете на услышанное.' : 'Собеседник задаёт вопрос.'}</li><li>${manRole(theme) ? 'Говорите вслух' : 'Ответьте вслух'} по-казахски. На экране подсказка по-русски.</li><li>Послушайте образец и честно отметьте, получилось ли.</li></ol>
                <button type="button" class="ln-btn ghost" data-abort>На главную</button></section>`;
            playRole(theme, n);
        }
        if (narrow.matches) show('wheel');
    }
    // На полной лесенке человек встаёт на место парня, на короткой отвечает за девушку
    const manRole = theme => C.onMainRoad(theme);
    function playRole(theme, n) {
        const sectors = C.shuffle([0, 1, 2, 3, 4, 5]).slice(0, 3), data = window.WHEELS_LIBRARY[theme];
        const mine = manRole(theme) ? [0, 2] : [1];
        let i = 0, right = 0;
        const next = () => {
            if (i === sectors.length) { window.Sfx.win(); return complete(theme, n, C.starsFor(right, sectors.length * mine.length), 10); }
            const s = sectors[i++];
            window.Scene.play(theme, ['outer', 'middle', 'inner'].map(r => data[r][s]), {
                mine, onEnd: next,
                onAnswer: (ok, n) => { if (ok) right++; credit(`${theme}:${C.CIRCLES[n]}:${s}`, ok); }
            });
        };
        next();
    }
    function complete(theme, n, stars, bonus = 0) {
        const key = `${theme}:${n}`;
        progress.lessons[key] = Math.max(progress.lessons[key] || 0, stars);
        if (bonus) C.addXp(progress, bonus);
        save();
        if (view !== 'learn') show('learn');
        const next = C.nextStage(progress, theme);
        const themes = themesOf(theme.split('_')[0]), after = themes[themes.indexOf(theme) + 1];
        openStep = null;
        // Место пройдено: карта сама поедет к следующему
        if (next < 0) openTheme = after || null;
        const exam = finalOpen(theme.split('_')[0]) && finalBest(theme.split('_')[0]) < PASS;
        const go = next >= 0 ? [theme, next, `Дальше: ${C.STAGES[next].name.toLowerCase()}`] : after ? [after, Math.max(0, C.nextStage(progress, after)), `Дальше по городу: ${titleOf(after)}`] : null;
        $('learnView').innerHTML = `<section class="ln-result">${star(stars)}
            <h2>${next < 0 ? 'Место пройдено!' : stars === 3 ? 'Отлично, без ошибок!' : 'Этап пройден'}</h2>
            <p>${stars < 3 ? 'Пройдите этап без ошибок, чтобы получить три звезды.' : ''} Сегодня набрано очков: ${progress.days[C.dayKey()] || 0}.</p>
            ${next < 0 && exam ? '<button type="button" class="ln-btn wide" data-final>Все места пройдены! К проверке уровня</button>' : go ? `<button type="button" class="ln-btn wide" data-stage="${go[1]}" data-theme="${esc(go[0])}">${esc(go[2])}</button>` : ''}
            <button type="button" class="ln-btn ghost wide" data-home>На главную</button>
            ${window.Support.card(next < 0 ? 'place' : 'stage')}
            ${uid ? '' : '<p class="ln-keep">Звёзды хранятся только в этом браузере. <button type="button" class="ln-login">Войдите, чтобы не потерять</button></p>'}</section>`;
        window.Guide?.visit();
    }

    /* ---------- Выбор темы для колёс ---------- */
    function pickTheme() {
        let box = $('themePicker');
        if (!box) {
            box = document.createElement('dialog');
            box.id = 'themePicker';
            box.setAttribute('aria-label', 'Выбор темы');
            document.body.append(box);
            box.addEventListener('input', e => drawPicker(e.target.value));
            box.addEventListener('click', e => {
                const b = e.target.closest('button');
                if (!b && e.target !== box) return;
                box.close();
                if (b?.dataset.theme) window.chooseTheme(b.dataset.theme);
                if (b?.dataset.make) { if (window.Device.game) window.stopMission(); $(b.dataset.make).click(); }
            });
        }
        window.Scene.stop();
        box.innerHTML = `<header><h2>Выберите тему</h2><button type="button" aria-label="Закрыть">✕</button></header>
            <input type="search" placeholder="Найти тему" aria-label="Найти тему"><div class="tp-body"><div class="tp-list"></div>
            <footer><button type="button" class="ln-btn ghost" data-make="toggleConstructorBtn">Создать свою тему</button>
            ${$('editConstructorBtn').style.display !== 'none' ? '<button type="button" class="ln-btn ghost" data-make="editConstructorBtn">Изменить эту тему</button>' : ''}</footer></div>`;
        drawPicker('');
        box.showModal();
        box.querySelector('header button').focus();
        box.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
    }
    function drawPicker(text) {
        const find = C.norm(text), now = window.currentTheme;
        const match = id => !find || C.norm(`${titleOf(id)} ${(window.WHEELS_LIBRARY[id].keywords || []).join(' ')}`).includes(find);
        const groups = [...GROUPS].sort((a, b) => now.startsWith(b[0] + '_') - now.startsWith(a[0] + '_'));
        $('themePicker').querySelector('.tp-list').innerHTML = groups.map(g => [g, themesOf(g[0]).filter(match)]).filter(([, ids]) => ids.length)
            .map(([g, ids]) => `<h3>${g[1]}</h3><div>${ids.map(id => `<button type="button" data-theme="${esc(id)}" ${id === now ? 'aria-current="true"' : ''}>${esc(titleOf(id))}</button>`).join('')}</div>`).join('') || '<p>Такой темы пока нет. Её можно создать самому или попросить в ИИ-чате.</p>';
    }
    const nextTheme = id => { const list = themesOf(id.split('_')[0]); return list[(list.indexOf(id) + 1) % list.length]; };
    // Маршрут переходит на ту же тему, что и колёса
    function openThemeOnRoute(id) {
        openTheme = id;
        routed = id;
        const g = id.split('_')[0];
        if (!C.levelOpen(progress, C.levelOf(g))) { openTheme = null; return; }   // на колёсах тему слушать можно, маршрут остаётся на своём уровне
        if (C.CITIES.includes(g)) localStorage.setItem('tn_path', g);
        group = g;
        localStorage.setItem('tn_group', group);
        checking = false;
        if (view === 'learn' && !session) { endListen(); render(); }
    }

    /* ---------- Фразы: разговорник по ситуациям ---------- */
    // Показываем не отдельные слова, а короткие разговоры: вопрос, ответ и реакцию
    const lens = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>';
    let finding = false;   // поиск свёрнут в значок, пока его не нажали
    let place = '', speaking = '', phraseStage = false;
    const talkOf = (theme, i) => ['outer', 'middle', 'inner'].map(c => window.WHEELS_LIBRARY[theme]?.[c]?.[i]).filter(l => l?.kk && l.ru);
    function renderDict() {
        if (place && place !== 'my' && !window.WHEELS_LIBRARY[place]) place = '';
        $('learnView').innerHTML = `
            <div class="ln-find ${place || finding ? 'ln-here' : ''}">${finding ? `<label class="ln-lens">${lens}<input type="search" id="dictSearch" class="ln-search" placeholder="Поиск по фразам" aria-label="Поиск по фразам, по-русски или по-казахски" value="${esc(query)}"></label>
                <button type="button" class="ln-icon" data-find-off aria-label="Закрыть поиск">✕</button>`
                : `${place ? '<button type="button" class="ln-exit" data-places aria-label="Ко всем ситуациям"><span aria-hidden="true">‹</span> Все</button>' : ''}<h2>${!place ? 'Где вы сейчас?' : place === 'my' ? 'Мои фразы' : esc(titleOf(place))}</h2>
                <button type="button" class="ln-icon" data-find aria-label="Поиск по фразам" title="Поиск по фразам">${lens}</button>`}</div>
            <div id="dictList"></div>`;
        const field = $('dictSearch');
        if (!field) return renderDictList();
        field.addEventListener('input', e => {
            query = e.target.value;
            renderDictList();
            $('learnView').scrollTop = 0;
        });
        // Пока открыта клавиатура, место нужно списку, а не сцене
        field.addEventListener('focus', () => { stopTalk(); phraseStage = false; dock(); });
        renderDictList();
    }
    function talkCard(theme, i, withPlace, q) {
        const lines = talkOf(theme, i), key = `${theme}:${i}`, ids = ['outer', 'middle', 'inner'].map(c => `${theme}:${c}:${i}`);
        const learning = ids.some(id => progress.items[id]), hit = l => q && (C.norm(l.ru).includes(q) || C.norm(l.kk).includes(q));
        return `<article class="ln-talk ${speaking === key ? 'on' : ''}" data-key="${esc(key)}">
            <button type="button" class="ln-talk-play" data-talk="${esc(key)}" aria-label="Послушать разговор">${withPlace ? `<small>${esc(titleOf(theme))}</small>` : ''}
                ${lines.map((l, n) => `<span class="${n === 1 ? 'her' : 'him'} ${hit(l) ? 'hit' : ''}"><b lang="kk">${esc(l.kk)}</b>${esc(l.ru)}</span>`).join('')}</button>
            <div><button type="button" class="ln-mini" data-talk="${esc(key)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg><span>${speaking === key ? 'Остановить' : 'Послушать'}</span></button>
                ${learning ? '<span class="ln-tag">в повторении</span>' : `<button type="button" class="ln-mini ghost" data-learn="${esc(key)}">Запомнить</button>`}</div></article>`;
    }
    function renderDictList() {
        const q = C.norm(query), box = $('dictList'), mine = bank().filter(b => b.theme === 'my');
        const own = b => `<div class="ln-row"><div><b lang="kk">${esc(b.kk)}</b><span>${esc(b.ru)}</span></div>${sayBtn(b.kk)}<button type="button" class="ln-icon" data-del="${esc(b.id)}" aria-label="Удалить из моих фраз">✕</button></div>`;
        const count = n => `${n} ${plural(n, 'разговор', 'разговора', 'разговоров')}`;
        if (q) {
            const talks = [...new Set(bank().filter(b => b.theme !== 'my' && [b.ru, b.kk, b.title].some(t => C.norm(t).includes(q))).map(b => `${b.theme}:${b.sector}`))];
            const my = mine.filter(b => [b.ru, b.kk].some(t => C.norm(t).includes(q)));
            box.innerHTML = (talks.length + my.length ? `<p class="ln-note">Нашлось: ${count(talks.length)}${talks.length > 30 ? ', показаны первые 30' : ''}.</p>`
                : `<p class="ln-note">Такой фразы пока нет. Её может перевести ИИ.</p><button type="button" class="ln-btn wide" data-askai>Спросить в ИИ-чате</button>`)
                + my.map(own).join('') + talks.slice(0, 30).map(k => { const n = k.lastIndexOf(':'); return talkCard(k.slice(0, n), Number(k.slice(n + 1)), true, q); }).join('');
        } else if (place === 'my') {
            box.innerHTML = '<p class="ln-note">Вы сохранили их из ИИ-чата.</p>' + mine.map(own).join('');
        } else if (place && window.WHEELS_LIBRARY[place]) {
            box.innerHTML = `<p class="ln-note">Нажмите на разговор: парень спросит, девушка ответит.</p>`
                + [0, 1, 2, 3, 4, 5].filter(i => talkOf(place, i).length).map(i => talkCard(place, i)).join('')
                + `<button type="button" class="ln-btn ghost wide" data-onwheels>Крутить эту тему на колёсах</button>`;
        } else {
            place = '';
            const groups = [...GROUPS].sort((a, b) => (b[0] === group) - (a[0] === group)).filter(g => themesOf(g[0]).length);
            box.innerHTML = `${mine.length ? `<button type="button" class="ln-spot wide" data-place="my">Мои фразы<small>${mine.length}</small></button>` : ''}
                ${groups.map(g => `<h3 class="ln-h">${g[1]}</h3><div class="ln-spots">${themesOf(g[0]).map(id => `<button type="button" class="ln-spot" data-place="${esc(id)}">${esc(titleOf(id))}</button>`).join('')}</div>`).join('')}`;
        }
    }
    const markTalk = key => { speaking = key; document.querySelectorAll('.ln-talk').forEach(el => {
        const on = el.dataset.key === key;
        el.classList.toggle('on', on);
        el.querySelector('.ln-mini span').textContent = on ? 'Остановить' : 'Послушать';
        if (!on) el.querySelector('.now')?.classList.remove('now');
    }); };
    function stopTalk() { if (speaking) { markTalk(''); window.Scene.stop(); } }
    function playTalk(key) {
        const n = key.lastIndexOf(':'), theme = key.slice(0, n), again = speaking === key;
        stopTalk();
        if (again) return;   // второе нажатие останавливает
        document.activeElement?.blur();
        if (!phraseStage) { phraseStage = true; dock(); document.querySelector(`.ln-talk[data-key="${CSS.escape(key)}"]`)?.scrollIntoView({ block: 'nearest' }); }
        window.Scene.play(theme, talkOf(theme, Number(key.slice(n + 1))), { onLine: i => document.querySelectorAll(`.ln-talk[data-key="${CSS.escape(key)}"] .ln-talk-play > span`).forEach((el, n) => { el.classList.toggle('now', n === i); if (n === i) el.scrollIntoView({ block: 'nearest' }); }), onEnd: () => { if (speaking === key) markTalk(''); }, onStop: () => { if (speaking === key) markTalk(''); } });
        markTalk(key);
    }

    /* ---------- Прогресс ---------- */
    function renderStats() {
        const items = Object.values(progress.items);
        const today = C.dayKey();
        const week = [...Array(7)].map((_, i) => C.addDays(today, i - 6));
        const max = Math.max(progress.goal, ...week.map(d => progress.days[d] || 0));
        const names = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
        const streak = C.streak(progress), lessons = Object.keys(progress.lessons).length;
        const learned = items.filter(i => i.b >= C.LEARNED_BOX).length;
        // Что дальше: тот же этап, что и на маршруте
        const mine = themesOf(group || 'stud'), theme = mine.includes(openTheme) ? openTheme : mine.find(id => C.nextStage(progress, id) >= 0), next = theme ? C.nextStage(progress, theme) : -1;
        $('learnView').innerHTML = `
            ${next >= 0 && group ? `<button type="button" class="ln-next" data-stage="${next}" data-theme="${esc(theme)}"><span><small>Дальше</small><b>${esc(titleOf(theme))}: ${C.STAGES[next].name.toLowerCase()}</b></span><i aria-hidden="true">›</i></button>` : ''}
            <div class="ln-cards">
                <div><b>${streak}</b><span>${plural(streak, 'день', 'дня', 'дней')} подряд</span></div>
                <div><b>${C.totalXp(progress)}</b><span>очков всего</span></div>
                <div><b>${lessons}</b><span>${plural(lessons, 'этап пройден', 'этапа пройдено', 'этапов пройдено')}</span></div>
                <div><b>${learned} / ${items.length}</b><span>выучено из начатых</span></div>
            </div>
            <section class="ln-panel"><h3>Последние 7 дней</h3>
            <div class="ln-week">${week.map(d => {
                const xp = progress.days[d] || 0, [y, m, dd] = d.split('-').map(Number);
                return `<div><em>${xp || ''}</em><i class="${xp >= progress.goal ? 'goal' : ''}" style="height:${Math.round(xp / max * 90)}px"></i><span>${names[new Date(y, m - 1, dd).getDay()]}</span></div>`;
            }).join('')}</div>
</section>
            <section class="ln-panel"><h3>Цель на день, очков</h3>
            <div class="ln-chips">${[20, 30, 50, 100].map(g => `<button type="button" class="ln-chip ${g === progress.goal ? 'active' : ''}" data-goal="${g}">${g}</button>`).join('')}</div></section>
            <p class="ln-note">${!uid ? 'Прогресс хранится только в этом браузере. Войдите, и он будет на всех ваших устройствах. <button type="button" class="ln-login">Войти через Google</button>'
                : syncFailed ? 'Прогресс сохранён на этом устройстве, но пока не в аккаунте: нет связи с базой.' : 'Прогресс сохраняется в вашем аккаунте.'}</p>${checkButton(true)}${window.Sets.authorCard()}${window.Support.card('route')}`;
    }

    /* ---------- Прохождение урока и повторения ---------- */
    function start(plan, done, title = '') {
        routed = null;   // повторение показывает фразы из разных тем, потом вернём тему маршрута
        if (!plan.length) return;
        session = { plan, title, i: 0, total: plan.length, xp: 0, right: 0, answered: 0, mistakes: new Set(), graded: new Set(), bank: bank(), done };
        step();
    }
    function step() {
        const s = session;
        if (s.i >= s.plan.length) return finish();
        const item = s.plan[s.i].item;
        let type = s.plan[s.i].type;
        if (type === 'listen' && !canSay(item.kk)) type = s.plan[s.i].type = 'kk2ru';
        s.locked = type === 'intro';
        stopMic();
        s.picked = [];
        const ask = { kk2ru: 'Что это значит?', ru2kk: 'Как сказать по-казахски?', build: 'Соберите фразу', listen: 'Что вы услышали?', speak: 'Скажите это вслух по-казахски', intro: C.CIRCLE_RU[item.circle] || 'Фраза' }[type];
        const body = {
            intro: () => `<div class="ln-phrase" lang="kk">${esc(item.kk)} ${sayBtn(item.kk)}</div><div class="ln-sub">${esc(item.ru)}</div><p class="ln-note">Послушайте и повторите вслух.</p>`,
            kk2ru: () => `<div class="ln-phrase" lang="kk">${esc(item.kk)} ${sayBtn(item.kk)}</div>${opts('ru')}`,
            ru2kk: () => `<div class="ln-phrase">${esc(item.ru)}</div>${opts('kk')}`,
            build: () => { s.tiles = C.tiles(item, s.bank); return `<div class="ln-phrase">${esc(item.ru)}</div><div class="ln-slot" id="slot" aria-live="polite"></div><div class="ln-tiles" id="tiles"></div>`; },
            listen: () => `<div class="ln-listen ln-sound"><button type="button" class="ln-round" data-say="${esc(item.kk)}" aria-label="Прослушать ещё раз">🔊</button>
                <button type="button" class="ln-chip" data-slow="${esc(item.kk)}">Медленнее</button></div>${opts('ru')}`,
            speak: () => `<div class="ln-phrase">${esc(item.ru)}</div><div class="ln-listen">${micWorks ? '<button type="button" class="ln-round" id="micBtn" data-mic aria-label="Говорить в микрофон">🎤</button>' : ''}</div>
                <p class="ln-note" id="micNote">${micWorks ? 'Нажмите на микрофон и говорите.' : 'Скажите вслух и проверьте себя.'}</p>`
        };
        function opts(side) {
            return `<div class="ln-opts">${C.options(item, s.bank, side).map(o => `<button type="button" class="ln-opt" data-opt="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
        }
        $('learnView').innerHTML = `
            <div class="ln-top"><button type="button" class="ln-exit" data-quit><span aria-hidden="true">‹</span> На главную</button>
                <div class="ln-way">${s.title ? `<small>${esc(s.title)}</small>` : ''}<div class="ln-bar"><i style="width:${s.i / s.plan.length * 100}%"></i></div></div></div>
            <div class="ln-ask">${ask}</div>${body[type]()}
            <div class="ln-foot" id="foot">${type === 'intro' ? '<button type="button" class="ln-btn" data-next>Дальше</button>'
                : type === 'build' ? '<button type="button" class="ln-btn" data-check>Проверить</button>'
                : type === 'speak' ? '<button type="button" class="ln-btn ghost" data-reveal>Показать ответ</button>' : ''}</div>`;
        $('learnView').scrollTop = 0;
        if (type === 'build') drawTiles();
        dock();
        window.Device.follow(item, type !== 'intro');
        if (type === 'intro' || type === 'listen') voicePhrase(item, type === 'listen');
        else window.Scene.stop();
        // Голос следующего задания загружается, пока идёт это
        fetchLines([s.plan[s.i + 1]?.item]);
        window.Guide?.visit();
    }
    // Заранее загружает голос фраз вместе с переводом
    function fetchLines(items) {
        if (window.Device?.sound === false) return;
        for (const it of items.filter(Boolean)) {
            const her = it.circle === 'middle';
            preload(it.kk, her ? 'f' : 'm')?.catch(() => {});
            if (it.ru) preload(it.ru, her ? 'w' : 'r')?.catch(() => {});
        }
    }
    // Фразу всегда произносит персонаж на экране
    function voicePhrase(item, silentText, more) {
        window.Scene.speak(window.WHEELS_LIBRARY[item.theme] ? item.theme : window.currentTheme, item, { silentText, ...more });
    }
    // Любая кнопка с динамиком: фразу говорит персонаж. Перевод звучит, только если он не подсказка
    let her = false;
    function voiceButton(kk, slow) {
        const task = session && !$('learnView').hidden && session.plan[session.i];
        if (task && task.item.kk === kk) {
            const open = session.locked;
            return voicePhrase(task.item, !open && task.type === 'listen', { slow, kkOnly: !open || slow });
        }
        // Фразы не из диалогов говорят по очереди парень и девушка
        const found = bank().find(b => b.kk === kk) || { kk, ru: '', circle: 'my' };
        if (found.circle === 'my') her = !her;
        voicePhrase(found.circle === 'my' ? { ...found, circle: her ? 'middle' : 'inner' } : found, false, { slow });
    }
    // Звук прямо на экране с персонажами: выключить, включить с повтором, повторить, сказать медленнее
    const mayHear = () => session && (session.locked || ['listen', 'kk2ru'].includes(session.plan[session.i]?.type));   // иначе это был бы ответ
    function drawBar() {
        const on = window.Device?.sound !== false, bar = $('tvBar');
        $('lessonTv').classList.toggle('task', view === 'learn' && !!session);
        const key = bar.querySelector('[data-bar=sound]');
        key.setAttribute('aria-pressed', on);
        key.setAttribute('aria-label', on ? 'Выключить звук' : 'Включить звук и повторить');
        for (const k of ['again', 'slow']) bar.querySelector(`[data-bar=${k}]`).disabled = !mayHear();
    }
    function onBar(e) {
        const what = e.target.closest('button')?.dataset.bar, off = window.Device.sound === false;
        if (!what || !session) return;
        if (what === 'sound' || off) $('keySound').click();
        if (what === 'sound' && !off) window.Scene.stop();
        else if (mayHear()) voiceButton(session.plan[session.i].item.kk, what === 'slow');
        drawBar();
    }
    // На телефоне экран с персонажами переезжает к уроку и словарю
    function dock() {
        const here = narrow.matches && (view === 'dict' && phraseStage || view === 'learn' && (session || listening && listening.state !== 'end') || view === 'chat' && chatStage), screen = $('tvScreen'), home = here ? $('lessonTv') : document.querySelector('.tv');
        $('lessonTv').hidden = !here;
        if (screen.parentElement !== home) home.prepend(screen);
        $('lessonTv').classList.toggle('low', view === 'dict');
        $('lessonTv').classList.toggle('plain', view === 'learn');
        drawBar();
        if (here) window.Scene.prepare(view === 'dict' && window.WHEELS_LIBRARY[place] ? place : window.currentTheme);
    }
    // Самопроверка: показать и озвучить ответ, дальше человек честно оценивает себя
    function reveal() {
        const { item } = session.plan[session.i];
        stopMic();
        $('micBtn')?.remove();
        $('micNote').innerHTML = `<span class="ln-phrase" lang="kk">${esc(item.kk)}</span> ${sayBtn(item.kk)}`;
        $('foot').innerHTML = '<button type="button" class="ln-btn ghost" data-self="wrong">Пока не могу</button><button type="button" class="ln-btn" data-self="ok">Получилось</button>';
        window.Device.follow(item, false);
        voicePhrase(item, false, { kkOnly: true });
    }
    function drawTiles() {
        const s = session;
        $('slot').innerHTML = s.picked.map((t, i) => `<button type="button" class="ln-tile" data-unpick="${i}">${esc(s.tiles[t])}</button>`).join('');
        $('tiles').innerHTML = s.tiles.map((w, i) => `<button type="button" class="ln-tile" data-pick="${i}" ${s.picked.includes(i) ? 'disabled' : ''}>${esc(w)}</button>`).join('');
    }
    function answer(result) {
        const s = session;
        if (s.locked) return;
        s.locked = true;
        const { item, retry, type } = s.plan[s.i];
        stopMic();
        const ok = result !== 'wrong';
        s.answered++;
        if (ok) { s.right++; if (!retry) { s.xp += 2; C.addXp(progress, 2); } }
        else {
            s.mistakes.add(item.id);
            s.plan.push({ ...s.plan[s.i], retry: true });
        }
        // Уровень фразы меняется один раз за занятие: сразу при ошибке, иначе на последнем задании с ней
        const last = !s.plan.slice(s.i + 1).some(p => p.item.id === item.id);
        if (!s.graded.has(item.id) && (!ok || last)) {
            C.grade(progress, item.id, ok);
            s.graded.add(item.id);
        }
        save();
        document.querySelectorAll('.ln-opt').forEach(b => {
            b.disabled = true;
            if (b.dataset.opt === item.kk || b.dataset.opt === item.ru) b.classList.add('ok');
        });
        document.querySelectorAll('.ln-tile, #micBtn').forEach(b => { b.disabled = true; });
        drawBar();
        $('foot').className = `ln-foot ${ok ? 'ok' : 'bad'}`;
        $('foot').innerHTML = `<div role="status"><b>${ok ? 'Верно!' : 'Правильный ответ:'}</b>
            ${ok && type !== 'listen' ? '' : `<span lang="kk">${esc(item.kk)}</span> <small>${esc(item.ru)}</small>`}</div>
            <button type="button" class="ln-btn" data-next>Дальше</button>`;
        window.Sfx[ok ? 'right' : 'wrong']();
        window.Device.follow(item, false);
        $('foot').querySelector('[data-next]').focus({ preventScroll: true });
        $('foot').scrollIntoView({ block: 'nearest' });
        setTimeout(() => { if (session === s && s.locked && s.plan[s.i].item === item) voicePhrase(item); }, 550);
    }
    function check() {
        const s = session, { item } = s.plan[s.i];
        if (!s.picked.length) return;
        answer(C.norm(s.picked.map(i => s.tiles[i]).join(' ')) === C.norm(C.words(item.kk).join(' ')) ? 'ok' : 'wrong');
    }
    function finish() {
        const s = session;
        C.addXp(progress, 5);
        session = null;
        window.Scene.stop();
        window.Device.follow(null, false);
        dock();
        window.Sfx.win();
        if (s.done) return s.done(s.right, s.answered);
        save();
        $('learnView').innerHTML = `<section class="ln-result"><h2>Фразы освежили</h2>
            <p>Верных ответов: ${s.right} из ${s.answered}. Каждая фраза вернётся, когда её пора будет вспомнить.</p>
            <button type="button" class="ln-btn wide" data-home>На главную</button></section>`;
    }

    const openDevice = () => { if (narrow.matches) show('wheel'); };
    // Результат игры на аппарате
    function credit(id, ok) {
        C.grade(progress, id, ok);
        if (ok) C.addXp(progress, 2);
        save();
    }

    /* ---------- Мои фразы ---------- */
    function savePhrase(ru, kk) {
        const exists = C.findExact(bank(), ru);
        const id = exists ? exists.id : 'my:' + C.norm(ru).slice(0, 80);
        if (!exists) progress.saved[id] = { ru: ru.slice(0, 300), kk: kk.slice(0, 300), t: Date.now() };
        if (!progress.items[id]) progress.items[id] = { b: 0, n: 0, d: C.dayKey() };
        save();
    }

    /* ---------- События ---------- */
    // Выход на карту из любого занятия
    function goHome() {
        stopMic();
        endListen();
        if (window.Device?.game) window.stopMission();
        window.Scene.stop();
        hush();
        session = final = null;
        checking = false;
        window.Device.follow(null, false);
        dock();
        render();
        $('learnView').scrollTop = 0;
    }
    function onClick(e) {
        const b = e.target.closest('button, [data-open]');
        if (!b) return;
        const d = b.dataset;
        if ('say' in d) return voiceButton(d.say);
        if ('slow' in d) return voiceButton(d.slow, true);
        if ('checkSets' in d) { checking = true; show('learn'); $('learnView').scrollTop = 0; return; }
        if (d.group || d.level) { checking = false; final = null; openTheme = null; chooseGroup(d.group || levelGroup(Number(d.level)), b.classList.contains('ln-choice')); render(); $('learnView').scrollTop = 0; return; }
        if (d.listen) { endListen(); startListen(d.listen); $('learnView').scrollTop = 0; return; }
        if ('listenPause' in d) { if (listening.state === 'pause') return playListen(); return window.Scene.stop(); }
        if ('listenNext' in d) { const l = listening; l.state = 'skip'; window.Scene.stop(); l.n = (l.n + 1) % 6; return playListen(); }
        if ('listenEnd' in d) { endListen(); render(); $('learnView').scrollTop = 0; return; }
        if ('final' in d) return openFinal();
        if ('finalGo' in d) return final ? playFinal() : render();
        if (final && d.open) return;
        if ('diploma' in d) return window.Diploma.save($('learnView').querySelector('canvas'));
        if ('tour' in d) { $('learnView').scrollTop = 0; return window.Guide.start(document.querySelector('.ln-welcome') ? 'hello' : 'learn'); }
        if (d.stage && tour && b.classList.contains('ln-start')) return startTour(d.theme);
        if (d.stage) return startStage(d.theme, Number(d.stage));
        if (d.step) { openStep = openStep === d.step || openStep === null && e.target.closest('[aria-expanded=true]') ? '' : d.step; const top = $('learnView').scrollTop; render(); $('learnView').scrollTop = top; return; }
        if (d.open) { openTheme = d.open; openStep = null; render(); $('learnView').scrollTop = 0; return; }
        if ('abort' in d) { final = null; if (window.Device?.game) window.stopMission(); window.Scene.stop(); return render(); }
        if ('review' in d) return start(C.reviewPlan(progress, C.due(progress, bank()).slice(0, 15)));
        if (d.goal) { progress.goal = Number(d.goal); save(); return render(); }
        if (d.talk) return playTalk(d.talk);
        if ('find' in d) { stopTalk(); finding = true; renderDict(); return $('dictSearch').focus(); }
        if ('findOff' in d) { stopTalk(); finding = false; query = ''; phraseStage = false; dock(); renderDict(); $('learnView').scrollTop = 0; return; }
        if (d.place) { place = d.place; query = ''; finding = false; renderDict(); $('learnView').scrollTop = 0; return; }
        if ('places' in d) { stopTalk(); place = query = ''; finding = false; phraseStage = false; dock(); renderDict(); $('learnView').scrollTop = 0; return; }
        if (d.learn) { const n = d.learn.lastIndexOf(':'); for (const c of ['outer', 'middle', 'inner']) progress.items[`${d.learn.slice(0, n)}:${c}:${d.learn.slice(n + 1)}`] ||= { b: 0, n: 0, d: C.dayKey() }; save(); return renderDictList(); }
        if ('onwheels' in d) { const id = place; window.loadTheme(id); openTheme = id; return show(narrow.matches ? 'wheel' : 'learn'); }
        if ('askai' in d) { const text = query; show('chat'); $('userInput').value = text; $('userInput').focus(); return; }
        if (d.del) { progress.saved[d.del] = { del: 1, t: Date.now() }; delete progress.items[d.del]; save(); return renderDictList(); }
        if ('home' in d) { openTheme = null; return render(); }
        if (!session) return;
        if ('quit' in d) return goHome();
        if ('next' in d) { session.i++; return step(); }
        if ('check' in d) return check();
        if ('mic' in d) return listenMic();
        if ('reveal' in d) return reveal();
        if (d.self) return answer(d.self);
        if ('opt' in d) {
            const { type, item } = session.plan[session.i];
            const ok = d.opt === (type === 'ru2kk' ? item.kk : item.ru);
            if (!ok) b.classList.add('bad');
            return answer(ok ? 'ok' : 'wrong');
        }
        if (d.pick) { session.picked.push(Number(d.pick)); return drawTiles(); }
        if (d.unpick) { session.picked.splice(Number(d.unpick), 1); return drawTiles(); }
    }

    // Ученик пришёл по ссылке учителя: сразу показываем этот урок
    async function openLink() {
        const id = new URLSearchParams(location.search).get('lesson');
        if (!id) return;
        $('learnView').innerHTML = '<p class="ln-note" role="status">Открываем урок вашего учителя...</p>';
        try {
            const theme = await window.Sets.openClass(id);
            history.replaceState(null, '', '/');
            group = 'class';
            localStorage.setItem('tn_group', group);
            openTheme = theme;
            session = null;
            show('learn');
        } catch (e) {
            $('learnView').innerHTML = `<section class="ln-result"><h2>Урок не открылся</h2><p>${esc(e.message)}</p><a class="ln-btn wide" href="${esc(location.href)}">Попробовать ещё раз</a><a class="ln-btn ghost wide" href="/">На главную</a></section>`;
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        $('learnView').addEventListener('click', onClick);
        $('tvBar').addEventListener('click', onBar);
        document.querySelectorAll('.ln-tab').forEach(t => t.addEventListener('click', () => t.dataset.view === 'learn' && view === 'learn' ? goHome() : show(t.dataset.view)));
        // Вход к малышам: зверёк здоровается и сразу открывается раздел
        document.addEventListener('click', e => {
            const door = e.target.closest('a[href="/deti?go"]');
            if (!door || e.ctrlKey || e.metaKey) return;
            e.preventDefault();
            hush();
            door.classList.add('hi');
            let gone = false;
            const leave = () => { if (!gone) { gone = true; location.href = door.href; } };
            setTimeout(leave, 1300);
            fetch(`audio/deti/${C.audioName('Сәлем!', 'f')}.mp3`).then(r => r.blob()).then(b => window.Sound.play(b, { onEnd: leave })).catch(() => {});
        });
        window.addEventListener('pageshow', () => document.querySelectorAll('.hi').forEach(d => d.classList.remove('hi')));
        document.querySelector('.chat-header h1').addEventListener('click', () => { show('learn'); goHome(); });
        document.addEventListener('visibilitychange', () => { if (document.hidden && saveTimer) push(); });
        placeSets();
        window.Sets.placeClass();
        show('learn');
        openLink();
        window.Sets.load();
        narrow.addEventListener('change', () => { dock(); if (view === 'wheel' && !narrow.matches) show('learn'); });
        // Вызовы Supabase нельзя делать прямо внутри onAuthStateChange: клиент может зависнуть
        window.supabaseClient?.auth.onAuthStateChange((_event, s) => setTimeout(() => setUser(s?.user?.id || null), 0));
    });

    return {
        set tour(on) { tour = on; },
        show, pickTheme, nextTheme, titleOf, openTheme: openThemeOnRoute, savePhrase, push, saveSet, removeSet, preload, get sets() { return liveSets(); },
        openSet(id) { session = null; checking = false; group = 'own'; localStorage.setItem('tn_group', group); openTheme = id; window.loadTheme(id); show('learn'); },
        // На телефоне экран с персонажами встаёт над перепиской
        stageInChat() { chatStage = true; dock(); }, openDevice, credit, hush, say, canSay, get inLesson() { return !!session; },
        // Касание экрана во время урока повторяет фразу
        replay() {
            if (!session || $('learnView').hidden) return false;
            const { type, item } = session.plan[session.i];
            if (session.locked || ['listen', 'kk2ru'].includes(type)) voiceButton(item.kk);   // в остальных заданиях это был бы ответ
            return true;
        },
        refresh: () => { if (!session && !window.Device?.game && !window.Scene.busy) render(); },
        find: text => C.findExact([...bank(), ...C.BASICS], text),
        similar: text => C.findSimilar(bank(), text)
    };
})();
