// js/learn.js — уроки, повторение, словарь и прогресс.
// Работает без ИИ: все упражнения строятся из фраз WHEELS_LIBRARY.

const LearnCore = (() => {
    // Через сколько дней повторять фразу на каждом уровне
    const INTERVALS = [0, 1, 2, 4, 9, 21, 45];
    const LEARNED_BOX = 4;
    const CIRCLES = ['outer', 'middle', 'inner'];
    const CIRCLE_RU = { outer: 'Вопрос', middle: 'Ответ', inner: 'Реакция' };
    const LESSONS_PER_THEME = 3;

    const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е')
        .replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();

    // Сравнение без казахских букв: «калай» и «қалай» считаем опечаткой, а не ошибкой
    const KK = { ә: 'а', ғ: 'г', қ: 'к', ң: 'н', ө: 'о', ұ: 'у', ү: 'у', һ: 'х', і: 'и' };
    const plain = s => norm(s).replace(/[әғқңөұүһі]/g, c => KK[c]);

    function checkTyped(input, answer) {
        if (norm(input) === norm(answer)) return 'ok';
        if (norm(input) && plain(input) === plain(answer)) return 'almost';
        return 'wrong';
    }

    function dayKey(date = new Date()) {
        const p = n => String(n).padStart(2, '0');
        return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
    }
    function addDays(key, n) {
        const [y, m, d] = key.split('-').map(Number);
        return dayKey(new Date(y, m - 1, d + n));
    }

    const empty = () => ({ v: 1, items: {}, lessons: {}, days: {}, saved: {}, goal: 30 });
    const isEmpty = p => !Object.keys(p.items).length && !Object.keys(p.days).length && !Object.keys(p.saved).length;

    function sanitize(raw) {
        const p = empty();
        if (raw && typeof raw === 'object') {
            for (const k of ['items', 'lessons', 'days', 'saved']) {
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
        out.lessons = { ...r.lessons, ...out.lessons };
        out.days = { ...out.days };
        for (const [d, xp] of Object.entries(r.days)) out.days[d] = Math.max(out.days[d] || 0, xp);
        out.saved = { ...out.saved };
        for (const [id, s] of Object.entries(r.saved)) {
            const mine = out.saved[id];
            if (!mine || (s.t || 0) > (mine.t || 0)) out.saved[id] = s;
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

    function lessonPlan(items) {
        const plan = [];
        for (let i = 0; i < items.length; i += 3) {
            const part = items.slice(i, i + 3);
            part.forEach(item => plan.push({ type: 'intro', item }));
            shuffle(part).forEach(item => plan.push({ type: 'kk2ru', item }));
            shuffle(part).forEach(item => plan.push({ type: 'ru2kk', item }));
        }
        shuffle(items).forEach(item => plan.push({ type: produce(item), item }));
        return plan;
    }

    function reviewPlan(p, items) {
        return items.map(item => {
            const b = p.items[item.id]?.b || 0;
            return { type: b >= 3 ? 'type' : b === 2 ? produce(item) : 'kk2ru', item };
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

    return { INTERVALS, LEARNED_BOX, CIRCLE_RU, LESSONS_PER_THEME, norm, checkTyped, dayKey, addDays, empty, isEmpty,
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

    function save() {
        try { localStorage.setItem(storageKey(uid), JSON.stringify(progress)); } catch (e) { console.warn('Прогресс не сохранён:', e); }
        renderHeader();
        if (uid) { clearTimeout(saveTimer); saveTimer = setTimeout(push, 2500); }
    }
    async function push() {
        clearTimeout(saveTimer); saveTimer = null;
        if (!uid || !window.supabaseClient) return;
        const { error } = await window.supabaseClient.from('learning_progress')
            .upsert({ user_id: uid, data: progress, updated_at: new Date().toISOString() });
        syncFailed = !!error;
        if (error) console.warn('Прогресс сохранён только на этом устройстве:', error.message);
    }
    async function setUser(id) {
        if (id === uid) return;
        uid = id;
        let next = read(id);
        if (id) {
            const { data, error } = await window.supabaseClient.from('learning_progress').select('data').eq('user_id', id).maybeSingle();
            if (uid !== id) return;
            syncFailed = !!error;
            if (data) next = C.merge(next, data.data);
            const guest = read(null);
            if (!error && C.isEmpty(next) && !C.isEmpty(guest)) {
                next = guest;
                localStorage.removeItem(storageKey(null));
            }
        }
        progress = next;
        save();
        if (!session) render();
    }

    /* ---------- Данные ---------- */
    const bank = () => C.buildBank(window.WHEELS_LIBRARY, progress.saved);
    const BASICS = [
        { ru: 'Привет', kk: 'Сәлем' }, { ru: 'Здравствуйте', kk: 'Сәлеметсіз бе' }, { ru: 'Как дела', kk: 'Қалыңыз қалай' },
        { ru: 'Спасибо', kk: 'Рахмет' }, { ru: 'До свидания', kk: 'Сау болыңыз' }
    ];
    const GROUPS = [
        ['stud', '🎓 Студентам'], ['prof', '👩‍🏫 Педагогам'], ['spec', '🏛 Госслужащим'], ['custom', '✍️ От пользователей']
    ];
    let view = 'learn', group = localStorage.getItem('tn_group') || 'stud', openTheme = null, query = '', session = null;

    /* ---------- Озвучка: только если на устройстве есть казахский голос ---------- */
    let voice = null;
    function pickVoice() {
        if (!('speechSynthesis' in window)) return;
        const found = speechSynthesis.getVoices().find(v => /^kk/i.test(v.lang)) || null;
        if (!!found !== !!voice) { voice = found; document.body.classList.toggle('has-voice', !!voice); }
    }
    if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.addEventListener?.('voiceschanged', pickVoice); }
    function speak(text) {
        if (!voice) return;
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.voice = voice; u.lang = voice.lang; u.rate = 0.9;
        speechSynthesis.speak(u);
    }
    const sayBtn = kk => `<button type="button" class="ln-say" data-say="${esc(kk)}" aria-label="Прослушать">🔊</button>`;

    /* ---------- Шапка и вкладки ---------- */
    function renderHeader() {
        const today = progress.days[C.dayKey()] || 0;
        const el = $('learnBadges');
        if (el) el.innerHTML = `<span title="Дней подряд">🔥 ${C.streak(progress)}</span><span title="Очки за сегодня и дневная цель">⭐ ${today}/${progress.goal}</span>`;
        const n = C.due(progress, bank()).length;
        const tab = $('reviewCount');
        if (tab) { tab.textContent = n > 99 ? '99+' : n; tab.hidden = !n; }
    }
    function show(name) {
        view = name;
        document.querySelectorAll('.ln-tab').forEach(t => {
            const on = t.dataset.view === name;
            t.classList.toggle('active', on);
            t.setAttribute('aria-selected', on);
        });
        $('chatView').hidden = name !== 'chat';
        $('learnView').hidden = name === 'chat';
        if (name !== 'chat') { session = null; render(); }
        $('learnView').scrollTop = 0;
    }
    function render() {
        renderHeader();
        if (view === 'chat') return;
        ({ learn: renderCourse, review: renderReview, dict: renderDict, stats: renderStats })[view]();
    }

    /* ---------- Курс ---------- */
    function renderCourse() {
        const lib = window.WHEELS_LIBRARY || {};
        if (openTheme && lib[openTheme]) return renderTheme(openTheme);
        const all = Object.entries(lib);
        const hasCustom = all.some(([id]) => id.startsWith('custom_'));
        if (group === 'custom' && !hasCustom) group = 'stud';
        const themes = all.filter(([id]) => id.startsWith(group + '_'));
        $('learnView').innerHTML = `
            <div class="ln-chips" role="group" aria-label="Для кого темы">${GROUPS.filter(g => g[0] !== 'custom' || hasCustom)
                .map(([id, name]) => `<button type="button" class="ln-chip ${id === group ? 'active' : ''}" data-group="${id}">${name}</button>`).join('')}</div>
            <div class="ln-grid">${themes.map(([id, t]) => {
                const done = [0, 1, 2].filter(i => progress.lessons[`${id}:${i}`]).length;
                return `<button type="button" class="ln-theme ${done === 3 ? 'done' : ''}" data-theme="${esc(id)}">
                    <b>${esc(t.titleRu || id)}</b>
                    <span class="ln-dots" aria-label="Пройдено уроков: ${done} из 3">${[0, 1, 2].map(i => `<i class="${i < done ? 'on' : ''}"></i>`).join('')}</span>
                </button>`;
            }).join('')}</div>`;
    }
    function renderTheme(id) {
        const t = window.WHEELS_LIBRARY[id], b = bank();
        $('learnView').innerHTML = `
            <button type="button" class="ln-link" data-back>← Все темы</button>
            <h2 class="ln-h">${esc(t.titleRu || id)}</h2>
            <div class="ln-lessons">${[0, 1, 2].map(i => {
                const items = C.lessonItems(b, id, i);
                if (!items.length) return '';
                const done = progress.lessons[`${id}:${i}`];
                return `<button type="button" class="ln-lesson ${done ? 'done' : ''}" data-lesson="${i}">
                    <span class="ln-num">${done ? '✓' : i + 1}</span>
                    <span><b>${esc(items[0].kk)}</b><small>${esc(items[0].ru)} · ${items.length} ${plural(items.length, 'фраза', 'фразы', 'фраз')}</small></span>
                </button>`;
            }).join('')}</div>
            <button type="button" class="ln-btn ghost" data-wheel="${esc(id)}">🎡 Открыть на колесе</button>`;
    }

    /* ---------- Повторение ---------- */
    function renderReview() {
        const list = C.due(progress, bank());
        const planned = Object.values(progress.items).map(i => i.d).filter(d => d > C.dayKey()).sort();
        $('learnView').innerHTML = list.length ? `
            <div class="ln-empty"><div class="ln-big">🔁</div>
                <h2 class="ln-h">${list.length} ${plural(list.length, 'фраза ждёт', 'фразы ждут', 'фраз ждут')} повторения</h2>
                <p>Фразы возвращаются через 1, 2, 4, 9, 21 и 45 дней, чтобы закрепиться надолго.</p>
                <button type="button" class="ln-btn" data-review>Повторить ${Math.min(list.length, 15)}</button></div>`
            : `<div class="ln-empty"><div class="ln-big">${planned.length ? '✅' : '🌱'}</div>
                <h2 class="ln-h">${planned.length ? 'На сегодня всё повторено' : 'Пока нечего повторять'}</h2>
                <p>${planned.length ? `Следующее повторение: ${planned[0].split('-').reverse().slice(0, 2).join('.')}.` : 'Пройдите первый урок, и его фразы появятся здесь.'}</p>
                <button type="button" class="ln-btn" data-go="learn">К урокам</button></div>`;
    }

    /* ---------- Словарь ---------- */
    function renderDict() {
        $('learnView').innerHTML = `
            <input type="search" id="dictSearch" class="ln-search" placeholder="Поиск по-русски или по-казахски" aria-label="Поиск по словарю" value="${esc(query)}">
            <div id="dictList"></div>`;
        $('dictSearch').addEventListener('input', e => { query = e.target.value; renderDictList(); });
        renderDictList();
    }
    function renderDictList() {
        const q = C.norm(query);
        const found = bank().filter(b => q ? C.norm(b.ru).includes(q) || C.norm(b.kk).includes(q) || C.norm(b.title).includes(q)
            : b.theme === 'my');
        const shown = found.slice(0, 60);
        $('dictList').innerHTML = `
            <p class="ln-note">${q ? `Найдено: ${found.length}${found.length > 60 ? ', показаны первые 60' : ''}`
                : shown.length ? 'Мои фразы' : `В словаре ${bank().length} фраз. Введите слово для поиска. Переводы из чата можно сохранить сюда кнопкой «В мои фразы».`}</p>
            ${shown.map(b => `<div class="ln-row"><div><b lang="kk">${esc(b.kk)}</b><span>${esc(b.ru)}</span><small>${esc(b.title)}</small></div>
                ${sayBtn(b.kk)}
                ${b.theme === 'my' ? `<button type="button" class="ln-icon" data-del="${esc(b.id)}" aria-label="Удалить из моих фраз">✕</button>`
                    : progress.items[b.id] ? '<span class="ln-tag">учу</span>'
                    : `<button type="button" class="ln-icon" data-add="${esc(b.id)}" aria-label="Добавить в повторение">＋</button>`}</div>`).join('')}`;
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
        $('learnView').innerHTML = `
            <div class="ln-cards">
                <div><b>${streak}</b><span>${plural(streak, 'день', 'дня', 'дней')} подряд</span></div>
                <div><b>${C.totalXp(progress)}</b><span>очков всего</span></div>
                <div><b>${lessons}</b><span>${plural(lessons, 'урок пройден', 'урока пройдено', 'уроков пройдено')}</span></div>
                <div><b>${learned} / ${items.length}</b><span>выучено из начатых</span></div>
            </div>
            <h3 class="ln-h">Последние 7 дней</h3>
            <div class="ln-week">${week.map(d => {
                const xp = progress.days[d] || 0, [y, m, dd] = d.split('-').map(Number);
                return `<div><em>${xp || ''}</em><i class="${xp >= progress.goal ? 'goal' : ''}" style="height:${Math.round(xp / max * 90)}px"></i><span>${names[new Date(y, m - 1, dd).getDay()]}</span></div>`;
            }).join('')}</div>
            <h3 class="ln-h">Цель на день</h3>
            <div class="ln-chips">${[20, 30, 50, 100].map(g => `<button type="button" class="ln-chip ${g === progress.goal ? 'active' : ''}" data-goal="${g}">${g} очков</button>`).join('')}</div>
            <p class="ln-note">${!uid ? 'Прогресс хранится в этом браузере. Войдите через Google, чтобы он сохранялся в аккаунте.'
                : syncFailed ? 'Прогресс сохранён на этом устройстве, но пока не в аккаунте: нет связи с базой.' : 'Прогресс сохраняется в вашем аккаунте.'}</p>`;
    }

    /* ---------- Прохождение урока и повторения ---------- */
    function start(plan, done) {
        if (!plan.length) return;
        session = { plan, i: 0, total: plan.length, xp: 0, right: 0, answered: 0, mistakes: new Set(), graded: new Set(), bank: bank(), done };
        step();
    }
    function step() {
        const s = session;
        if (s.i >= s.plan.length) return finish();
        const { type, item } = s.plan[s.i];
        s.locked = type !== 'intro' ? false : true;
        s.picked = [];
        const ask = { kk2ru: 'Что это значит?', ru2kk: 'Как сказать по-казахски?', build: 'Соберите фразу', type: 'Напишите по-казахски', intro: C.CIRCLE_RU[item.circle] || 'Фраза' }[type];
        const body = {
            intro: () => `<div class="ln-phrase" lang="kk">${esc(item.kk)} ${sayBtn(item.kk)}</div><div class="ln-sub">${esc(item.ru)}</div>`,
            kk2ru: () => `<div class="ln-phrase" lang="kk">${esc(item.kk)} ${sayBtn(item.kk)}</div>${opts('ru')}`,
            ru2kk: () => `<div class="ln-phrase">${esc(item.ru)}</div>${opts('kk')}`,
            build: () => { s.tiles = C.tiles(item, s.bank); return `<div class="ln-phrase">${esc(item.ru)}</div><div class="ln-slot" id="slot" aria-live="polite"></div><div class="ln-tiles" id="tiles"></div>`; },
            type: () => `<div class="ln-phrase">${esc(item.ru)}</div><input id="typed" class="ln-search" lang="kk" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Ваш ответ">
                <div class="ln-keys">${[...'әғқңөұүһі'].map(k => `<button type="button" data-key="${k}">${k}</button>`).join('')}</div>`
        };
        function opts(side) {
            return `<div class="ln-opts">${C.options(item, s.bank, side).map(o => `<button type="button" class="ln-opt" data-opt="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
        }
        $('learnView').innerHTML = `
            <div class="ln-top"><button type="button" class="ln-icon" data-quit aria-label="Закрыть">✕</button>
                <div class="ln-bar"><i style="width:${s.i / s.plan.length * 100}%"></i></div></div>
            <div class="ln-ask">${ask}</div>${body[type]()}
            <div class="ln-foot" id="foot">${type === 'intro' ? '<button type="button" class="ln-btn" data-next>Дальше</button>'
                : type === 'build' || type === 'type' ? '<button type="button" class="ln-btn" data-check>Проверить</button>' : ''}</div>`;
        $('learnView').scrollTop = 0;
        if (type === 'build') drawTiles();
        if (type === 'type') $('typed').focus();
        if (type === 'intro') speak(item.kk);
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
        const { item, retry } = s.plan[s.i];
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
        document.querySelectorAll('.ln-tile, .ln-keys button, #typed').forEach(b => { b.disabled = true; });
        $('foot').className = `ln-foot ${ok ? 'ok' : 'bad'}`;
        $('foot').innerHTML = `<div role="status"><b>${result === 'almost' ? 'Почти! Обратите внимание на казахские буквы' : ok ? 'Верно!' : 'Правильный ответ:'}</b>
            ${result === 'ok' ? '' : `<span lang="kk">${esc(item.kk)}</span> <small>${esc(item.ru)}</small>`}</div>
            <button type="button" class="ln-btn" data-next>Дальше</button>`;
        $('foot').querySelector('[data-next]').focus({ preventScroll: true });
        $('foot').scrollIntoView({ block: 'nearest' });
        speak(item.kk);
    }
    function check() {
        const s = session, { type, item } = s.plan[s.i];
        if (type === 'type') {
            if (!$('typed').value.trim()) return $('typed').focus();
            return answer(C.checkTyped($('typed').value, item.kk));
        }
        if (!s.picked.length) return;
        answer(C.norm(s.picked.map(i => s.tiles[i]).join(' ')) === C.norm(C.words(item.kk).join(' ')) ? 'ok' : 'wrong');
    }
    function finish() {
        const s = session;
        if (s.done) s.done();
        C.addXp(progress, 5);
        s.xp += 5;
        save();
        session = null;
        $('learnView').innerHTML = `<div class="ln-empty"><div class="ln-big">🎉</div><h2 class="ln-h">Жарайсыз! Молодец!</h2>
            <p>+${s.xp} очков · верных ответов ${Math.round(s.right / Math.max(1, s.answered) * 100)}%${s.mistakes.size ? `<br>Фразы с ошибками уже ждут на вкладке «Повторение»: ${s.mistakes.size}` : ''}</p>
            <button type="button" class="ln-btn" data-home>Продолжить</button></div>`;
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
    function onClick(e) {
        const b = e.target.closest('button');
        if (!b) return;
        const d = b.dataset;
        if ('say' in d) return speak(d.say);
        if (d.group) { group = d.group; localStorage.setItem('tn_group', group); return render(); }
        if (d.theme) { openTheme = d.theme; render(); $('learnView').scrollTop = 0; return; }
        if ('back' in d) { openTheme = null; return render(); }
        if (d.lesson) {
            const theme = openTheme, n = d.lesson;
            return start(C.lessonPlan(C.lessonItems(bank(), theme, Number(n))), () => { progress.lessons[`${theme}:${n}`] = 1; });
        }
        if (d.wheel) {
            window.loadTheme(d.wheel);
            if (getComputedStyle($('sidebarRight')).position === 'fixed') window.openRightMenu();
            return;
        }
        if ('review' in d) return start(C.reviewPlan(progress, C.due(progress, bank()).slice(0, 15)));
        if (d.go) return show(d.go);
        if (d.goal) { progress.goal = Number(d.goal); save(); return render(); }
        if (d.add) { progress.items[d.add] = { b: 0, n: 0, d: C.dayKey() }; save(); return renderDictList(); }
        if (d.del) { progress.saved[d.del] = { del: 1, t: Date.now() }; delete progress.items[d.del]; save(); return renderDictList(); }
        if ('home' in d) return render();
        if (!session) return;
        if ('quit' in d) { session = null; return render(); }
        if ('next' in d) { session.i++; return step(); }
        if ('check' in d) return check();
        if ('opt' in d) {
            const { type, item } = session.plan[session.i];
            const ok = d.opt === (type === 'kk2ru' ? item.ru : item.kk);
            if (!ok) b.classList.add('bad');
            return answer(ok ? 'ok' : 'wrong');
        }
        if (d.pick) { session.picked.push(Number(d.pick)); return drawTiles(); }
        if (d.unpick) { session.picked.splice(Number(d.unpick), 1); return drawTiles(); }
        if (d.key) {
            const t = $('typed');
            t.setRangeText(d.key, t.selectionStart, t.selectionEnd, 'end');
            t.focus();
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        $('learnView').addEventListener('click', onClick);
        $('learnView').addEventListener('keydown', e => {
            if (e.key === 'Enter' && e.target.id === 'typed') { e.preventDefault(); check(); }
        });
        document.querySelectorAll('.ln-tab').forEach(t => t.addEventListener('click', () => show(t.dataset.view)));
        document.addEventListener('visibilitychange', () => { if (document.hidden && saveTimer) push(); });
        show('learn');
        // Вызовы Supabase нельзя делать прямо внутри onAuthStateChange: клиент может зависнуть
        window.supabaseClient?.auth.onAuthStateChange((_event, s) => setTimeout(() => setUser(s?.user?.id || null), 0));
    });

    return {
        show, savePhrase, push,
        refresh: () => { if (!session) render(); },
        find: text => C.findExact([...bank(), ...BASICS], text),
        similar: text => C.findSimilar(bank(), text)
    };
})();
