// Игра для класса «Верните эфир»: правила, баллы и общие части страниц ученика (igra.html) и учителя (uchitel.html).
// 18 реплик темы = 18 заданий. Отметка на каждую реплику: 2 с первой попытки, 1 со второй, 0 не вышло, - ещё не было.
const KlassCore = (() => {
    const EMPTY = '-'.repeat(18), MAX = 180;
    const ROUNDS = [
        { ring: 'outer', name: 'Настройте звук', about: 'Послушайте вопрос и выберите, что он значит.' },
        { ring: 'middle', name: 'Соберите разговор', about: 'Вас спрашивают. Крутите колесо и найдите подходящий ответ.' },
        { ring: 'inner', name: 'Прямой эфир', about: 'Прочитайте, что нужно сказать, и найдите это на слух.' }
    ];
    // Что парень говорит классу с доски; part: какой шаг при этом подсвечен
    const RULES = [
        { text: 'В телевизоре пропали звук и картинка. Вернуть их можно только всем вместе.', part: -1 },
        { text: 'Сначала послушайте вопрос и выберите, что он значит.', part: 0 },
        { text: 'Потом вас спрошу я. Крутите колесо и найдите подходящий ответ.', part: 1 },
        { text: 'В конце найдите нужную фразу на слух.', part: 2 },
        { text: 'Каждый верный ответ убирает помехи. Начинайте!', part: -1 }
    ];
    const done = m => [...m].filter(c => c !== '-').length;
    const right = m => [...m].filter(c => c === '2').length;
    // Вторая попытка даёт половину: ошибиться не страшно, но слушать с первого раза выгоднее
    const points = m => [...m].reduce((n, c) => n + (c === '2' ? 10 : c === '1' ? 5 : 0), 0);
    const percent = m => Math.round(points(m) / MAX * 100);
    // Предлагаемая оценка, решает учитель
    function grade(pct, scale = 5) {
        if (scale === 100) return pct;
        if (scale === 10) return Math.max(1, Math.round(pct / 10));
        return pct >= 90 ? 5 : pct >= 70 ? 4 : pct >= 50 ? 3 : 2;
    }
    const mark = (m, i, c) => m[i] === '-' ? m.slice(0, i) + c + m.slice(i + 1) : m;

    // У соседей по парте порядок заданий разный, а после обновления страницы у каждого остаётся свой
    function random(seed) {
        let h = 0x811c9dc5;
        for (const c of String(seed)) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0;
        return () => {
            h = h + 0x6d2b79f5 >>> 0;
            let t = Math.imul(h ^ h >>> 15, 1 | h);
            t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }
    function shuffle(list, rnd) {
        const a = [...list];
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        return a;
    }
    // Задания по порядку: i это номер реплики 0..17, options номера реплик в том же кольце
    function plan(phrases, seed) {
        const rnd = random(seed), text = (r, i, k) => phrases[r * 6 + i][k].toLowerCase().trim();
        return ROUNDS.flatMap((_, r) => shuffle([0, 1, 2, 3, 4, 5], rnd).map(i => {
            if (r === 1) return { round: r, n: i, i: 6 + i, options: shuffle([6, 7, 8, 9, 10, 11], rnd) };
            const others = shuffle([0, 1, 2, 3, 4, 5].filter(x => x !== i && text(r, x, 1) !== text(r, i, 1) && text(r, x, 0) !== text(r, i, 0)), rnd).slice(0, 2);
            return { round: r, n: i, i: r * 6 + i, options: shuffle([i, ...others], rnd).map(x => r * 6 + x) };
        }));
    }
    // Какие реплики классу дались труднее всего: доля потерянных баллов
    function hardest(all, phrases, count = 3) {
        return phrases.map(([kk, ru], i) => {
            const seen = all.map(m => m[i]).filter(c => c !== '-');
            return { kk, ru, lost: seen.length ? seen.reduce((n, c) => n + 2 - Number(c), 0) / seen.length / 2 : 0, seen: seen.length, missed: seen.filter(c => c !== '2').length };
        }).filter(x => x.missed && x.lost >= 0.2).sort((a, b) => b.lost - a.lost).slice(0, count);
    }
    const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
    function audioName(text, voice) {   // как в js/learn.js
        let h = 0x811c9dc5;
        for (const c of norm(text)) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0;
        return voice + h.toString(16).padStart(8, '0');
    }
    return { EMPTY, MAX, ROUNDS, RULES, done, right, points, percent, grade, mark, plan, hardest, audioName };
})();

if (typeof module !== 'undefined') module.exports = KlassCore;
else window.Klass = (() => {
    const C = KlassCore, esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
    const TITLES = { spec_telefon_grazhdanin: 'Звонок гражданина', spec_telefon_kollegi: 'Звонок коллеге' };
    const titleOf = id => TITLES[id] || String(window.WHEELS_LIBRARY?.[id]?.titleRu || id).split(' / ')[0].trim();
    const phrasesOf = id => ['outer', 'middle', 'inner'].flatMap(r => window.WHEELS_LIBRARY[id][r].map(x => [x.kk, x.ru]));
    const script = src => new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src, onload: ok, onerror: () => no(new Error('Не загрузилось, проверьте интернет')) })));
    let library = null;
    const loadLibrary = () => library ||= script('/js/wheels_library.js').catch(e => { library = null; throw e; });

    async function api(path, body, token) {
        const r = await fetch(path, {
            method: body ? 'POST' : 'GET', headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { 'Content-Type': 'application/json' }) },
            ...(body && { body: JSON.stringify(body) })
        });
        const answer = await r.json().catch(() => ({}));
        if (!r.ok) throw Object.assign(new Error(answer.error || 'Не получилось. Попробуйте позже'), { status: r.status });
        return answer;
    }

    /* ---------- Голос: готовая запись, а для своих уроков озвучивает сервер ---------- */
    const recorded = fetch('/audio/index.json').then(r => r.json()).then(l => new Set(l)).catch(() => new Set());
    const sounds = new Map();
    function preload(text, voice) {
        const key = voice + text;
        if (!sounds.has(key)) sounds.set(key, (async () => {
            const list = await recorded, other = { m: 'f', f: 'm', r: 'w', w: 'r' }[voice];
            const name = [voice, other].map(v => C.audioName(text, v)).find(n => list.has(n));
            window.Sound.loading++;
            try {
                const r = await fetch(name ? `/audio/${name}.mp3` : `/api/voice?v=${voice}${/[rw]/.test(voice) ? '&n=2' : ''}&t=${encodeURIComponent(text)}`, { priority: 'high' });
                if (!r.ok) throw new Error(`Голос: ${r.status}`);
                const blob = await r.blob();
                return { name, blob, levels: name ? null : await window.Talker.measure(blob) };
            } finally { window.Sound.loading--; }
        })().catch(e => { sounds.delete(key); throw e; }));
        return sounds.get(key);
    }
    // Слова, губы и голос начинаются вместе. Обещание выполняется, когда фраза договорена или прервана
    let turn = 0, player = null;
    function hush() { turn++; player?.stop(); player = null; for (const a of Object.values(actors)) a.hush(); }
    const actors = {};
    async function say(text, voice, { who = /[fw]/.test(voice) ? 'far' : 'near', onStart } = {}) {
        hush();
        const id = turn;
        try {
            const { name, blob, levels } = await preload(text, voice);
            if (id !== turn) return false;
            await new Promise((ok, no) => {
                window.Sound.play(blob, { onEnd: ok, alive: () => id === turn }).then(p => {
                    if (!p) return ok();
                    player = p;
                    onStart?.();
                    look(who);
                    actors[who]?.speak(text, 0, { name, levels, player: p });
                }, no);
            });
        } catch (e) {
            console.warn('Голос:', e.message);
            if (id !== turn) return false;
            onStart?.();
            look(who);
            actors[who]?.speak(text, 1.6);
            await wait(1800);
        }
        if (id !== turn) return false;
        actors[who]?.hush();
        return true;
    }
    const wait = ms => new Promise(r => setTimeout(r, ms));

    /* ---------- Телевизор ---------- */
    let tv = null, noise = 0, snowTimer = 0;
    // Помехи закрывают картинку, пока класс не вернул реплики
    function snow() {
        const c = tv?.querySelector('.kl-snow');
        if (!c) return;
        c.style.opacity = noise;
        if (noise <= 0 || document.hidden) return;
        const g = c.getContext('2d'), img = g.createImageData(c.width, c.height), d = new Uint32Array(img.data.buffer);
        for (let i = 0; i < d.length; i++) { const v = Math.random() * 200 | 0; d[i] = 0xff000000 | v << 16 | v << 8 | v; }
        g.putImageData(img, 0, 0);
    }
    function makeTv(box, title, theme) {
        tv = box;
        const place = window.Places.of(theme, title), [near, far, up] = window.Places.VIEWS[place];
        const side = (cls, at) => `<div class="kl-${cls}"><img src="/scene/bg_${place}.webp" alt="" style="top:${-up * 100}%;object-position:${Math.min(100, Math.max(0, (at - .1) / .8 * 100))}% 50%"></div>`;
        box.innerHTML = `<div class="kl-split">${side('near', near)}${side('far', far)}<canvas class="kl-snow" width="160" height="90" aria-hidden="true"></canvas></div><div class="kl-sub" aria-live="polite"><b lang="kk"></b><span></span></div>`;
        for (const [who, name] of [['near', 'guy'], ['far', 'girl']]) {
            actors[who] = window.Talker.create(name);
            box.querySelector(`.kl-${who}`).append(actors[who].canvas);
            actors[who].load();
            actors[who].live(true);
        }
        clearInterval(snowTimer);
        snowTimer = setInterval(snow, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1500 : 110);
    }
    const look = who => { if (tv) tv.dataset.focus = who || ''; };
    const caption = (kk = '', ru = '') => { if (tv) { tv.querySelector('.kl-sub b').textContent = kk; tv.querySelector('.kl-sub span').textContent = ru; } };
    const setNoise = v => { noise = Math.max(0, Math.min(.94, v)); snow(); };

    // Весь диалог из трёх реплик; repeat оставляет тишину, чтобы класс повторил вслух
    async function scene(p, i, { repeat, onLine } = {}) {
        for (const r of [0, 1, 2]) {
            const [kk, ru] = p[r * 6 + i];
            p[(r + 1) * 6 + i] && preload(p[(r + 1) * 6 + i][0], r === 0 ? 'f' : 'm').catch(() => {});
            caption();
            if (!await say(kk, r === 1 ? 'f' : 'm', { onStart: () => caption(kk, ru) })) return false;
            const id = turn;
            if (repeat) { onLine?.(true); await wait(Math.min(8000, 1800 + kk.length * 95)); onLine?.(false); } else await wait(650);
            if (id !== turn) return false;
        }
        look('');
        return true;
    }

    function tones(notes, type = 'sine', volume = 0.16) {
        try {
            const c = window.Sound.context();
            if (c.state !== 'running') return;
            for (const [f, start, length] of notes) {
                const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + start;
                o.type = type; o.frequency.value = f;
                g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
                o.connect(g).connect(c.destination); o.start(t); o.stop(t + length);
            }
        } catch (e) { /* без звука */ }
    }
    const sfx = {
        right: () => tones([[659, 0, 0.22], [988, 0.12, 0.45]]), wrong: () => tones([[196, 0, 0.2], [147, 0.16, 0.34]], 'triangle', 0.24),
        win: () => tones([[523, 0, 0.3], [659, 0.15, 0.3], [784, 0.3, 0.3], [1047, 0.45, 0.8]])
    };
    return { ...C, esc, titleOf, phrasesOf, loadLibrary, script, api, preload, say, hush, wait, makeTv, look, caption, setNoise, scene, sfx };
})();
