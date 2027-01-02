// Детский раздел: возраст, тема (одна вещь), потом игры по порядку: потрогай, найди, раскрась или собери фразу, колесо.
// Правило каждого экрана: одно действие. Ведущая наверху говорит, внизу лежит то, что нажимают, рука показывает куда.
// Темы, фразы и порядок игр лежат в js/deti-words.js, рисунки в js/deti-art.js.
(() => {
    const K = window.Kids, Art = window.KidsArt, $ = id => document.getElementById(id), deck = $('deck');
    const wait = ms => new Promise(r => setTimeout(r, ms)), pick = list => list[Math.floor(Math.random() * list.length)];
    const mix = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

    /* ---------- Возраст и пройденные темы. Только в этом браузере ---------- */
    const KEY = 'tn_kids3', store = { age: null, done: [] };
    try { Object.assign(store, JSON.parse(localStorage.getItem(KEY))); } catch { /* начинаем заново */ }
    const done = new Set(store.done);
    const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ age: age?.id, done: [...done] })); } catch { /* без памяти игра тоже идёт */ } };
    let age = K.AGES.find(a => a.id === store.age) || null;
    const isDone = t => done.has(`${age.id}:${t.id}`);
    const reads = () => age.id === 'big', sees = () => age.id !== 'small';   // старшие читают сами, средним слова показываем

    /* ---------- Голос и ведущая ---------- */
    const girl = window.Talker.create('girl');
    $('face').append(girl.canvas);
    girl.load();
    const sounds = new Map();
    function load(text, voice) {
        const name = K.audioName(text, voice);
        if (!sounds.has(name)) sounds.set(name, fetch(`audio/deti/${name}.mp3`, { priority: 'high' }).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).catch(e => { sounds.delete(name); throw e; }));
        return sounds.get(name);
    }
    const ahead = (...pairs) => pairs.flat().forEach(([kk, ru]) => { if (kk) load(kk, 'f').catch(() => {}); if (ru) load(ru, 'w').catch(() => {}); });
    let run = 0, player = null, voice = 0, release = null;   // release: отпускает того, кто ждёт конца фразы
    // Прерванный звук сам о конце не сообщает, поэтому ждущего отпускаем здесь, иначе игра замрёт
    function hush() { voice++; player?.stop(); player = null; release?.(); girl.hush(); }
    // Договорила до конца: true. Прервали: false
    async function say(text, who = 'f') {
        if (!text) return true;
        hush();
        const id = voice, name = K.audioName(text, who);
        try {
            const blob = await load(text, who);
            if (id !== voice) return false;
            await new Promise((ok, no) => {
                release = ok;
                // Звук может зависнуть вместе с телефоном (звонок, блокировка): ждём его не дольше, чем длится фраза
                let guard = setTimeout(ok, 6000);
                window.Sound.play(blob, { onEnd: ok, alive: () => id === voice }).then(p => {
                    if (!p) return ok();
                    player = p;
                    clearTimeout(guard);
                    guard = setTimeout(ok, p.duration * 1000 + 1500);
                    girl.speak(text, 0, { name, player: p });
                }, no);
            });
        } catch (e) {
            console.warn('Голос:', e.message);
            if (id === voice) await wait(1200);
        }
        if (id !== voice) return false;
        girl.hush();
        return true;
    }
    // Казахский, пауза, русский. Если за время паузы заговорили о другом, русский не звучит
    async function both([kk, ru], gap = 450) {
        if (!await say(kk)) return false;
        if (!kk || !ru) return ru ? say(ru, 'w') : true;
        const id = voice;
        await wait(gap);
        return id === voice && say(ru, 'w');
    }
    let last = null;   // что повторит кнопка с динамиком
    const tell = (pair, gap) => { last = pair; return both(pair, gap); };

    function tones(notes, type = 'sine', volume = .14) {
        try {
            const c = window.Sound.context();
            if (c.state !== 'running') return;
            for (const [f, start, length] of notes) {
                const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + start;
                o.type = type; o.frequency.value = f;
                g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(volume, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + length);
                o.connect(g).connect(c.destination); o.start(t); o.stop(t + length);
            }
        } catch { /* без звука */ }
    }
    /* ---------- Котёнок: сидит рядом, моргает, радуется верному ответу. При ошибке только наклоняет голову ---------- */
    const kitten = (() => {
        const el = $('kitten');
        let back = 0;
        function look(mood, ms, cls = '') {
            clearTimeout(back);
            el.innerHTML = Art.kitten(mood);
            el.className = cls;
            back = setTimeout(rest, ms);
        }
        function rest() {
            el.innerHTML = Art.kitten('calm');
            el.className = '';
            back = setTimeout(() => look('blink', 170), 2500 + Math.random() * 3000);
        }
        rest();
        return { joy: (ms = 1500) => look('joy', ms, 'joy'), think: () => look('calm', 900, 'think') };
    })();
    const right = () => { kitten.joy(); tones([[659, 0, .2], [988, .11, .4]]); }, wrong = () => { kitten.think(); tones([[247, 0, .16], [208, .13, .24]], 'triangle', .12); };
    const win = () => { kitten.joy(3200); tones([[523, 0, .25], [659, .13, .25], [784, .26, .25], [1047, .39, .7]]); };
    function party() {
        $('party').innerHTML = Array.from({ length: 8 }, (_, i) => `<i style="left:${8 + i * 12}%;--c:${['#ef5b4c', '#ffc93c', '#4a90e2', '#58b368', '#a678d6'][i % 5]};--d:${(i * 7 % 10) / 20}s;--r:${i % 2 ? 1 : -1}"></i>`).join('');
        clearTimeout(party.timer);
        party.timer = setTimeout(() => { $('party').innerHTML = ''; }, 1500);
    }

    /* ---------- Рука показывает, куда нажать или что крутить ---------- */
    function hand(el, way = 'tap', radius = 0) {
        const h = $('hand');
        h.hidden = !el;
        if (!el) return;
        const r = el.getBoundingClientRect();
        h.className = way;
        h.style.setProperty('--r', `${radius * r.width / 206}px`);   // на каком кольце стоит палец
        h.style.left = `${r.left + r.width / 2}px`;
        h.style.top = `${r.top + r.height * (way === 'tap' && r.height > 90 ? .7 : .5)}px`;   // большую картинку рука не закрывает
    }
    window.addEventListener('resize', () => hand(null));

    /* ---------- Общее для всех экранов ---------- */
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.6 7.1.8-5.3 4.8 1.5 7L12 17.6 5.7 21.2l1.5-7L1.9 9.4 9 8.6z"/></svg>';
    const mode = name => { document.body.dataset.mode = name; hand(null); answer = null; };
    let theme = null, step = null, answer = null, total = 0, passed = 0;
    // Точки под ведущей: сколько ещё осталось в теме
    const dots = () => { $('dots').innerHTML = total ? Array.from({ length: total }, (_, i) => `<i class="${i < passed ? 'on' : ''}"></i>`).join('') : ''; };
    const forward = () => { passed++; dots(); };
    const until = (test, id) => new Promise(ok => { const t = setInterval(() => { if (id !== run || test()) { clearInterval(t); ok(); } }, 120); });
    const phrase = i => K.sceneOf(theme, i);
    const caption = text => text && sees() ? `<p class="caption" lang="kk">${esc(text)}</p>` : '';
    const bottom = '<button type="button" class="adults" data-adults>Взрослым</button>';

    function start() {
        mode('start');
        deck.innerHTML = `<button type="button" id="play" aria-label="Начать"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></button>${bottom}`;
        ahead([K.TALK.hello, age ? K.TALK.choose : K.TALK.age]);
    }

    // Показывает, из чего можно выбрать: рука переходит с одного на другое, оно подрастает, голос его называет.
    // name: что сказать про n-й предмет (два круга, дальше рука ходит молча). Нажатие или другой шаг останавливает показ
    const unhot = () => deck.querySelectorAll('.hot').forEach(k => k.classList.remove('hot'));
    async function show(els, id, { name, stop = () => false } = {}) {
        for (let i = 0; id === run && !stop(); i++) {
            if ($('adults').open) { await wait(500); i--; continue; }
            const el = els[i % els.length], began = Date.now();
            els.forEach(k => k.classList.toggle('hot', k === el));
            hand(el.querySelector('.kid') || el);
            if (name && i < els.length * 2) await both(name(i % els.length), 250);
            await wait(Math.max(300, (name ? 1500 : 900) - (Date.now() - began)));
        }
        if (id === run) unhot();
    }

    /* ---------- Какой ты: три мальчика разного роста у линейки ---------- */
    async function ages() {
        hush();
        const id = ++run, alive = () => id === run;
        theme = step = null;
        total = 0;
        dots();
        mode('ages');
        const marks = Array.from({ length: 21 }, (_, i) => `<path d="M0 ${i * 5}h${i % 5 ? 9 : 18}"/>`).join('');
        deck.innerHTML = `<div class="ages"><svg class="ruler" viewBox="0 0 26 100" preserveAspectRatio="none" aria-hidden="true"><rect width="26" height="100"/>${marks}</svg>
            ${K.AGES.map((a, i) => `<button type="button" class="age" data-age="${a.id}" aria-label="${a.years.join(', ')} лет"><span class="kid">${Art.grown(i)}</span><b>${a.years[0]}–${a.years.at(-1)}</b></button>`).join('')}</div>${bottom}`;
        ahead(K.AGES.map(a => a.say), [K.TALK.hello, K.TALK.age]);
        const kids = [...deck.querySelectorAll('.age')];
        await both(K.TALK.hello);
        if (!alive()) return;
        await tell(K.TALK.age);
        if (alive()) show(kids, id, { name: i => K.AGES[i].say });
    }
    async function setAge(id, el) {
        hush();
        const mine = ++run;
        unhot();
        age = K.AGES.find(a => a.id === id);
        keep();
        hand(null);
        deck.querySelectorAll('.age').forEach(k => k.classList.toggle('away', k !== el));
        el.querySelector('.kid').innerHTML = Art.grown(K.AGES.indexOf(age), true);
        right();
        await both(age.say, 250);
        if (mine === run) home();
    }

    /* ---------- Что выберем ---------- */
    async function home() {
        if (!age) return ages();
        hush();
        const id = ++run, themes = K.themesFor(age);
        theme = step = null;
        total = 0;
        dots();
        mode('home');
        $('me').innerHTML = Art.face(K.AGES.indexOf(age));
        deck.innerHTML = `<div class="grid n${themes.length}">${themes.map(t => `<button type="button" class="card" data-theme="${t.id}" aria-label="${t.ru}">${Art.svg(Art.thing(t))}${isDone(t) ? `<span class="star">${star}</span>` : ''}</button>`).join('')}</div>${bottom}`;
        ahead(themes.map(t => [t.kk, t.ru]), [K.TALK.choose]);
        await tell(K.TALK.choose);
        if (id !== run) return;
        // Сначала непройденные темы: с них и начинается показ
        const cards = themes.map((t, i) => ({ t, el: deck.querySelectorAll('.card')[i] })).sort((a, b) => isDone(a.t) - isDone(b.t));
        show(cards.map(c => c.el), id, { name: i => [cards[i].t.kk, cards[i].t.ru] });
    }
    async function open(id, el) {
        hush();
        const mine = ++run;
        theme = K.THEMES.find(t => t.id === id);
        hand(null);
        deck.querySelectorAll('.card').forEach(c => { c.classList.remove('hot'); c.classList.toggle('away', c !== el); });
        await both([theme.kk, theme.ru]);
        if (mine !== run) return;
        const n = K.scenesFor(theme, age).length;
        total = age.games.reduce((sum, g) => sum + { meet: n, find: n + 1, paint: 4, build: 3, wheel: 4 }[g], 0);
        passed = 0;
        go(age.games[0]);
    }
    const GAMES = { meet, find, paint, build, wheel: wheels };
    function go(game) {
        hush();
        run++;
        step = game;
        // Вернулись к игре заново: точки отсчитываются от её начала
        const n = K.scenesFor(theme, age).length;
        passed = age.games.slice(0, age.games.indexOf(game)).reduce((sum, g) => sum + { meet: n, find: n + 1, paint: 4, build: 3, wheel: 4 }[g], 0);
        dots();
        GAMES[game]();
    }
    async function finish(id) {
        if (id !== run) return;
        const after = age.games[age.games.indexOf(step) + 1];
        if (after) return go(after);
        // Тема пройдена: вещь со звездой, похвала, и снова выбор
        done.add(`${age.id}:${theme.id}`);
        keep();
        mode('won');
        deck.innerHTML = `<div class="big">${Art.svg(Art.thing(theme))}<span class="star">${star}</span></div>`;
        win();
        party();
        await both(pick([K.TALK.good, K.TALK.great]));
        await wait(700);
        if (id === run) home();
    }

    /* ---------- Потрогай: одна большая картинка. Голос говорит, ребёнок нажимает, на картинке это происходит ---------- */
    async function meet() {
        const id = run, alive = () => id === run, list = K.scenesFor(theme, age);
        mode('meet');
        ahead(list.map(phrase), [K.TALK.touch]);
        for (const [n, i] of list.entries()) {
            const frames = Art.scene(theme, i);
            deck.innerHTML = `<button type="button" class="card big" data-card="${i}" aria-label="${phrase(i)[1]}">${Art.svg(frames[0])}</button>${caption(phrase(i)[0])}`;
            const el = deck.firstChild;
            let touched = false;
            answer = () => { touched = true; answer = null; };
            tell(phrase(i)).then(ok => { if (ok && alive() && !touched) { hand(el); if (!n) say(K.TALK.touch[1], 'w'); } });
            await until(() => touched, id);
            if (!alive()) return;
            hand(null);
            right();
            el.innerHTML = Art.svg(frames.at(-1));
            el.classList.add('ok');
            await wait(250);
            if (!alive()) return;
            await both(phrase(i));
            if (!alive()) return;
            forward();
            await wait(500);
            if (!alive()) return;
        }
        finish(id);
    }

    // Ждёт верную карточку. Ошибка: карточка качается, «Ещё разок!», и вопрос звучит снова. После второй ошибки показывает рука
    async function seek(question, i, id, intro) {
        let misses = 0, explained = !intro;
        const alive = () => id === run && answer, point = () => { if (misses > 1) hand(deck.querySelector(`[data-card="${i}"]`)); };
        answer = async (k, el) => {
            if (k === i) { answer = null; hand(null); unhot(); el.classList.add('ok'); return; }
            misses++;
            explained = true;
            hand(null);
            unhot();
            wrong();
            el.classList.add('no');
            setTimeout(() => el.classList.remove('no'), 400);
            if (!await both(K.TALK.again, 200) || !alive()) return;
            point();
            tell(question, age.pause);
        };
        // В первый раз, пока звучит объяснение, рука проходит по всем карточкам: нажимать можно любую
        if (intro) {
            show([...deck.querySelectorAll('.card')], id, { stop: () => explained || !answer });
            say(intro, 'w').then(ok => { explained = true; hand(null); unhot(); if (ok && alive()) tell(question, age.pause); });
        } else tell(question, age.pause);
        const nudge = setInterval(() => { if (!alive()) return clearInterval(nudge); misses += 2; point(); tell(question, 450); }, 9000);   // молчит: рука сразу показывает верную
        await until(() => !answer, id);
        clearInterval(nudge);
        return id === run;
    }

    /* ---------- Найди на слух: сначала вещь среди других вещей, потом картинки темы ---------- */
    async function find() {
        const id = run, alive = () => id === run, list = K.scenesFor(theme, age), things = K.themesFor(age);
        mode('find');
        ahead([K.TALK.find, K.TALK.again, K.here(theme), [`${theme.kk} қайда?`, `Где ${theme.ru.toLowerCase()}?`]]);
        const cards = (ids, art) => { deck.innerHTML = `<div class="grid n${ids.length}">${ids.map(i => `<button type="button" class="card" data-card="${i}">${art(i)}</button>`).join('')}</div>`; };
        const win1 = async pair => {
            right();
            deck.querySelectorAll('.card:not(.ok)').forEach(c => c.classList.add('away'));
            await wait(250);
            if (alive()) await both(pair);
            forward();
            await wait(400);
        };
        const mine = things.indexOf(theme);
        cards(mix([mine, ...mix(things.map((_, i) => i).filter(i => i !== mine)).slice(0, age.cards - 1)]), i => Art.svg(Art.thing(things[i])));
        if (!await seek([`${theme.kk} қайда?`, `Где ${theme.ru.toLowerCase()}?`], mine, id, K.TALK.find[1])) return;
        await win1(K.here(theme));
        for (const i of mix(list)) {
            if (!alive()) return;
            cards(mix([i, ...mix(list.filter(k => k !== i)).slice(0, age.cards - 1)]), k => Art.svg(Art.sceneArt(theme, k)) + (reads() ? `<b lang="kk">${esc(phrase(k)[0])}</b>` : ''));
            if (!await seek(phrase(i), i, id)) return;
            await win1(phrase(i));
        }
        finish(id);
    }

    /* ---------- Цвет: нажал краску, вещь залилась этим цветом ---------- */
    async function paint() {
        const id = run, alive = () => id === run, colors = K.COLORS.map((_, c) => c).slice(0, age.colors);
        mode('paint');
        ahead([K.TALK.paint], colors.map(c => K.painted(theme, c)));
        deck.innerHTML = `<div class="paper">${Art.svg(Art.thing(theme, 'white'))}<div class="says"></div></div><div class="paints p${colors.length}">${colors.map(c => `<button type="button" data-card="${c}" style="--c:${Art.HUES[K.COLORS[c].id]}" aria-label="${K.COLORS[c].ru[0]}"></button>`).join('')}</div>`;
        const paper = deck.querySelector('.paper svg'), fill = c => { paper.innerHTML = Art.thing(theme, K.COLORS[c]?.id || 'white'); deck.querySelector('.says').innerHTML = K.COLORS[c] ? caption(K.painted(theme, c)[0]) : ''; };
        // Сначала красит как хочет. После двух красок, когда палец остановился, начинаются задания
        let used = 0, touched = 0;
        answer = c => { used++; touched = Date.now(); hand(null); unhot(); right(); fill(c); tell(K.painted(theme, c)).then(ok => { if (ok) touched = 0; }); };
        both(K.TALK.paint).then(ok => { if (ok && alive() && !used) show([...deck.querySelectorAll('.paints button')], id, { stop: () => used }); });
        await until(() => used >= 6 || used >= 2 && Date.now() - touched > 6000, id);
        answer = null;
        if (!alive()) return;
        if (used >= 6) await wait(900);
        if (!alive()) return;
        forward();
        for (const c of mix(colors).slice(0, 3)) {
            await wait(500);
            if (!alive()) return;
            fill(-1);
            if (!await seek(K.painted(theme, c), c, id)) return;
            right();
            fill(c);
            await wait(250);
            if (alive()) await both(K.painted(theme, c));
            if (!alive()) return;
            deck.querySelectorAll('.ok').forEach(el => el.classList.remove('ok'));
            forward();
        }
        await wait(400);
        finish(id);
    }

    /* ---------- Собери фразу: старшие складывают услышанное из слов ---------- */
    async function build() {
        const id = run, alive = () => id === run, scenes = mix(K.scenesFor(theme, age)).slice(0, 3);
        mode('build');
        ahead([K.TALK.build]);
        for (const [round, i] of scenes.entries()) {
            const who = Math.floor(Math.random() * 6), full = K.ask(theme, i, who), list = full[0].split(' ');
            ahead([full]);
            deck.innerHTML = `<div class="paper wide">${Art.talk(theme, i, who)}</div><div class="build"><p lang="kk" aria-live="polite">${list.map(() => '<i></i>').join('')}</p><div>${mix(list.map((w, n) => [w, n])).map(([w, n]) => `<button type="button" class="tile" data-card="${n}" lang="kk">${esc(w.replace(/[,?!]/g, ''))}</button>`).join('')}</div></div>`;
            let at = 0, misses = 0;
            answer = (n, el) => {
                if (n !== at && list[n] !== list[at]) {
                    wrong();
                    el.classList.add('no');
                    setTimeout(() => el.classList.remove('no'), 400);
                    if (++misses % 2 === 0) { hand(deck.querySelector(`.tile[data-card="${at}"]`)); tell([full[0], '']); }
                    return;
                }
                hand(null);
                window.Sound.tick(.5);
                el.disabled = true;
                deck.querySelectorAll('.build i')[at].textContent = list[at];
                if (++at === list.length) answer = null;
            };
            if (round) tell(full, age.pause); else say(K.TALK.build[1], 'w').then(ok => { if (ok && alive() && answer) tell(full, 450).then(ok => { if (ok && alive() && answer && !at) hand(deck.querySelector('.tile[data-card="0"]')); }); });
            await until(() => !answer, id);
            if (!alive()) return;
            right();
            await wait(250);
            if (alive()) await both(full);
            if (!alive()) return;
            forward();
            await wait(400);
            if (!alive()) return;
        }
        finish(id);
    }

    /* ---------- Колесо: старшие. За раз крутится только одно кольцо, яркое ---------- */
    const TINTS = [['#fffdf8', '#e3f4f1', '#fffdf8', '#e3f4f1', '#fffdf8', '#e3f4f1'], ['#fbd3cc', '#ffe8b0', '#d2ecd4', '#c9ebe6', '#d3e4f9', '#e6d9f4']];
    const SIZES = [[54, 98, 40], [15, 54, 30]];   // снаружи фразы темы, внутри семья
    let turn = null;   // положение колец: сколько секторов прокручено
    function wheels() {
        const id = run, sizes = SIZES, pos = [0, 0], t = theme, sayOf = ([i, who]) => K.ask(t, i, who), nameOf = (k, i) => k ? K.FAMILY[i].ru : t.scenes[i].ru, alive = () => id === run;
        const at = () => pos.map(p => ((Math.round(-p) % 6) + 6) % 6);
        mode('wheel');
        const xy = (r, deg) => [r * Math.sin(deg * Math.PI / 180), -r * Math.cos(deg * Math.PI / 180)].map(v => v.toFixed(2)).join(' '), core = sizes.at(-1)[0];
        // Каждое кольцо рисуется на холст один раз и дальше только поворачивается: SVG-секторы на слабых телефонах давали цветной шум
        const box = 'viewBox="-103 -103 206 206"', disc = k => [0, 1, 2, 3, 4, 5].map(i => {
            const [from, to, size] = sizes[k], mid = (from + to) / 2;
            return `<path d="M${xy(from, i * 60 - 30)}L${xy(to, i * 60 - 30)}A${to} ${to} 0 0 1 ${xy(to, i * 60 + 30)}L${xy(from, i * 60 + 30)}A${from} ${from} 0 0 0 ${xy(from, i * 60 - 30)}Z" fill="${TINTS[k][i]}" stroke="#3d3029" stroke-width="1.600"/>
                <g transform="rotate(${i * 60}) translate(${-size / 2} ${-mid - size / 2}) scale(${size / 100})">${k ? Art.person(i) : Art.sceneArt(t, i)}</g>`;
        }).join('');
        deck.innerHTML = `<div class="paper wide"></div><div class="place"><div class="wheel" role="group" aria-label="Колёса с картинками"><i class="rim"></i>${pos.map((_, k) => `<canvas class="ring" data-ring="${k}" role="slider" tabindex="0" aria-label="Кольцо ${k + 1}" aria-valuemin="1" aria-valuemax="6"></canvas>`).join('')}
            <svg ${box} aria-hidden="true"><circle r="${core - 1}" fill="#ffc93c" stroke="#3d3029" stroke-width="2"/><path class="frame" d="M${xy(core, -30)}L${xy(99, -30)}A99 99 0 0 1 ${xy(99, 30)}L${xy(core, 30)}"/><path d="M-8 -103h16l-8 13z" class="arrow"/></svg></div></div>`;
        const svg = deck.querySelector('.wheel'), rings = [...svg.querySelectorAll('.ring')];
        const side = Math.round(svg.clientWidth * Math.min(2, window.devicePixelRatio || 1));
        rings.forEach((c, k) => {
            c.width = c.height = side;
            const img = new Image();
            img.onload = () => c.getContext('2d').drawImage(img, 0, 0, side, side);
            img.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" ${box}>${disc(k)}</svg>`)}`;
        });
        const paint = k => {
            rings[k].style.transform = `rotate(${pos[k] * 60}deg)`;
            rings[k].setAttribute('aria-valuenow', at()[k] + 1);
            rings[k].setAttribute('aria-valuetext', nameOf(k, at()[k]));
        };
        const picture = () => { deck.querySelector('.paper').innerHTML = Art.talk(t, ...at()) + caption(sayOf(at())[0]); };
        let only = 0;   // кольцо, которое сейчас крутится
        const light = k => { only = k; rings.forEach((r, n) => r.classList.toggle('dim', n !== k)); };
        let target = null, tries = 0, solved = null, nudge = 0, drag = null, showing = false;
        const settled = async () => {
            picture();
            const now = at(), phrase = sayOf(now);
            hand(null);
            clearTimeout(nudge);
            if (!target) { last = phrase; return both(phrase); }
            if (now.join() === target.join()) { target = null; return solved(); }
            tries++;
            // Что получилось, потом ещё раз, что нужно. Пока ребёнок крутит дальше, голос уступает
            if (!await say(phrase[0]) || !alive() || !target) return;
            await wait(350);
            if (!alive() || !target || drag) return;
            call();
        };
        // Кольцо, которое ещё не на месте
        const hint = () => { const now = at(), k = target ? target.findIndex((t, n) => t !== now[n]) : -1; if (k >= 0) hand(deck.querySelector('.wheel'), 'turn', (sizes[k][0] + sizes[k][1]) / 2); };
        const call = async () => {
            clearTimeout(nudge);
            const goal = target, ok = await tell(sayOf(goal), age.pause);
            if (!ok || !alive() || target !== goal) return;
            if (tries > 1) hint();
            nudge = setTimeout(() => { if (alive() && target === goal && !drag) { tries++; call(); hint(); } }, 9000);
        };
        const spin = (k, by) => { pos[k] = Math.round(pos[k]) + by; rings[k].classList.add('soft'); paint(k); window.Sound.tick(.5); settled(); };
        turn = { call: () => target ? call() : both(sayOf(at())) };
        light(0);

        /* Палец: кольцо под ним едет следом, касание подводит картинку под стрелку */
        const polar = e => { const r = svg.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; return { r: Math.hypot(x, y) / r.width * 206, a: Math.atan2(x, -y) / Math.PI * 3 }; };
        svg.addEventListener('pointerdown', e => {
            if (showing || drag || !alive()) return;
            const p = polar(e), k = only;
            if (p.r > 106) return;
            hush();
            hand(null);
            clearTimeout(nudge);
            try { svg.setPointerCapture(e.pointerId); } catch { /* палец уже отпущен */ }
            rings[k].classList.remove('soft');
            drag = { k, a: p.a, start: pos[k], sum: 0, tick: Math.round(pos[k]), id: e.pointerId };
        });
        svg.addEventListener('pointermove', e => {
            if (!drag || e.pointerId !== drag.id) return;
            const a = polar(e).a;
            let d = a - drag.a;
            if (d > 3) d -= 6; else if (d < -3) d += 6;
            drag.a = a;
            drag.sum += d;
            pos[drag.k] = drag.start + drag.sum;
            paint(drag.k);
            if (Math.round(pos[drag.k]) !== drag.tick) { drag.tick = Math.round(pos[drag.k]); window.Sound.tick(.5); navigator.vibrate?.(8); }
        });
        const drop = e => {
            if (!drag || e.pointerId !== drag.id) return;
            const { k, a, sum, start } = drag;
            drag = null;
            // Короткое касание: нажатая картинка сама встаёт наверх
            const by = Math.abs(sum) < .12 ? Math.round(start) - Math.round(a) : Math.round(start + sum);
            pos[k] = by;
            rings[k].classList.add('soft');
            paint(k);
            if (by !== start) window.Sound.tick(.5);
            settled();
        };
        svg.addEventListener('pointerup', drop);
        svg.addEventListener('pointercancel', drop);
        svg.addEventListener('keydown', e => {
            const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key], ring = e.target.closest('.ring');
            if (d && ring && !showing) { e.preventDefault(); spin(only, d); }
        });

        // По очереди: картинка снаружи, человек внутри
        (async () => {
            rings.forEach((_, k) => paint(k));
            picture();
            ahead([K.TALK.wheel]);
            hand(deck.querySelector('.wheel'), 'turn', 77);
            await say(K.TALK.wheel[1], 'w');
            if (!alive()) return;
            hand(null);
            for (const turning of [0, 1, 0, 1]) {
                light(turning);
                const now = at(), goal = now.map((v, k) => k === turning ? (v + 1 + Math.floor(Math.random() * 5)) % 6 : v);
                tries = 0;
                const won = new Promise(ok => { solved = ok; });
                target = goal;
                ahead([sayOf(goal)]);
                call();
                await won;
                if (!alive()) return;
                hush();
                clearTimeout(nudge);
                right();
                deck.querySelector('.wheel').classList.add('won');
                showing = true;
                await wait(450);
                if (alive()) await both(sayOf(goal));
                showing = false;
                if (!alive()) return;
                forward();
                deck.querySelector('.wheel')?.classList.remove('won');
                await wait(250);
                if (!alive()) return;
            }
            finish(id);
        })();
    }

    /* ---------- Нажатия ---------- */
    const again = () => { if (step === 'wheel') turn?.call(); else if (last) both(last); };
    document.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.id === 'play') { girl.live(true); return age ? home() : ages(); }
        if (b.id === 'home') return home();
        if (b.id === 'me') return ages();
        if (b.id === 'kitten') return kitten.joy();
        if (b.id === 'teacher') return document.body.dataset.mode === 'start' ? $('play').click() : again();
        if (b.dataset.age) return setAge(b.dataset.age, b);
        if (b.dataset.theme) return open(b.dataset.theme, b);
        if (b.dataset.card) { answer?.(Number(b.dataset.card), b); return; }
        if ('adults' in b.dataset) { hush(); hand(null); return $('adults').showModal(); }
        if ('close' in b.dataset) return $('adults').close();
        if ('reset' in b.dataset) {
            if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Точно стереть?'; setTimeout(() => { delete b.dataset.sure; b.textContent = 'Стереть звёзды'; }, 4000); return; }
            done.clear();
            keep();
            $('adults').close();
            if (document.body.dataset.mode === 'home') home();
        }
    });
    // Телефон убрали: занятие замирает, а когда вернулись, шаг начинается заново
    document.addEventListener('visibilitychange', () => {
        if (document.body.dataset.mode === 'start') return;
        girl.live(!document.hidden);
        if (document.hidden) { hush(); run++; } else if (step) go(step); else if (document.body.dataset.mode === 'ages') ages(); else home();
    });
    document.addEventListener('contextmenu', e => { if (!e.target.closest('dialog')) e.preventDefault(); });   // долгое нажатие ребёнка не открывает меню
    start();
    // Пришли с главной страницы, где уже нажали на зверёнка: если браузер разрешает звук, второй раз нажимать не нужно
    if (location.search === '?go') {
        history.replaceState(null, '', location.pathname);
        const sound = window.Sound.context();
        Promise.race([sound.resume().catch(() => {}), wait(500)]).then(() => { if (sound.state === 'running' && document.body.dataset.mode === 'start') { girl.live(true); age ? home() : ages(); } });
    }
})();
