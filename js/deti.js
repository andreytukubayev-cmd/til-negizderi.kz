// Раздел малышей: возраст, потом тема (одна вещь и бытовые фразы про неё), потом игры, у каждого возраста свои.
// Темы и порядок игр лежат в js/deti-words.js.
// Ни одной обязательной надписи: что делать, говорит голос и показывает рука.
(() => {
    const K = window.Kids, Art = window.KidsArt, $ = id => document.getElementById(id), deck = $('deck');
    const wait = ms => new Promise(r => setTimeout(r, ms)), pick = list => list[Math.floor(Math.random() * list.length)];
    const mix = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

    /* ---------- Возраст и звёзды. Только в этом браузере ---------- */
    const KEY = 'tn_kids2', store = { age: null, done: [] };
    try { Object.assign(store, JSON.parse(localStorage.getItem(KEY))); } catch { /* начинаем заново */ }
    const done = new Set(store.done);
    const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ age: age?.id, done: [...done] })); } catch { /* без памяти игра тоже идёт */ } };
    let age = K.AGES.find(a => a.id === store.age) || null;
    const keyOf = (t, game) => `${age.id}:${t.id}:${game}`, isDone = (t, game) => done.has(keyOf(t, game));
    const reads = () => age.id === 'big';   // старшие уже читают: под картинками есть слова

    /* ---------- Голос и ведущая ---------- */
    const girl = window.Talker.create('girl');
    $('teacher').append(girl.canvas);
    girl.load();
    const sounds = new Map();
    function load(text, voice) {
        const name = K.audioName(text, voice);
        if (!sounds.has(name)) sounds.set(name, fetch(`audio/deti/${name}.mp3`, { priority: 'high' }).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).catch(e => { sounds.delete(name); throw e; }));
        return sounds.get(name);
    }
    const ahead = (...pairs) => pairs.flat().forEach(([kk, ru]) => { if (kk) load(kk, 'f').catch(() => {}); if (ru) load(ru, 'w').catch(() => {}); });
    let run = 0, player = null, voice = 0, release = null;   // release: отпускает того, кто ждёт конца фразы
    function hush() { voice++; player?.stop(); player = null; release?.(); girl.hush(); $('screen').classList.remove('repeat'); }
    // Договорила до конца: true. Прервали: false
    async function say(text, who = 'f') {
        if (!text) return true;
        hush();
        const id = voice, name = K.audioName(text, who);
        try {
            const blob = await load(text, who);
            if (id !== voice) return false;
            await new Promise((ok, no) => (release = ok, window.Sound.play(blob, { onEnd: ok, alive: () => id === voice })).then(p => {
                if (!p) return ok();
                player = p;
                girl.speak(text, 0, { name, player: p });
            }, no));
        } catch (e) {
            console.warn('Голос:', e.message);
            if (id === voice) await wait(1200);
        }
        if (id !== voice) return false;
        girl.hush();
        return true;
    }
    const both = async ([kk, ru]) => await say(kk) && (!kk || !ru || (await wait(450), true)) && await say(ru, 'w');
    let last = null;   // что повторит кнопка с динамиком
    const tell = pair => { last = pair; return both(pair); };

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
    const right = () => tones([[659, 0, .2], [988, .11, .4]]), wrong = () => tones([[247, 0, .16], [208, .13, .24]], 'triangle', .12);
    const win = () => tones([[523, 0, .25], [659, .13, .25], [784, .26, .25], [1047, .39, .7]]);
    function party() {
        $('party').innerHTML = Array.from({ length: 22 }, (_, i) => `<i style="left:${4 + i * 4.300}%;--c:${['#f0473a', '#ffcb2e', '#3f86f2', '#4cbf63', '#a24fd0'][i % 5]};--d:${(i * 7 % 10) / 20}s;--r:${i % 2 ? 1 : -1}"></i>`).join('');
        clearTimeout(party.timer);
        party.timer = setTimeout(() => { $('party').innerHTML = ''; }, 2600);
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
        h.style.top = `${r.top + r.height / 2}px`;
    }
    window.addEventListener('resize', () => hand(null));

    const show = html => { $('picture').innerHTML = html; };
    const mode = name => { document.body.dataset.mode = name; hand(null); cleanup(); };
    let cleanup = () => {};
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const starSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.6 7.1.8-5.3 4.8 1.5 7L12 17.6 5.7 21.2l1.5-7L1.9 9.4 9 8.6z"/></svg>';
    const caption = text => { $('caption').textContent = reads() ? text || '' : ''; };

    /* ---------- Начало, возраст, выбор темы ---------- */
    let theme = null, step = null;
    const ICON = {   // значок каждой игры для верхней полоски
        words: '<svg viewBox="0 0 48 48"><path d="M5 7h38v27H24L14 43v-9H5z" fill="#fff" stroke="#22313a" stroke-width="3.500" stroke-linejoin="round"/><path d="M14 20q6-6 10-2 4-4 10 2-10 11-20 0z" fill="#f0473a"/></svg>',
        hide: `<svg viewBox="0 0 100 100">${Art.spot(0)}<circle cx="38" cy="68" r="7" fill="#fff"/><circle cx="62" cy="68" r="7" fill="#fff"/><circle cx="40" cy="68" r="3.500"/><circle cx="64" cy="68" r="3.500"/></svg>`,
        paint: '<svg viewBox="0 0 48 48"><path d="M24 5C11 5 4 14 4 25s9 18 17 18c5 0 4-4 3-7s1-6 6-6h6c5 0 8-3 8-8C44 11 35 5 24 5z" fill="#ffe2a3" stroke="#22313a" stroke-width="3"/><circle cx="14" cy="21" r="4" fill="#f0473a"/><circle cx="23" cy="13" r="4" fill="#3f86f2"/><circle cx="34" cy="17" r="4" fill="#4cbf63"/></svg>',
        bubbles: '<svg viewBox="0 0 48 48"><g stroke="#3f86f2" stroke-width="3" fill="#dff3fb"><circle cx="19" cy="28" r="14"/><circle cx="36" cy="13" r="8"/></g><path d="M11 24q2-6 8-7" stroke="#fff" stroke-width="3.500" fill="none" stroke-linecap="round"/></svg>',
        pairs: '<svg viewBox="0 0 48 48"><g stroke="#22313a" stroke-width="3"><rect x="5" y="9" width="21" height="29" rx="5" fill="#f0473a" transform="rotate(-9 15 24)"/><rect x="21" y="11" width="21" height="29" rx="5" fill="#ffcb2e" transform="rotate(8 31 25)"/></g></svg>',
        build: '<svg viewBox="0 0 48 48"><g stroke="#22313a" stroke-width="3"><rect x="3" y="27" width="19" height="14" rx="4" fill="#4cbf63"/><rect x="26" y="27" width="19" height="14" rx="4" fill="#3f86f2"/><rect x="14" y="8" width="20" height="14" rx="4" fill="#ffcb2e"/></g></svg>',
        wheel: `<svg viewBox="-50 -50 100 100">${[48, 30].map((r, k) => [0, 1, 2, 3, 4, 5].map(i => { const a = (i * 60 + k * 30) * Math.PI / 180, b = a + Math.PI / 3; return `<path d="M0 0L${r * Math.cos(a)} ${r * Math.sin(a)}A${r} ${r} 0 0 1 ${r * Math.cos(b)} ${r * Math.sin(b)}Z" fill="${['#f0473a', '#ffcb2e', '#4cbf63', '#3f86f2', '#a24fd0', '#ff8a2b'][(i + k * 2) % 6]}" stroke="#22313a" stroke-width="2"/>`; }).join('')).join('')}<circle r="8" fill="#22313a"/></svg>`
    };
    const NAME = { words: 'Слова', hide: 'Прятки', paint: 'Раскраска', bubbles: 'Пузыри', pairs: 'Пары', build: 'Собери фразу', wheel: 'Колёса' };
    const bottom = `<button type="button" class="adults" data-adults>Взрослым</button>`;
    function start() {
        mode('start');
        deck.innerHTML = `<button type="button" id="play" aria-label="Начать"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></button>${bottom}`;
        ahead([age ? K.TALK.hello : K.TALK.age]);
    }
    // Сколько тебе лет: маленький, средний и большой зверь и столько же кружков с числами
    async function ages() {
        hush();
        const id = ++run;
        theme = step = null;
        mode('ages');
        show('');
        $('steps').innerHTML = '';
        $('caption').textContent = '';
        deck.innerHTML = `<div class="ages">${K.AGES.map(a => `<button type="button" class="age a-${a.id}" data-age="${a.id}" aria-label="${a.years.join(', ')} лет">${Art.svg(Art.animal(a.animal))}<span>${a.years.map(y => `<b>${y}</b>`).join('')}</span></button>`).join('')}</div>${bottom}`;
        ahead(K.AGES.map(a => a.say));
        if (await tell(K.TALK.age) && id === run) hand(deck.querySelector('.age'));
    }
    async function setAge(id, el) {
        hush();
        const mine = ++run;
        age = K.AGES.find(a => a.id === id);
        keep();
        hand(null);
        el.classList.add('chosen');
        await both(age.say);
        if (mine === run) home(true);
    }
    async function home(greet) {
        if (!age) return ages();
        hush();
        const id = ++run;
        theme = step = null;
        mode('home');
        show('');
        $('steps').innerHTML = '';
        caption('');
        deck.innerHTML = `<div class="worlds">${K.THEMES.map(t => `<button type="button" class="world w-${t.id}" data-theme="${t.id}" aria-label="${t.ru}">${Art.svg(Art.thing(t))}<span class="stars">${age.games.map(g => `<i class="${isDone(t, g) ? 'on' : ''}">${starSvg}</i>`).join('')}</span></button>`).join('')}</div>
            <button type="button" class="my-age a-${age.id}" data-ages aria-label="Сменить возраст">${Art.svg(Art.animal(age.animal))}<b>${age.years[0]}–${age.years.at(-1)}</b></button>${bottom}`;
        ahead(K.THEMES.map(t => [t.kk, t.ru]));
        const next = K.THEMES.find(t => age.games.some(g => !isDone(t, g)));
        if (!greet || !await tell(K.TALK.hello) || id !== run) return;
        if (next) hand(deck.querySelector(`[data-theme=${next.id}]`));
    }
    const nextGame = () => age.games.find(g => !isDone(theme, g));
    function steps() {
        $('steps').innerHTML = age.games.map(g => `<button type="button" data-step="${g}" class="${g === step ? 'now' : ''} ${isDone(theme, g) ? 'done' : ''}" aria-label="${NAME[g]}" ${g === step ? 'aria-current="step"' : ''}>${ICON[g]}${isDone(theme, g) ? starSvg : ''}</button>`).join('');
    }
    async function open(id) {
        hush();
        const mine = ++run;
        theme = K.THEMES.find(t => t.id === id);
        hand(null);
        deck.querySelector(`[data-theme=${id}]`)?.classList.add('chosen');
        await both([theme.kk, theme.ru]);
        if (mine === run) go(nextGame() || age.games[0]);
    }
    const GAMES = { words, hide, paint, bubbles, pairs, build, wheel: wheels };
    function go(next) {
        $('home').classList.remove('call');
        hush();
        run++;
        step = next;
        last = null;
        caption('');
        steps();
        GAMES[next]();
    }
    // Фразу внутри шага могут прервать (ребёнок нажал динамик), занятие при этом идёт дальше. Обрывает его только смена run
    // Шаг пройден: звезда, похвала. Потом сама открывается следующая игра, а после последней мигает домик
    async function finish(id, stay) {
        done.add(keyOf(theme, step));
        keep();
        steps();
        win();
        party();
        await both(pick([K.TALK.good, K.TALK.great]));
        if (id !== run) return;
        await wait(400);
        if (id !== run) return;
        const next = nextGame();
        if (next && !stay) return go(next);
        $('home').classList.add('call');
    }
    const until = (test, id) => new Promise(ok => { const t = setInterval(() => { if (id !== run || test()) { clearInterval(t); ok(); } }, 150); });
    const scene = i => Art.svg(Art.sceneArt(theme, i));
    const phrase = i => K.sceneOf(theme, i);
    const label = i => reads() ? `<b lang="kk">${esc(phrase(i)[0])}</b>` : '';

    /* ---------- Слова: послушать, повторить, найти ---------- */
    let answer = null;
    async function words() {
        const id = run, alive = () => id === run, all = [0, 1, 2, 3, 4, 5];
        mode('words');
        ahead(all.map(phrase), [K.TALK.words, K.TALK.find]);
        const cards = (list, hot) => {
            deck.innerHTML = `<div class="cards n${list.length}">${list.map(i => `<button type="button" class="card ${i === hot ? 'hot' : ''}" data-card="${i}" aria-label="${phrase(i)[1]}">${scene(i)}</button>`).join('')}</div>`;
        };
        for (const part of [[0, 1, 2], [3, 4, 5]]) {
            answer = null;
            // Знакомство: по-казахски, по-русски, и тишина, чтобы ребёнок повторил
            for (const i of part) {
                cards(part, i);
                show(scene(i));
                if (i === 0) { await say(K.TALK.words[1], 'w'); if (!alive()) return; }
                last = phrase(i);
                caption(phrase(i)[0]);
                await both(phrase(i));
                if (!alive()) return;
                $('screen').classList.add('repeat');
                await wait(1200 + phrase(i)[0].length * 70);
                if (!alive()) return;
                $('screen').classList.remove('repeat');
            }
            // Поиск на слух. Ошибка ничего не отнимает
            const pool = part[0] && age.id !== 'small' ? all : part;
            if (!part[0]) { show(''); caption(''); cards(pool); await say(K.TALK.find[1], 'w'); if (!alive()) return; }
            for (const i of mix(part)) {
                show('<b class="ask">?</b>');
                caption('');
                cards(mix(pool));
                await seek([phrase(i)[0], ''], i, id, k => phrase(k)[0]);
                if (!alive()) return;
                show(scene(i));
                caption(phrase(i)[0]);
                right();
                await wait(350);
                if (!alive()) return;
                await both(phrase(i));
                await wait(300);
                if (!alive()) return;
            }
        }
        finish(id);
    }
    // Ждёт верную карточку: повторяет вопрос, после двух ошибок показывает рукой. wrongSay: что сказать про неверную
    async function seek(question, i, id, wrongSay) {
        let misses = 0;
        const alive = () => id === run, point = () => { if (misses > 1) hand(deck.querySelector(`[data-card="${i}"]`)); };
        answer = async (k, el) => {
            if (k === i) { answer = null; hand(null); el.classList.add('ok'); return; }
            misses++;
            wrong();
            el.classList.add('no');
            setTimeout(() => el.classList.remove('no'), 500);
            // Сначала говорим, что он нажал, потом повторяем вопрос
            if (!await say(wrongSay(k)) || !alive() || !answer) return;
            await wait(300);
            if (!alive() || !answer) return;
            point();
            tell(question);
        };
        tell(question);
        const nudge = setInterval(() => { if (!alive() || !answer) return clearInterval(nudge); misses++; point(); tell(question); }, 9000);
        await until(() => !answer, id);
        clearInterval(nudge);
    }

    /* ---------- Прятки: где яблоко? ---------- */
    async function hide() {
        const id = run, alive = () => id === run;
        mode('hide');
        ahead([K.TALK.hide, K.TALK.empty, K.where(theme), K.here(theme)]);
        for (let round = 0; round < 4; round++) {
            const count = round ? 6 : 3, place = Math.floor(Math.random() * count), others = mix(['dog', 'sheep', 'bird', 'camel', 'horse']);
            deck.innerHTML = `<div class="cards n${count} hideout">${Array.from({ length: count }, (_, i) => `<button type="button" class="card" data-card="${i}" aria-label="Место ${i + 1}"><span class="inside">${i === place ? Art.svg(Art.thing(theme)) : i % 2 ? Art.svg(Art.animal(others[i % 5])) : ''}</span><span class="cover">${Art.svg(Art.spot(i + round))}</span></button>`).join('')}</div>`;
            show(`<b class="ask">?</b>`);
            if (!round) { await both(K.TALK.hide); if (!alive()) return; }
            caption(K.where(theme)[0]);
            // Ничего не подсказываем рукой сразу: заглядывать в пустые места и есть игра
            const found = new Promise(ok => {
                answer = async (k, el) => {
                    if (el.classList.contains('open')) return;
                    el.classList.add('open');
                    window.Sound.tick(.5);
                    if (k === place) { answer = null; return ok(); }
                    if (!await both(K.TALK.empty) || !alive() || !answer) return;
                    await wait(300);
                    if (alive() && answer) tell(K.where(theme));
                };
            });
            tell(K.where(theme));
            const nudge = setInterval(() => { if (!alive() || !answer) return clearInterval(nudge); tell(K.where(theme)); hand(deck.querySelector(`[data-card="${place}"]`)); }, 12000);
            await Promise.race([found, until(() => !answer, id)]);
            clearInterval(nudge);
            if (!alive()) return;
            hand(null);
            right();
            show(Art.svg(`<g class="pop">${Art.thing(theme)}</g>`));
            caption(K.here(theme)[0]);
            await wait(350);
            if (!alive()) return;
            await both(K.here(theme));
            await wait(500);
            if (!alive()) return;
        }
        finish(id);
    }

    /* ---------- Раскраска: красное яблоко ---------- */
    async function paint() {
        const id = run, alive = () => id === run, used = new Set();
        mode('paint');
        ahead([K.TALK.paint], K.COLORS.map((_, c) => K.painted(theme, c)));
        show(Art.svg(Art.thing(theme, 'white')));
        deck.innerHTML = `<div class="cards n6 paints">${K.COLORS.map((c, i) => `<button type="button" class="card" data-card="${i}" aria-label="${c.ru[0]}">${Art.svg(Art.drop(c.id))}</button>`).join('')}</div>`;
        await both(K.TALK.paint);
        if (!alive()) return;
        hand(deck.querySelector('.card'));
        // Сначала красит как хочет, потом просим нужный цвет
        answer = (c, el) => {
            hand(null);
            used.add(c);
            el.classList.add('ok');
            right();
            show(Art.svg(`<g class="pop">${Art.thing(theme, K.COLORS[c].id)}</g>`));
            caption(K.painted(theme, c)[0]);
            tell(K.painted(theme, c)).then(ok => { if (ok && alive() && used.size >= 3) answer = null; });
        };
        await until(() => !answer, id);
        if (!alive()) return;
        for (const c of mix([0, 1, 2, 3, 4, 5]).slice(0, 3)) {
            deck.querySelectorAll('.card').forEach(el => el.classList.remove('ok'));
            show(Art.svg(Art.thing(theme, 'white')));
            caption('');
            await seek([K.painted(theme, c)[0], ''], c, id, k => K.painted(theme, k)[0]);
            if (!alive()) return;
            right();
            show(Art.svg(`<g class="pop">${Art.thing(theme, K.COLORS[c].id)}</g>`));
            await wait(350);
            if (!alive()) return;
            await both(K.painted(theme, c));
            await wait(300);
            if (!alive()) return;
        }
        finish(id);
    }

    /* ---------- Пузыри: поймай тот, который назвали ---------- */
    async function bubbles() {
        const id = run, alive = () => id === run, all = [0, 1, 2, 3, 4, 5], lanes = 3, time = reads() ? 7 : 9.5;
        mode('bubbles');
        ahead(all.map(phrase), [K.TALK.bubbles]);
        show('');
        deck.innerHTML = '<div class="sky"></div>';
        const sky = deck.firstChild;
        let goal = -1, busy = true;
        // Нужный пузырь всегда где-то в небе. Сначала летят те, что ещё не ловили
        let left = mix(all).slice(0, reads() ? 6 : 5);
        const choose = () => {
            const up = [...sky.children].filter(b => !b.classList.contains('burst')).map(b => Number(b.dataset.card));
            return goal >= 0 && !up.includes(goal) ? goal : pick(left.filter(i => !up.includes(i))) ?? pick(all.filter(i => !up.includes(i)));
        };
        const blow = (lane, lead = 0) => {
            const i = choose(), b = document.createElement('button');
            b.type = 'button';
            b.className = 'bubble';
            b.dataset.card = i;
            b.setAttribute('aria-label', phrase(i)[1]);
            b.style.cssText = `left:${(lane + .5) / lanes * 100}%;animation-duration:${time}s;animation-delay:${-lead * time}s`;
            b.innerHTML = scene(i);
            b.addEventListener('animationend', e => { if (e.target === b && e.animationName === 'rise') { b.remove(); if (alive()) blow(lane); } });
            b.addEventListener('pointerdown', e => { e.preventDefault(); catchIt(b, i, lane); });
            b.addEventListener('click', e => { e.stopPropagation(); if (!e.detail) catchIt(b, i, lane); });   // с клавиатуры
            sky.append(b);
        };
        let won = null;
        async function catchIt(b, i, lane) {
            if (busy || b.classList.contains('burst')) return;
            if (i !== goal) {
                wrong();
                b.classList.add('no');
                setTimeout(() => b.classList.remove('no'), 450);
                if (await say(phrase(i)[0]) && alive() && !busy) { await wait(250); if (alive() && !busy) tell([phrase(goal)[0], '']); }
                return;
            }
            busy = true;
            b.classList.add('burst');
            right();
            setTimeout(() => { b.remove(); if (alive()) blow(lane); }, 350);
            won();
        }
        [.1, .5, .3].forEach((lead, lane) => blow(lane, lead));
        await both(K.TALK.bubbles);
        while (left.length) {
            if (!alive()) return;
            // Просим тот, который уже виден и ещё не скоро улетит, чтобы не ждать пустого неба
            const box = sky.getBoundingClientRect(), near = [...sky.children].filter(b => { const y = (b.getBoundingClientRect().top - box.top) / box.height; return y > .35 && y < .95 && !b.classList.contains('burst'); }).map(b => Number(b.dataset.card)).filter(i => left.includes(i));
            const i = near.length ? pick(near) : left[0];
            left = left.filter(k => k !== i);
            goal = i;
            busy = false;
            show('<b class="ask">?</b>');
            caption(phrase(i)[0]);
            const got = new Promise(ok => { won = ok; });
            tell([phrase(i)[0], '']);
            const nudge = setInterval(() => { if (!alive() || busy) return clearInterval(nudge); tell([phrase(i)[0], '']); }, 7000);
            await Promise.race([got, until(() => false, id)]);
            clearInterval(nudge);
            if (!alive()) return;
            show(scene(i));
            await wait(300);
            if (!alive()) return;
            await both(phrase(i));
            await wait(250);
        }
        if (alive()) finish(id);
    }

    /* ---------- Пары: средние ищут две одинаковые картинки, старшие картинку и слова ---------- */
    async function pairs() {
        const id = run, alive = () => id === run, list = reads() ? [0, 1, 2, 3, 4, 5] : mix([0, 1, 2, 3, 4, 5]).slice(0, 4);
        mode('pairs');
        ahead(list.map(phrase), [K.TALK.pairs]);
        show('');
        const back = '<span class="back"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 14l10 24 26 2-20 17 6 26-22-14-22 14 6-26-20-17 26-2z" fill="#ffcb2e" stroke="#22313a" stroke-width="4" stroke-linejoin="round"/></svg></span>';
        deck.innerHTML = `<div class="cards memo m${list.length * 2}">${mix(list.flatMap(i => [[i, 0], [i, 1]])).map(([i, side], n) => `<button type="button" class="card" data-card="${i}" aria-label="Карточка ${n + 1}"><span class="face">${side && reads() ? label(i) : scene(i)}</span>${back}</button>`).join('')}</div>`;
        let open = [], left = list.length, busy = false;
        await both(K.TALK.pairs);
        if (!alive()) return;
        answer = async (i, el) => {
            if (busy || el.classList.contains('open')) return;
            hand(null);
            el.classList.add('open');
            window.Sound.tick(.5);
            open.push(el);
            show(scene(i));
            caption(phrase(i)[0]);
            if (open.length < 2) return void tell([phrase(i)[0], '']);
            busy = true;
            const [a, b] = open;
            open = [];
            if (a.dataset.card === b.dataset.card) {
                a.classList.add('ok'); b.classList.add('ok');
                right();
                left--;
                last = phrase(i);
                await wait(300);
                if (alive()) await both(phrase(i));
                busy = false;
                if (!left) answer = null;
                return;
            }
            await say(phrase(i)[0]);
            if (!alive()) return;
            await wait(reads() ? 500 : 900);
            a.classList.remove('open'); b.classList.remove('open');
            busy = false;
        };
        hand(deck.querySelector('.card'));
        await until(() => !answer, id);
        if (alive()) finish(id);
    }

    /* ---------- Собери фразу: старшие складывают услышанное из слов ---------- */
    async function build() {
        const id = run, alive = () => id === run;
        mode('build');
        ahead([K.TALK.build]);
        for (let round = 0; round < 4; round++) {
            const i = [0, 1, 2, 3, 4, 5][(round * 2 + Math.floor(Math.random() * 2)) % 6], who = Math.floor(Math.random() * 6), full = K.ask(theme, i, who), list = full[0].split(' ');
            ahead([full]);
            show(Art.talk(theme, i, who));
            caption('');
            let at = 0, misses = 0;
            deck.innerHTML = `<div class="build"><p lang="kk" aria-live="polite">${list.map(() => '<i></i>').join('')}</p><div>${mix(list.map((w, n) => [w, n])).map(([w, n]) => `<button type="button" class="tile" data-card="${n}" lang="kk">${esc(w.replace(/[,?!]/g, ''))}</button>`).join('')}</div></div>`;
            if (!round) { await say(K.TALK.build[1], 'w'); if (!alive()) return; }
            answer = (n, el) => {
                const same = list[n] === list[at];
                if (n !== at && !same) {
                    wrong();
                    el.classList.add('no');
                    setTimeout(() => el.classList.remove('no'), 450);
                    if (++misses % 2 === 0) { hand(deck.querySelector(`.tile[data-card="${at}"]`)); tell([full[0], '']); }
                    return;
                }
                hand(null);
                window.Sound.tick(.5);
                el.disabled = true;
                deck.querySelectorAll('.build i')[at].textContent = list[at];
                if (++at === list.length) answer = null;
            };
            tell([full[0], '']);
            await until(() => !answer, id);
            if (!alive()) return;
            right();
            await wait(350);
            if (!alive()) return;
            await both(full);
            await wait(500);
            if (!alive()) return;
        }
        finish(id);
    }

    /* ---------- Колёса ---------- */
    const TINTS = [['#fffdf6', '#e9f6fa', '#fffdf6', '#e9f6fa', '#fffdf6', '#e9f6fa'], ['#ffc9c2', '#ffe2a3', '#c3ecca', '#b9ebf0', '#c5d9ff', '#e6d0ff']];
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
            return `<path d="M${xy(from, i * 60 - 30)}L${xy(to, i * 60 - 30)}A${to} ${to} 0 0 1 ${xy(to, i * 60 + 30)}L${xy(from, i * 60 + 30)}A${from} ${from} 0 0 0 ${xy(from, i * 60 - 30)}Z" fill="${TINTS[k][i]}" stroke="#22313a" stroke-width="1.6"/>
                <g transform="rotate(${i * 60}) translate(${-size / 2} ${-mid - size / 2}) scale(${size / 100})">${k ? Art.person(i) : Art.sceneArt(t, i)}</g>`;
        }).join('');
        deck.innerHTML = `<div class="wheel" role="group" aria-label="Колёса с картинками"><i class="rim"></i>${pos.map((_, k) => `<canvas class="ring" data-ring="${k}" role="slider" tabindex="0" aria-label="Кольцо ${k + 1}" aria-valuemin="1" aria-valuemax="6"></canvas>`).join('')}
            <svg ${box} aria-hidden="true"><circle r="${core - 1}" fill="#ffcb2e" stroke="#22313a" stroke-width="2"/><path class="frame" d="M${xy(core, -30)}L${xy(99, -30)}A99 99 0 0 1 ${xy(99, 30)}L${xy(core, 30)}"/><path d="M-8 -103h16l-8 13z" class="arrow"/></svg></div>`;
        const svg = deck.querySelector('.wheel'), rings = [...svg.querySelectorAll('.ring')];
        const side = Math.round(svg.clientWidth * Math.min(2, window.devicePixelRatio || 1));
        rings.forEach((c, k) => {
            c.width = c.height = side;
            const img = new Image();
            img.onload = () => c.getContext('2d').drawImage(img, 0, 0, side, side);
            img.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" ${box}><style>.eye-shut,.sleeping .eye-open{display:none}.sleeping .eye-shut{display:inline}</style>${disc(k)}</svg>`)}`;
        });
        const paint = k => {
            rings[k].style.transform = `rotate(${pos[k] * 60}deg)`;
            rings[k].setAttribute('aria-valuenow', at()[k] + 1);
            rings[k].setAttribute('aria-valuetext', nameOf(k, at()[k]));
        };
        const picture = () => { show(Art.talk(t, ...at())); caption(sayOf(at())[0]); };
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
            const goal = target, ok = await tell(age.id === 'small' ? sayOf(goal) : [sayOf(goal)[0], tries > 3 ? sayOf(goal)[1] : '']);
            if (!ok || !alive() || target !== goal) return;
            if (tries > 3) hint();
            nudge = setTimeout(() => { if (alive() && target === goal && !drag) { tries++; call(); hint(); } }, 9000);
        };
        const spin = (k, by) => { pos[k] = Math.round(pos[k]) + by; rings[k].classList.add('soft'); paint(k); window.Sound.tick(.5); settled(); };
        turn = { call: () => target ? call() : both(sayOf(at())) };

        /* Палец: кольцо под ним едет следом, касание подводит картинку под стрелку */
        const polar = e => { const r = svg.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; return { r: Math.hypot(x, y) / r.width * 206, a: Math.atan2(x, -y) / Math.PI * 3 }; };
        svg.addEventListener('pointerdown', e => {
            if (showing || drag || !alive()) return;
            const p = polar(e), k = sizes.findIndex(([from, to]) => p.r >= from && p.r < to + (to === 98 ? 8 : 0));
            if (k < 0) return;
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
            if (d && ring && !showing) { e.preventDefault(); spin(Number(ring.dataset.ring), d); }
        });

        // Сначала меняется одно кольцо, потом оба. Чем старше, тем больше заданий
        (async () => {
            rings.forEach((_, k) => paint(k));
            picture();
            ahead([K.TALK.wheel, K.TALK.good, K.TALK.great, K.TALK.free]);
            showing = true;
            hand(deck.querySelector('.wheel'), 'turn', 77);
            await say(K.TALK.wheel[1], 'w');
            showing = false;
            if (!alive()) return;
            hand(null);
            const all = [0, 1], plan = age.id === 'small' ? [[0], [0], [1]] : age.id === 'middle' ? [[0], [1], all, all] : [[0], all, all, all, all];
            for (const change of plan) {
                const now = at(), goal = now.map((v, k) => change.includes(k) ? (v + 1 + Math.floor(Math.random() * 5)) % 6 : v);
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
                $('picture').classList.add('happy');
                showing = true;
                await wait(450);
                if (alive()) await both(sayOf(goal));
                showing = false;
                if (!alive()) return;
                deck.querySelector('.wheel')?.classList.remove('won');
                $('picture').classList.remove('happy');
                await wait(250);
                if (!alive()) return;
            }
            await finish(id, true);
            if (!alive()) return;
            last = sayOf(at());
            await say(K.TALK.free[1], 'w');
        })();
    }

    /* ---------- Нажатия ---------- */
    document.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.id === 'play') { girl.live(true); return home(true); }
        if (b.id === 'home') { b.classList.remove('call'); return home(); }
        if ('ages' in b.dataset) return ages();
        if (b.dataset.age) return setAge(b.dataset.age, b);
        if (b.id === 'again') { if (step === 'wheel') turn?.call(); else if (last) both(last); return; }
        if (b.dataset.theme) return open(b.dataset.theme);
        if (b.dataset.step) return go(b.dataset.step);
        if (b.dataset.card) {
            answer?.(Number(b.dataset.card), b);
            return;
        }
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
        Promise.race([sound.resume().catch(() => {}), wait(500)]).then(() => { if (sound.state === 'running' && document.body.dataset.mode === 'start') { girl.live(true); home(true); } });
    }
})();
