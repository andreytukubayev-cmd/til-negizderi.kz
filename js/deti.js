// Раздел малышей: ведущая называет картинку, ребёнок повторяет, находит её на слух и складывает фразы на колёсах.
// Ни одной обязательной надписи: что делать, говорит голос и показывает рука.
(() => {
    const K = window.Kids, Art = window.KidsArt, $ = id => document.getElementById(id), deck = $('deck');
    const wait = ms => new Promise(r => setTimeout(r, ms)), pick = list => list[Math.floor(Math.random() * list.length)];
    const mix = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

    /* ---------- Звёзды: выученные кольца слов и собранные колёса. Только в этом браузере ---------- */
    const KEY = 'tn_kids';
    let done = new Set();
    try { done = new Set(JSON.parse(localStorage.getItem(KEY)) || []); } catch { /* начинаем заново */ }
    const keep = () => { try { localStorage.setItem(KEY, JSON.stringify([...done])); } catch { /* без памяти игра тоже идёт */ } };
    // Звери общие для нескольких миров: выученное один раз второй раз не проходим
    const keyOf = (w, step) => step === 'wheel' ? `wheel:${w.id}` : `words:${w.rings[step].kind}`;
    const isDone = (w, step) => done.has(keyOf(w, step));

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
    let run = 0, player = null, voice = 0;
    function hush() { voice++; player?.stop(); player = null; girl.hush(); $('screen').classList.remove('repeat'); }
    // Договорила до конца: true. Прервали: false
    async function say(text, who = 'f') {
        if (!text) return true;
        hush();
        const id = voice, name = K.audioName(text, who);
        try {
            const blob = await load(text, who);
            if (id !== voice) return false;
            await new Promise((ok, no) => window.Sound.play(blob, { onEnd: ok, alive: () => id === voice }).then(p => {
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
    const both = async ([kk, ru]) => await say(kk) && (!kk || !ru || (await wait(180), true)) && await say(ru, 'w');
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
    const mode = name => { document.body.dataset.mode = name; hand(null); };
    const starSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.600 7.100.8-5.300 4.800 1.500 7L12 17.600 5.700 21.200l1.500-7L1.900 9.400 9 8.600z"/></svg>';

    /* ---------- Начало и выбор мира ---------- */
    let world = null, step = null, screenLock = 0;
    const COVER = {
        colors: () => Art.trio(), numbers: () => Art.picture('numbers', [0, 2]), actions: () => Art.picture('actions', [1, 5]), feed: () => Art.picture('feed', [2, 5]),
        big: () => `<svg viewBox="-50 -50 100 100" aria-hidden="true">${[48, 33, 18].map((r, k) => [0, 1, 2, 3, 4, 5].map(i => { const a = (i * 60 + k * 30) * Math.PI / 180, b = a + Math.PI / 3; return `<path d="M0 0L${r * Math.cos(a)} ${r * Math.sin(a)}A${r} ${r} 0 0 1 ${r * Math.cos(b)} ${r * Math.sin(b)}Z" fill="${['#f0473a', '#ffcb2e', '#4cbf63', '#3f86f2', '#a24fd0', '#ff8a2b'][(i + k * 2) % 6]}" stroke="#22313a" stroke-width="1.500"/>`; }).join('')).join('')}<circle r="6" fill="#22313a"/></svg>`
    };
    function start() {
        mode('start');
        deck.innerHTML = '<button type="button" id="play" aria-label="Начать"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></button><button type="button" class="adults" data-adults>Взрослым</button>';
        ahead([K.TALK.hello]);
    }
    async function home(greet) {
        hush();
        const id = ++run;
        world = step = null;
        mode('home');
        show('');
        $('steps').innerHTML = '';
        deck.innerHTML = `<div class="worlds">${K.WORLDS.map(w => {
            const steps = K.stepsOf(w);
            return `<button type="button" class="world w-${w.id}" data-world="${w.id}" aria-label="${w.ru}">${COVER[w.id]()}<span class="stars">${steps.map(s => `<i class="${isDone(w, s) ? 'on' : ''}">${starSvg}</i>`).join('')}</span></button>`;
        }).join('')}</div><button type="button" class="adults" data-adults>Взрослым</button>`;
        ahead(K.WORLDS.map(w => [w.kk, w.ru]));
        const next = K.WORLDS.find(w => K.stepsOf(w).some(s => !isDone(w, s)));
        if (!greet || !await tell(K.TALK.hello) || id !== run) return;
        if (next) hand(deck.querySelector(`[data-world=${next.id}]`));
    }
    function steps() {
        $('steps').innerHTML = K.stepsOf(world).map(s => `<button type="button" data-step="${s}" class="${s === step ? 'now' : ''} ${isDone(world, s) ? 'done' : ''}" aria-label="${s === 'wheel' ? 'Колёса' : 'Слова'}" ${s === step ? 'aria-current="step"' : ''}>${s === 'wheel' ? COVER.big() : Art.svg(Art.word(world.rings[s].kind, s ? 1 : 0))}${isDone(world, s) ? starSvg : ''}</button>`).join('');
    }
    async function open(id) {
        hush();
        const mine = ++run;
        world = K.WORLDS.find(w => w.id === id);
        hand(null);
        deck.querySelector(`[data-world=${id}]`)?.classList.add('chosen');
        await both([world.kk, world.ru]);
        if (mine !== run) return;
        go(K.stepsOf(world).find(s => !isDone(world, s)) ?? 'wheel');
    }
    function go(next) {
        $('home').classList.remove('call');
        hush();
        run++;
        step = next;
        steps();
        if (next === 'wheel') wheels(); else words(next);
    }
    // Фразу внутри шага могут прервать (ребёнок нажал динамик), занятие при этом идёт дальше. Обрывает его только смена run
    // Шаг пройден: звезда, похвала и сразу следующий
    async function finish(id) {
        const fresh = !isDone(world, step);
        done.add(keyOf(world, step));
        keep();
        steps();
        win();
        party();
        await both(pick([K.TALK.good, K.TALK.great]));
        if (id !== run) return false;
        await wait(fresh ? 400 : 200);
        return id === run;
    }

    /* ---------- Слова: послушать, повторить, найти ---------- */
    let answer = null;
    async function words(n) {
        const id = run, ring = world.rings[n], name = i => [K.big(ring.words[i].kk), K.wordRu(ring, ring.words[i])];
        const draw = i => Art.svg(Art.word(ring.kind, i));
        mode('words');
        ahead(ring.words.map((_, i) => name(i)), [K.TALK.repeat, K.TALK.find]);
        const cards = (list, hot) => {
            deck.innerHTML = `<div class="cards n${list.length}">${list.map(i => `<button type="button" class="card ${i === hot ? 'hot' : ''}" data-card="${i}" aria-label="${name(i)[1]}">${draw(i)}</button>`).join('')}</div>`;
        };
        const alive = () => id === run;
        for (const part of [[0, 1, 2], [3, 4, 5]]) {
            answer = null;
            // Знакомство: по-казахски, по-русски, и тишина, чтобы ребёнок повторил
            for (const i of part) {
                cards(part, i);
                show(draw(i));
                if (i === 0) { await say(K.TALK.repeat[1], 'w'); if (!alive()) return; }
                last = name(i);
                await both(name(i));
                if (!alive()) return;
                $('screen').classList.add('repeat');
                await wait(1700);
                if (!alive()) return;
                $('screen').classList.remove('repeat');
            }
            // Поиск на слух. Ошибка ничего не отнимает
            const pool = part[0] ? [0, 1, 2, 3, 4, 5] : part;
            if (!part[0]) { show(''); cards(pool); await say(K.TALK.find[1], 'w'); if (!alive()) return; }
            for (const i of mix(part)) {
                show('<b class="ask">?</b>');
                cards(mix(pool));
                let misses = 0;
                const question = [ring.ask(ring.words[i]), ''];
                const found = new Promise(ok => {
                    answer = { i, async hit(k, el) {
                        if (k === i) { answer = null; hand(null); el.classList.add('ok'); return ok(); }
                        misses++;
                        wrong();
                        el.classList.add('no');
                        setTimeout(() => el.classList.remove('no'), 500);
                        // Сначала говорим, что он нажал, потом повторяем вопрос
                        if (!await say(name(k)[0]) || !alive() || !answer) return;
                        await wait(250);
                        if (!alive() || !answer) return;
                        if (misses > 1) hand(deck.querySelector(`[data-card="${i}"]`));
                        tell(question);
                    } };
                });
                tell(question);
                const nudge = setInterval(() => { if (!alive() || !answer) return clearInterval(nudge); tell(question); if (++misses > 1) hand(deck.querySelector(`[data-card="${i}"]`)); }, 9000);
                await Promise.race([found, new Promise(ok => { const t = setInterval(() => { if (!alive()) { clearInterval(t); ok(); } else if (!answer) clearInterval(t); }, 300); })]);
                clearInterval(nudge);
                if (!alive()) return;
                show(draw(i));
                right();
                await wait(350);
                if (!alive()) return;
                await both(name(i));
                await wait(300);
                if (!alive()) return;
            }
        }
        if (!await finish(id)) return;
        go(K.stepsOf(world).find(s => !isDone(world, s)) ?? 'wheel');
    }

    /* ---------- Колёса ---------- */
    const TINTS = [['#ffc9c2', '#ffe2a3', '#c3ecca', '#b9ebf0', '#c5d9ff', '#e6d0ff'], ['#fffdf6', '#f3ece0', '#fffdf6', '#f3ece0', '#fffdf6', '#f3ece0'], ['#d9f0f7', '#f2fbfe', '#d9f0f7', '#f2fbfe', '#d9f0f7', '#f2fbfe']];
    const SIZES = { 2: [[56, 98, 37], [17, 56, 29]], 3: [[66, 98, 30], [39, 66, 23], [12, 39, 18]] };
    let turn = null;   // положение колец: сколько секторов прокручено
    function wheels() {
        const id = run, w = world, sizes = SIZES[w.rings.length], pos = w.rings.map(() => 0), alive = () => id === run;
        const at = () => pos.map(p => ((Math.round(-p) % 6) + 6) % 6);
        mode('wheel');
        const xy = (r, deg) => [r * Math.sin(deg * Math.PI / 180), -r * Math.cos(deg * Math.PI / 180)].map(v => v.toFixed(2)).join(' '), core = sizes.at(-1)[0];
        // Каждое кольцо рисуется на холст один раз и дальше только поворачивается: SVG-секторы на слабых телефонах давали цветной шум
        const box = 'viewBox="-103 -103 206 206"', disc = k => w.rings[k].words.map((_, i) => {
            const [from, to, size] = sizes[k], mid = (from + to) / 2;
            return `<path d="M${xy(from, i * 60 - 30)}L${xy(to, i * 60 - 30)}A${to} ${to} 0 0 1 ${xy(to, i * 60 + 30)}L${xy(from, i * 60 + 30)}A${from} ${from} 0 0 0 ${xy(from, i * 60 - 30)}Z" fill="${TINTS[k][i]}" stroke="#22313a" stroke-width="1.6"/>
                <g transform="rotate(${i * 60}) translate(${-size / 2} ${-mid - size / 2}) scale(${size / 100})">${Art.word(w.rings[k].kind, i)}</g>`;
        }).join('');
        deck.innerHTML = `<div class="wheel" role="group" aria-label="Колёса с картинками"><i class="rim"></i>${w.rings.map((_, k) => `<canvas class="ring" data-ring="${k}" role="slider" tabindex="0" aria-label="Кольцо ${k + 1}" aria-valuemin="1" aria-valuemax="6"></canvas>`).join('')}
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
            rings[k].setAttribute('aria-valuetext', K.wordRu(w.rings[k], w.rings[k].words[at()[k]]));
        };
        const picture = () => show(Art.picture(w.id, at()));
        let target = null, tries = 0, solved = null, nudge = 0, drag = null, showing = false;
        const settled = async () => {
            picture();
            const now = at(), phrase = w.say(now);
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
            const goal = target, ok = await tell(w.say(goal));
            if (!ok || !alive() || target !== goal) return;
            if (tries > 3) hint();
            nudge = setTimeout(() => { if (alive() && target === goal && !drag) { tries++; call(); hint(); } }, 9000);
        };
        const spin = (k, by) => { pos[k] = Math.round(pos[k]) + by; rings[k].classList.add('soft'); paint(k); window.Sound.tick(.5); settled(); };
        turn = { call: () => target ? call() : both(w.say(at())) };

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

        // Четыре задания: сначала меняется одно кольцо, потом все
        (async () => {
            rings.forEach((_, k) => paint(k));
            picture();
            ahead([K.TALK.turn, K.TALK.yes, K.TALK.good, K.TALK.great, K.TALK.free]);
            showing = true;
            hand(deck.querySelector('.wheel'), 'turn', 77);
            await say(K.TALK.turn[1], 'w');
            showing = false;
            if (!alive()) return;
            hand(null);
            const all = rings.map((_, k) => k), plan = [[all.at(-1)], [0], all, all];
            for (const change of plan) {
                const now = at(), goal = now.map((v, k) => change.includes(k) ? (v + 1 + Math.floor(Math.random() * 5)) % 6 : v);
                tries = 0;
                const won = new Promise(ok => { solved = ok; });
                target = goal;
                ahead([w.say(goal)]);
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
                if (alive()) await both(w.say(goal));
                showing = false;
                if (!alive()) return;
                deck.querySelector('.wheel')?.classList.remove('won');
                $('picture').classList.remove('happy');
                await wait(250);
                if (!alive()) return;
            }
            if (!await finish(id)) return;
            last = w.say(at());
            $('home').classList.add('call');
            await say(K.TALK.free[1], 'w');
        })();
    }

    /* ---------- Нажатия ---------- */
    document.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.id === 'play') { girl.live(true); return home(true); }
        if (b.id === 'home') { b.classList.remove('call'); return home(); }
        if (b.id === 'again') { if (step === 'wheel') turn?.call(); else if (last) both(last); return; }
        if (b.dataset.world) return open(b.dataset.world);
        if (b.dataset.step) return go(b.dataset.step === 'wheel' ? 'wheel' : Number(b.dataset.step));
        if (b.dataset.card) {
            const i = Number(b.dataset.card);
            if (answer) return answer.hit(i, b);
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
        if (document.hidden) { hush(); run++; } else if (step === null) home(); else go(step);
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
