// «Весёлый казахский»: угадать смысл, послушать, узнать на слух, собрать на колёсах, посмотреть разговор.
(() => {
    const F = window.FunCore || FunCore, Art = window.FunArt, $ = id => document.getElementById(id), deck = $('deck'), screen = $('screen');
    const wait = ms => new Promise(r => setTimeout(r, ms)), pick = l => l[Math.floor(Math.random() * l.length)];
    const mix = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

    /* ---------- Пройденное: только в этом браузере. tn_level0 читает первый экран сайта ---------- */
    let done = new Set();
    try { done = new Set(JSON.parse(localStorage.getItem('tn_zero')) || []); } catch { /* начинаем заново */ }
    const keep = (key, value) => { try { localStorage.setItem(key, value); } catch { /* без памяти занятие тоже идёт */ } };
    let part = 0;   // доля текущего мира, 0..1
    function steps(now) {
        $('steps').innerHTML = F.WORLDS.map(w => `<li><i style="width:${done.has(w.id) ? 100 : w === now ? Math.round(part * 100) : 0}%"></i></li>`).join('');
        $('steps').setAttribute('aria-label', `Пройдено ${done.size} из ${F.WORLDS.length}`);
    }

    /* ---------- Голос и персонажи ---------- */
    const actors = { m: window.Talker.create('guy'), f: window.Talker.create('girl') };
    screen.querySelector('.near').append(actors.m.canvas);
    screen.querySelector('.far').insertBefore(actors.f.canvas, $('ride'));
    let place = '';
    function setPlace(name) {
        if (place === name) return;
        place = name;
        const [near, far, up] = window.Places.VIEWS[name];
        for (const [side, at] of [['near', near], ['far', far]]) {
            const img = screen.querySelector(`.${side} .place`);
            img.src = `scene/bg_${name}.webp`;
            img.style.top = `${-up * 100}%`;
            img.style.objectPosition = `${Math.min(100, Math.max(0, (at - .1) / .8 * 100))}% 50%`;
        }
    }
    let sound = localStorage.getItem('tn_sound') !== '0';
    const sounds = new Map();
    function load(text, voice) {
        const name = F.fileOf(text, voice);
        if (!sounds.has(name)) sounds.set(name, fetch(`audio/veselo/${name}.mp3`, { priority: 'high' }).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).catch(e => { sounds.delete(name); throw e; }));
        return sounds.get(name);
    }
    const ahead = (...phrases) => phrases.forEach(p => { load(p.kk, p.who).catch(() => {}); load(p.ru, F.voiceRu(p.who)).catch(() => {}); });
    let run = 0, voice = 0, player = null, release = null;
    function hush() {
        voice++;
        player?.stop();
        player = null;
        Object.values(actors).forEach(a => { a.hush(); a.live(false); });
        screen.dataset.focus = '';
        release?.();
        release = null;
    }
    // Договорил до конца: true. Прервали: false
    async function say(text, who, begin) {
        hush();
        const id = voice, actor = actors[who === 'm' || who === 'r' ? 'm' : 'f'], name = F.fileOf(text, who);
        const start = () => { screen.dataset.focus = actor === actors.m ? 'm' : 'f'; actor.live(true); begin?.(); begin = null; };
        const silent = async () => { start(); actor.speak(text, text.length * .075); await Promise.race([wait(Math.max(900, text.length * 75)), new Promise(ok => { release = ok; })]); };
        try {
            if (!sound) await silent();
            else {
                const blob = await load(text, who);
                if (id !== voice) return false;
                await new Promise((ok, no) => {
                    release = ok;
                    window.Sound.play(blob, { onEnd: ok, alive: () => id === voice }).then(p => {
                        if (!p) return ok();
                        player = p;
                        start();
                        actor.speak(text, 0, { name, player: p });
                    }, no);
                });
            }
        } catch (e) {
            console.warn('Голос:', e.message);
            if (id === voice) await silent();
        }
        if (id !== voice) return false;
        hush();
        return true;
    }

    /* ---------- Слова под экраном ---------- */
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const painted = parts => parts.map((t, i) => `<span class="p${i}">${esc(t)}</span>`).join('');
    function write(parts, ru = '') {
        $('kk').innerHTML = painted(parts);
        $('kk').classList.toggle('long', parts.join('').length > 22);
        $('ru').textContent = ru;
        const now = deck.querySelector('.now span');
        if (now) now.innerHTML = painted(parts);
    }
    // Задание на месте фразы: крупно, на жёлтом. Появляется заново на каждое задание
    function goalOf(p) {
        $('said').classList.remove('asking');
        if (!p) return;
        const b = $('goal').querySelector('b');
        b.textContent = p.ru;
        b.classList.toggle('long', p.ru.length > 22);
        void $('said').offsetWidth;
        $('said').classList.add('asking');
    }
    let last = null;
    const replay = p => { last = p; $('again').disabled = !p; };
    // По-казахски, потом по-русски
    async function tell(p, { quiet } = {}) {
        if (!await say(p.kk, p.who, () => write(p.parts || [p.kk], quiet ? '' : '\u00a0'))) return false;
        if (quiet) return true;
        await wait(150);
        return say(p.ru, F.voiceRu(p.who), () => { $('ru').textContent = p.ru; });
    }

    function tones(notes, type = 'sine', volume = .12) {
        if (!sound) return;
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
    const right = () => tones([[659, 0, .2], [988, .11, .4]]), wrong = () => tones([[247, 0, .16], [208, .13, .24]], 'triangle'), win = () => tones([[523, 0, .25], [659, .13, .25], [784, .26, .25], [1047, .39, .7]]);
    const click = () => { if (sound) window.Sound.tick(.5); };
    function hand(el, radius) {
        const h = $('hand');
        h.hidden = !el;
        if (!el) return;
        const r = el.getBoundingClientRect();
        h.style.setProperty('--r', `${radius * r.width / 206}px`);
        h.style.left = `${r.left + r.width / 2}px`;
        h.style.top = `${r.top + r.height / 2}px`;
    }
    window.addEventListener('resize', () => hand(null));

    /* ---------- Начало ---------- */
    const mode = name => { goalOf(null); document.body.dataset.mode = name; hand(null); replay(null); screen.classList.remove('riding'); $('ride').hidden = true; };
    const next = () => F.WORLDS.find(w => !done.has(w.id));
    function start() {
        run++;
        hush();
        part = 0;
        mode('start');
        steps();
        setPlace('campus');
        const go = next(), fresh = !done.size;
        deck.innerHTML = `<section class="card"><h1>Весёлый казахский</h1>
            <p>${fresh ? 'Вы уже знаете много казахских слов: кафе, такси, телефон, космонавт. Осталось добавить хвостик, и получится настоящая казахская фраза.' : go ? `Пройдено ${done.size} из ${F.WORLDS.length}.` : 'Всё пройдено. Любую часть можно повторить.'}</p>
            ${fresh ? '' : `<ul class="worlds">${F.WORLDS.map(w => `<li><button type="button" class="${done.has(w.id) ? 'done' : ''}" data-world="${w.id}">${w.name}</button></li>`).join('')}</ul>`}
            <div class="end">${go ? `<button type="button" class="btn" data-world="${go.id}">${fresh ? 'Начать' : `Дальше: ${go.name}`}</button>` : '<a class="btn" href="/">Дальше: короткие фразы</a>'}</div></section>`;
        const first = go || F.WORLDS[0];
        load(first.lead, 'r').catch(() => {});
        ahead(F.phrase(first, first.joke.at));
    }

    /* ---------- Один мир от начала до конца ---------- */
    const GONE = Symbol('ушли');
    async function play(w) {
        const id = ++run, here = async p => { const v = await p; if (id !== run) throw GONE; return v; };
        const speak = key => here(say(F.TALK[key], 'r'));
        const go = n => { part = n; steps(w); };
        hush();
        mode('play');
        setPlace(w.place);
        go(.03);
        write([''], '');
        try {
            await joke(w, here, speak);
            go(.2);
            if (!w.rings) { await listen(w, here, speak); go(.35); await ear(w, here, speak, n => go(.35 + n * .07)); }
            await wheels(w, here, speak, n => go(.63 + n * .1));
            if (w.talk) await talk(w, here, speak);
            done.add(w.id);
            keep('tn_zero', JSON.stringify([...done]));
            if (w.rings) keep('tn_level0', '1');
            steps();
            win();
            await finish(w, here, speak);
        } catch (e) { if (e !== GONE) throw e; }
    }
    const showRide = (w, at) => {
        if (!w.rings) return;
        screen.classList.add('riding');
        $('ride').hidden = false;
        $('ride').innerHTML = Art.ride(...at.map((i, k) => w.rings[k][i].id));
    };
    // Вопрос с вариантами. Возвращает, с первого ли раза; при ошибке зовёт miss
    const choose = (title, list, answer, miss) => new Promise(ok => {
        deck.innerHTML = `<section class="card"><h2>${title}</h2><div class="pick">${list.map(t => `<button type="button">${esc(t)}</button>`).join('')}</div></section>`;
        let clean = true;
        deck.querySelectorAll('.pick button').forEach((b, i) => b.addEventListener('click', () => {
            if (b.classList.contains('no') || deck.querySelector('.pick .ok')) return;
            if (list[i] === answer) { b.classList.add('ok'); right(); return ok(clean); }
            b.classList.add('no');
            wrong();
            clean = false;
            if (miss?.(i, () => deck.querySelectorAll('.pick button').forEach((x, n) => { if (list[n] === answer) x.classList.add('ok'); }))) ok(false);
        }));
    });
    async function joke(w, here, speak) {
        const p = F.phrase(w, w.joke.at);
        const plain = p.ru.replace(/[.!]$/, '');   // точка не должна выдавать ответ
        ahead(p);
        deck.innerHTML = `<section class="card"><h1>${w.name}</h1><p>${w.lead}</p></section>`;
        await here(say(w.lead, 'r'));
        await here(tell(p, { quiet: true }));
        // Ответ на экране не мешает думать: спрашиваем сразу, голос идёт параллельно
        const asked = choose(F.TALK.joke, mix([plain, ...w.joke.wrong]), plain, (_, open) => { open(); return true; });
        replay(p);
        say(F.TALK.joke, 'r');
        const guessed = await here(asked);
        replay(null);
        $('ru').textContent = p.ru;
        showRide(w, w.joke.at);
        await here(wait(250));
        await speak(guessed ? (done.size ? 'yes' : 'known') : 'truth');
        await here(tell(p));
        await here(wait(400));
    }
    async function listen(w, here, speak) {
        const list = w.tails.map((_, k) => F.phrase(w, [w.joke.at[0], k]));
        ahead(...list);
        deck.innerHTML = `<section class="card"><h2>Слушайте и повторяйте вслух</h2><ul class="tails">${list.map(p => `<li><b lang="kk">${esc(p.parts[0])}<span>${esc(p.parts[1])}</span></b><small>${esc(p.ru)}</small></li>`).join('')}</ul><p class="turn">Теперь вы, вслух<i></i></p></section>`;
        write(['']);
        await speak('listen');
        for (const [k, p] of list.entries()) {
            deck.querySelectorAll('.tails li')[k].classList.add('on');
            await here(tell(p));
            deck.querySelector('.turn').classList.add('on');
            await here(wait(2300));
            deck.querySelector('.turn').classList.remove('on');
        }
    }
    async function ear(w, here, speak, step) {
        const others = mix(w.words.map((_, i) => i).filter(i => i !== w.joke.at[0])).slice(0, 4), tails = mix([0, 1, 2]);
        const list = others.map((i, n) => [i, n < 3 ? tails[n] : pick([0, 1, 2])]);
        write(['?']);
        deck.innerHTML = '<section class="card"><h2>Что он говорит?</h2></section>';
        await speak('ear');
        for (const [n, at] of list.entries()) {
            const p = F.phrase(w, at), options = mix([0, 1, 2]).map(k => F.phrase(w, [at[0], k]));
            ahead(...options);
            write(['?']);
            const hear = () => say(p.kk, p.who);
            const asked = choose(`Что ${p.who === 'm' ? 'он' : 'она'} говорит?`, options.map(o => o.ru), p.ru, i => {
                // Как звучало бы то, что выбрали, и ещё раз вопрос
                (async () => { const mine = run; if (await say(options[i].kk, options[i].who, () => write(options[i].parts, options[i].ru)) && (await wait(300), mine === run && !deck.querySelector('.ok'))) { write(['?']); hear(); } })();
            });
            last = { hear };
            $('again').disabled = false;
            hear();
            await here(asked);
            replay(null);
            await here(wait(250));
            await here(tell(p));
            step(n + 1);
            await here(wait(350));
        }
    }
    async function talk(w, here, speak) {
        deck.innerHTML = '<section class="card"><h2>Разговор</h2><ul class="tails"></ul></section>';
        write(['']);
        mode('play');
        await speak('talk');
        for (const [who, kk, ru] of w.talk) {
            const li = document.createElement('li');
            li.className = 'on';
            li.innerHTML = `<b lang="kk">${esc(kk)}</b><small>${esc(ru)}</small>`;
            deck.querySelector('.tails').append(li);
            deck.querySelector('.card').scrollTop = 1e4;
            await here(tell({ kk, ru, who }));
            await here(wait(450));
        }
    }
    async function finish(w, here, speak) {
        const go = next() || null;
        mode('play');
        write(['Жарайсың!'], 'Молодец!');
        if (w.rings) setPlace('campus');
        deck.innerHTML = `<section class="card">${w.rings ? `<h1>Вы уже говорите по-казахски!</h1><p>Из слов, которые вы и так знали, складывается ${F.total} казахских фраз.</p>` : `<h1>Получилось!</h1><p>На этих колёсах ${F.combos(w).length} казахских фраз, и вы их понимаете.</p>`}
            <div class="end pick">${go ? `<a class="btn" href="#" data-world="${go.id}">Дальше: ${go.name}</a>` : '<a class="btn" href="/">Дальше: короткие фразы</a>'}<a class="btn ghost" href="#" data-free="${w.id}">Покрутить ещё</a></div></section>`;
        if (go) { load(go.lead, 'r').catch(() => {}); ahead(F.phrase(go, go.joke.at)); }
        if (w.rings) await speak('end');
    }

    /* ---------- Колёса: каждое кольцо рисует процессор на своём холсте, дальше оно только поворачивается ---------- */
    const COLORS = [['#ff7466', '#ffb52e', '#5ccf72', '#22c3d1', '#5b9bff', '#c184ff'], ['#ffcd6e', '#8fe09e', '#6fdae3', '#91bcff', '#d6adff', '#ffa197'], ['#bbedc4', '#a9eaf0', '#bdd6ff', '#e6ceff', '#ffc9c3', '#ffe2a6']];
    const SIZES = { 2: [[63, 99], [13, 63]], 3: [[77, 99], [46, 77], [13, 46]] };
    const FONT = "'Segoe UI', system-ui, 'Noto Sans', sans-serif";
    let turn = null;
    function arc(ctx, text, r, room, size, weight, color) {
        const width = s => { ctx.font = `${weight} ${s}px ${FONT}`; return ctx.measureText(text).width; };
        const s = Math.min(size, size * room / width(size)), all = width(s);
        ctx.fillStyle = color;
        let at = 0;
        for (const c of text) {
            const before = ctx.measureText(text.slice(0, at)).width, w = ctx.measureText(c).width;
            ctx.save();
            ctx.rotate((before + w / 2 - all / 2) / r);
            ctx.fillText(c, -w / 2, -r);
            ctx.restore();
            at += c.length;
        }
    }
    // texts(k) даёт подписи кольца: [по-казахски, по-русски]
    function device(w, pos, task) {
        const sizes = F.sizes(w), radii = SIZES[sizes.length], unit = sizes.map(n => 360 / n);
        const at = () => pos.map((p, k) => ((Math.round(-p) % sizes[k]) + sizes[k]) % sizes[k]);
        const texts = k => w.rings ? w.rings[k].map(x => [x.kk, k ? x.ru : '']) : k ? w.tails.map((t, i) => [w.words[at()[0]].t[i], t.ru]) : w.words.map(x => [x.kk, '']);
        const xy = (r, deg) => `${(r * Math.sin(deg * Math.PI / 180)).toFixed(2)} ${(-r * Math.cos(deg * Math.PI / 180)).toFixed(2)}`, half = unit.map(u => u / 2);
        const names = w.rings ? ['Кто едет', 'На чём', 'Куда'] : ['Слово', 'Хвостик'];
        deck.innerHTML = `<div class="device"><p class="task">${task}</p><div class="room"><div class="wheel" role="group" aria-label="Колёса">${sizes.map((n, k) => `<canvas class="ring" data-ring="${k}" role="slider" tabindex="0" aria-label="${names[k]}" aria-valuemin="1" aria-valuemax="${n}"></canvas>`).join('')}
            <svg viewBox="-103 -103 206 206" aria-hidden="true"><path class="frame" d="${radii.map(([from, to], k) => `M${xy(from, -half[k])}L${xy(to, -half[k])}A${to} ${to} 0 0 1 ${xy(to, half[k])}L${xy(from, half[k])}A${from} ${from} 0 0 0 ${xy(from, -half[k])}`).join('')}"/><circle r="12" fill="#1b2227" stroke="#46545e" stroke-width="2"/><path d="M-7 -103h14l-7 12z" fill="#cb3b25" stroke="#fff" stroke-width="1.5"/></svg></div></div><div class="keys"></div></div>`;
        const el = deck.querySelector('.wheel'), rings = [...el.querySelectorAll('.ring')], side = Math.round(el.clientWidth * Math.min(2, window.devicePixelRatio || 1));
        function draw(k) {
            const c = rings[k];
            if (c.width !== side) c.width = c.height = side;
            const ctx = c.getContext('2d', { willReadFrequently: true }), s = side / 206, [from, to] = radii[k], a = half[k] * Math.PI / 180, top = -Math.PI / 2;
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, side, side);
            texts(k).forEach(([kk, ru], i) => {
                ctx.setTransform(s, 0, 0, s, side / 2, side / 2);
                ctx.rotate(i * unit[k] * Math.PI / 180);
                ctx.beginPath();
                ctx.arc(0, 0, to, top - a, top + a);
                ctx.arc(0, 0, from, top + a, top - a, true);
                ctx.closePath();
                ctx.fillStyle = COLORS[k][i];
                ctx.fill();
                ctx.strokeStyle = '#14202a';
                ctx.lineWidth = 1.4;
                ctx.stroke();
                const r = ru ? from + (to - from) * .56 : (from + to) / 2 - (sizes.length === 2 ? 5 : 4), ring = r => Math.min(a * 2, 1.75) * r - 5;
                arc(ctx, kk, r, ring(r), sizes.length === 2 ? 15 : 12, 800, '#0b161d');
                if (ru) { const low = from + (to - from) * (sizes.length === 2 ? .3 : .22); arc(ctx, ru, low, ring(low), sizes.length === 2 ? 8 : 6.5, 600, '#1d3039'); }
            });
        }
        const paint = k => {
            rings[k].style.transform = `rotate(${pos[k] * unit[k]}deg)`;
            rings[k].setAttribute('aria-valuenow', at()[k] + 1);
            rings[k].setAttribute('aria-valuetext', texts(k)[at()[k]][0]);
        };
        sizes.forEach((_, k) => { draw(k); paint(k); });
        let shown = at()[0];
        const follow = () => { if (!w.rings && at()[0] !== shown) { shown = at()[0]; draw(1); paint(1); } };   // хвостики подстраиваются под слово
        const api = { el, at, radii, locked: false, drag: null, settled: () => {}, touched: () => {} };
        const snap = (k, to) => { const from = Math.round(pos[k]); pos[k] = to; rings[k].classList.add('soft'); paint(k); follow(); if (to !== from) click(); write(F.phrase(w, at()).parts); api.settled(); };
        api.spin = list => { list.forEach((to, k) => { pos[k] = Math.round(pos[k]) + 2 * sizes[k] - ((to - at()[k]) % sizes[k]); rings[k].classList.add('soft'); paint(k); }); follow(); click(); };

        const polar = e => { const r = el.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; return { r: Math.hypot(x, y) / r.width * 206, a: Math.atan2(x, -y) * 180 / Math.PI }; };
        el.addEventListener('pointerdown', e => {
            if (api.locked || api.drag) return;
            const p = polar(e), k = radii.findIndex(([from, to]) => p.r >= from && p.r < to + (to === 99 ? 8 : 0));
            if (k < 0) return;
            hand(null);
            api.touched();
            hush();
            try { el.setPointerCapture(e.pointerId); } catch { /* палец уже отпущен */ }
            rings[k].classList.remove('soft');
            pos[k] = Math.round(pos[k]);
            api.drag = { k, a: p.a, first: p.a, start: pos[k], sum: 0, tick: pos[k], id: e.pointerId };
        });
        el.addEventListener('pointermove', e => {
            const d = api.drag;
            if (!d || e.pointerId !== d.id) return;
            const a = polar(e).a;
            let by = a - d.a;
            if (by > 180) by -= 360; else if (by < -180) by += 360;
            d.a = a;
            d.sum += by;
            pos[d.k] = d.start + d.sum / unit[d.k];
            paint(d.k);
            if (Math.round(pos[d.k]) !== d.tick) { d.tick = Math.round(pos[d.k]); click(); navigator.vibrate?.(8); follow(); write(F.phrase(w, at()).parts); }
        });
        const drop = e => {
            const d = api.drag;
            if (!d || e.pointerId !== d.id) return;
            api.drag = null;
            // Короткое касание ставит нажатый сектор под стрелку
            snap(d.k, Math.abs(d.sum) < 6 ? d.start - Math.round(d.first / unit[d.k]) : Math.round(d.start + d.sum / unit[d.k]));
        };
        el.addEventListener('pointerup', drop);
        el.addEventListener('pointercancel', drop);
        el.addEventListener('keydown', e => {
            const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key], ring = e.target.closest('.ring');
            if (d && ring && !api.locked) { e.preventDefault(); api.touched(); hush(); snap(Number(ring.dataset.ring), Math.round(pos[ring.dataset.ring]) + d); }
        });
        return api;
    }
    async function wheels(w, here, speak, step) {
        const sizes = F.sizes(w), pos = sizes.map(() => 0), tasks = 3, used = new Set([w.joke.at.join()]);
        const lamps = n => `<span class="lamps" role="img" aria-label="Собрано ${n} из ${tasks}">${Array.from({ length: tasks }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
        mode('wheel');
        const d = device(w, pos, `<span class="now"><small>Сейчас:</small><span></span></span>${lamps(0)}`);
        write(F.phrase(w, d.at()).parts);
        showRide(w, d.at());
        for (let n = 0; n < tasks; n++) {
            // Сначала меняется одно кольцо, потом все
            const now = d.at();
            let goal;
            do goal = sizes.map((s, k) => n === 0 && k ? now[k] : Math.floor(Math.random() * s)); while (used.has(goal.join()) || goal.join() === now.join() || n && goal.some((g, k) => g === now[k]));
            used.add(goal.join());
            const p = F.phrase(w, goal);
            ahead(p);
            // Сначала взгляд на задание, колёса приглушены. Потом рука показывает, какое кольцо крутить
            const panel = deck.querySelector('.device');
            d.locked = true;
            panel.classList.add('later');
            goalOf(p);
            if (!n) await speak('wheel');
            await here(say(p.ru, F.voiceRu(p.who)));
            panel.classList.remove('later');
            d.locked = false;
            let misses = 0;
            const hint = () => { const at = d.at(), k = goal.findIndex((g, i) => g !== at[i]); if (k >= 0 && !d.drag) hand(d.el, (d.radii[k][0] + d.radii[k][1]) / 2); };
            const ask = () => say(p.ru, 'w' === F.voiceRu(p.who) ? 'w' : 'r');
            last = { hear: ask };
            $('again').disabled = false;
            await here(new Promise((ok, no) => {
                const watch = setInterval(() => { if (run !== mine) { clearInterval(watch); no(GONE); } }, 400), mine = run;
                let idle = 0;
                const nudge = () => { clearTimeout(idle); idle = setTimeout(() => { if (run === mine && !d.locked) { hint(); nudge(); } }, misses > 2 ? 2500 : 9000); };
                d.touched = () => clearTimeout(idle);
                d.settled = async () => {
                    const at = d.at(), q = F.phrase(w, at);
                    showRide(w, at);
                    if (at.join() === goal.join()) { clearInterval(watch); clearTimeout(idle); d.locked = true; return ok(); }
                    misses++;
                    nudge();
                    // Что получилось: слышно, чем оно отличается от нужного
                    await say(q.kk, q.who);
                };
                nudge();
                if (n < 2) hint();
            }));
            d.settled = d.touched = () => {};
            hand(null);
            right();
            goalOf(null);
            d.el.classList.add('won');
            replay(null);
            deck.querySelector('.lamps').outerHTML = lamps(n + 1);
            step(n + 1);
            await here(wait(300));
            await here(tell(p));
            await here(wait(400));
            d.el.classList.remove('won');
            d.locked = false;
        }
    }
    // Без заданий: любое сочетание верное
    function free(w) {
        run++;
        hush();
        part = 0;
        steps();
        mode('wheel');
        setPlace(w.place);
        const pos = F.sizes(w).map(() => 0), go = next();
        write(F.phrase(w, pos.map(() => 0)).parts);
        const d = device(w, pos, '<small>Крутите как хотите, верно любое сочетание</small>');
        deck.querySelector('.keys').innerHTML = `<button type="button" class="btn ghost" data-mix>Крутить всё</button>${go ? `<button type="button" class="btn" data-world="${go.id}">Дальше</button>` : '<a class="btn" href="/">Дальше</a>'}`;
        d.settled = () => { const p = F.phrase(w, d.at()); showRide(w, d.at()); replay(p); tell(p); };
        deck.querySelector('[data-mix]').addEventListener('click', () => {
            const now = d.at();
            let to;
            do to = F.sizes(w).map(s => Math.floor(Math.random() * s)); while (to.every((t, k) => t === now[k]));
            hush();
            d.spin(to);
            d.settled();
        });
        showRide(w, d.at());
        say(F.TALK.free, 'r');
    }

    /* ---------- Нажатия ---------- */
    document.addEventListener('click', e => {
        const b = e.target.closest('[data-world], [data-free]');
        if (!b) return;
        e.preventDefault();
        if (b.dataset.world) play(F.world(b.dataset.world)); else free(F.world(b.dataset.free));
    });
    screen.addEventListener('click', hush);   // касание экрана пропускает речь
    $('again').addEventListener('click', () => { if (last?.hear) last.hear(); else if (last) tell(last); });
    const mute = () => { $('sound').classList.toggle('mute', !sound); $('sound').setAttribute('aria-label', sound ? 'Выключить звук' : 'Включить звук'); };
    $('sound').addEventListener('click', () => { sound = !sound; keep('tn_sound', sound ? '1' : '0'); mute(); });
    mute();
    Object.values(actors).forEach(a => a.load());
    start();
})();
