// Страница ученика: /igra?код. Без входа, нужно только имя. /igra?demo показывает игру без записи результатов.
(() => {
    const K = window.Klass, { esc, wait } = K, $ = id => document.getElementById(id), main = $('main');
    const query = location.search.slice(1), demo = /^demo(=|$)/.test(query) && (query.split('=')[1] || 'stud_stolovaya');
    const code = demo ? '' : query.split('&')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
    const key = `tn_game:${code || 'demo'}`;
    const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => (b % 36).toString(36)).join('');
    let lesson = null, me = null, plan = [], at = 0, training = false, unsent = false;

    const load = () => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
    const keep = () => { if (!demo && !training) try { localStorage.setItem(key, JSON.stringify(me)); } catch { /* без памяти игра тоже идёт */ } };
    const phrase = i => lesson.p[i], voiceOf = i => i >= 6 && i < 12 ? 'f' : 'm';

    /* ---------- Результат уходит учителю по дороге, а не только в конце ---------- */
    let sending = Promise.resolve();
    function send() {
        if (demo || training) return Promise.resolve(true);
        return sending = sending.then(async () => {
            for (const pause of [0, 1500, 4000]) {
                await wait(pause);
                try {
                    await K.api('/api/class', { id: code, pupil: me.pupil, name: me.name, marks: me.marks });
                    unsent = false;
                    return true;
                } catch (e) {
                    unsent = e.message;
                    if (e.status && e.status < 500) break;
                }
            }
            return false;
        });
    }
    window.addEventListener('online', () => { if (unsent && me) send().then(ok => { if (ok && me.marks && !me.marks.includes('-')) finish(); }); });

    /* ---------- Начало ---------- */
    async function start() {
        if (!demo && code.length !== 8) return askCode();
        try {
            lesson = demo ? { theme: demo } : await K.api(`/api/lesson?id=${code}`);
            if (lesson.theme) {
                await K.loadLibrary();
                if (!window.WHEELS_LIBRARY[lesson.theme]) throw new Error('Такой темы нет');
                lesson = { ...lesson, ru: K.titleOf(lesson.theme), p: K.phrasesOf(lesson.theme) };
            }
        } catch (e) {
            main.innerHTML = `<section class="card"><h1>Игра не открылась</h1><p>${esc(e.message)}</p><button class="btn" data-do="again">Попробовать ещё раз</button><button class="btn ghost" data-do="code">Ввести код</button></section>`;
            return;
        }
        $('tv').hidden = false;
        K.makeTv($('tv'), lesson.ru, lesson.theme);
        K.setNoise(.85);
        me = demo ? null : load();
        if (me?.marks && !me.marks.includes('-')) { setPlan(); return finish(); }
        if (me?.marks) return welcome(true);
        welcome(false);
    }
    function askCode() {
        main.innerHTML = `<section class="card"><h1>Верните эфир</h1><form data-form="code"><label>Код игры с экрана или от учителя<input name="code" maxlength="8" autocomplete="off" autocapitalize="none" spellcheck="false" required></label><button class="btn">Открыть игру</button></form><a class="btn ghost" href="/igra?demo">Посмотреть пример</a></section>`;
    }
    function welcome(back) {
        main.innerHTML = `<section class="card hello"><h1>${esc(lesson.ru)}</h1><p>В телевизоре пропали звук и картинка. Верните их: каждый верный ответ убирает часть помех.</p>
            <form data-form="name">${back ? `<p><b>${esc(me.name)}</b>, вы остановились на задании ${K.done(me.marks) + 1} из 18.</p>` : demo ? '' : '<label>Имя и первая буква фамилии<input name="name" maxlength="40" autocomplete="off" required minlength="2" placeholder="Например, Алия К."></label>'}
            <p role="alert"></p><button class="btn">${back ? 'Продолжить' : 'Начать'}</button>${back ? '<button type="button" class="btn ghost" data-do="other">Я другой ученик</button>' : ''}</form></section>`;
    }
    function setPlan() {
        plan = K.plan(lesson.p, me.pupil);
        at = plan.findIndex(t => me.marks[t.i] === '-');
        if (at < 0) at = plan.length;
        lamps();
    }
    function lamps() {
        $('bar').hidden = false;
        $('lamps').innerHTML = plan.map((t, n) => `<i class="${{ 2: 'on', 1: 'half', 0: 'off' }[me.marks[t.i]] || (n === at ? 'now' : '')}"></i>`).join('');
        $('lamps').setAttribute('aria-valuenow', K.done(me.marks));
        $('score').textContent = `${K.points(me.marks)} из ${K.MAX}`;
        K.setNoise(.85 * (1 - K.done(me.marks) / 18));
    }

    /* ---------- Части игры ---------- */
    function roundCard(r) {
        const { name, about } = K.ROUNDS[r];
        for (const t of plan.slice(at, at + 2)) ready(t);
        main.innerHTML = `<section class="card"><small>Часть ${r + 1} из 3</small><h1>${name}</h1><p>${about}</p><button class="btn" data-do="go">Поехали</button></section>`;
        K.caption();
        K.look('');
    }
    // Голоса задания загружаются заранее, пока ученик занят предыдущим
    function ready(t) {
        if (!t) return;
        if (t.round === 2) t.options.forEach(i => K.preload(phrase(i)[0], 'm').catch(() => {}));
        else K.preload(phrase(t.n)[0], 'm').catch(() => {});
        if (t.round === 1) K.preload(phrase(t.i)[0], 'f').catch(() => {});
    }
    let task = null;
    function next() {
        K.hush();
        if (at >= plan.length) return finale();
        const t = plan[at], first = at % 6 === 0;
        if (first && task?.round !== t.round && !t.opened) { t.opened = true; return at ? interlude(t.round) : roundCard(t.round); }
        task = { ...t, tries: 0, picked: null, out: new Set(), busy: false };
        ready(plan[at + 1]);
        lamps();
        draw();
        if (t.round < 2) hear(); else { K.caption(); K.look('near'); }
    }
    const hear = () => K.say(phrase(task.n)[0], 'm', { onStart: () => K.caption(task.round === 0 && !task.solved ? '' : phrase(task.n)[0], task.solved ? phrase(task.n)[1] : '') }).then(ok => ok && K.look(task?.round === 1 ? 'far' : ''));
    const EAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>';
    function draw() {
        const t = task, head = [
            `<h2>Что сказал парень?</h2><button class="again" data-do="hear">${EAR}Ещё раз</button>`,
            `<h2 class="q"><small>Что ответить парню?</small><span lang="kk">${esc(phrase(t.n)[0])}</span></h2><button class="again" data-do="hear">${EAR}Вопрос</button>`,
            `<h2><small>Найдите на слух</small>${esc(phrase(t.i)[1])}</h2>`
        ][t.round];
        const body = t.round === 1 ? '<div id="wheel"></div>' : `<div class="opts ${t.round === 2 ? 'ears' : ''}">${t.options.map((i, n) => t.round === 2
            ? `<button data-opt="${i}" aria-label="Вариант ${n + 1}, послушать">${EAR}<b>${n + 1}</b><span lang="kk" hidden></span></button>` : `<button data-opt="${i}">${esc(phrase(i)[1])}</button>`).join('')}</div>`;
        main.innerHTML = `<section class="task r${t.round}"><div class="ask">${head}</div>${body}<p class="say" role="status"></p>${t.round ? '<button class="btn" data-do="check" disabled>Проверить</button>' : ''}</section>`;
        if (t.round === 1) wheel($('wheel'), t.options);
    }
    const tell = (text, state = '') => { const p = main.querySelector('.say'); p.textContent = text; p.dataset.state = state; };

    /* ---------- Колесо ответов: верхний сектор выбран ---------- */
    const COLORS = ['#ffa197', '#ffcd6e', '#8fe09e', '#6fdae3', '#91bcff', '#d6adff'];
    function wheel(box, options) {
        box.innerHTML = `<div class="disc" role="slider" tabindex="0" aria-label="Колесо ответов" aria-valuemin="1" aria-valuemax="6">${options.map((i, n) => `<div class="sector ${phrase(i)[0].length > 44 ? 'long' : ''}" style="--n:${n}"><span lang="kk">${esc(phrase(i)[0])}</span></div>`).join('')}</div><i class="pin" aria-hidden="true"></i>
            <button class="turn" data-turn="-1" aria-label="Повернуть назад">‹</button><button class="turn right" data-turn="1" aria-label="Повернуть вперёд">›</button>`;
        const disc = box.querySelector('.disc');
        disc.style.background = `conic-gradient(from -30deg, ${COLORS.map((c, n) => `${c} ${n * 60}deg ${n * 60 + 59.3}deg, #14202a ${n * 60 + 59.3}deg ${n * 60 + 60}deg`).join(',')})`;
        let pos = 0, from = null, seen = 0;   // pos: сколько секторов прокручено
        const index = () => ((Math.round(pos) % 6) + 6) % 6;
        const paint = () => {
            disc.style.transform = `translateX(-50%) rotate(${-pos * 60}deg)`;
            if (index() === seen) return;
            seen = index();
            window.Sound.tick(.5);
            navigator.vibrate?.(8);
        };
        const settle = () => {
            if (task.busy) return;
            pos = Math.round(pos);
            disc.classList.add('soft');
            paint();
            const i = options[index()];
            disc.setAttribute('aria-valuenow', index() + 1);
            disc.setAttribute('aria-valuetext', phrase(i)[0]);
            box.querySelectorAll('.sector').forEach((s, n) => s.classList.toggle('up', n === index()));
            task.picked = i;
            main.querySelector('[data-do=check]').disabled = task.out.has(i);
            K.say(phrase(i)[0], 'f', { onStart: () => K.caption(phrase(i)[0]) });
        };
        box.addEventListener('pointerdown', e => {
            if (e.target.closest('.turn') || task.busy) return;
            box.setPointerCapture(e.pointerId);
            disc.classList.remove('soft');
            from = { x: e.clientX, pos, moved: false };
        });
        box.addEventListener('pointermove', e => {
            if (!from) return;
            const dx = e.clientX - from.x;
            if (Math.abs(dx) > 5) from.moved = true;
            pos = from.pos - dx / (disc.offsetWidth * .5 * .8) / (Math.PI / 3);
            paint();
        });
        const up = e => {
            if (!from) return;
            const { moved, x } = from, r = box.getBoundingClientRect();
            from = null;
            // Касание сбоку подводит соседний сектор
            if (!moved) pos += x < r.left + r.width * .28 ? -1 : x > r.right - r.width * .28 ? 1 : 0;
            settle(e);
        };
        box.addEventListener('pointerup', up);
        box.addEventListener('pointercancel', up);
        const turn = d => { if (!task.busy) { pos = Math.round(pos) + d; settle(); } };
        box.querySelectorAll('.turn').forEach(b => b.addEventListener('click', () => turn(Number(b.dataset.turn))));
        disc.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); turn(d); } });
        paint();
        box.querySelector('.sector').classList.add('up');
    }

    /* ---------- Ответ ---------- */
    const data = () => Object.fromEntries(['outer', 'middle'].map((r, n) => [r, lesson.p.slice(n * 6, n * 6 + 6).map(([kk, ru]) => ({ kk, ru }))]));
    const fits = i => i === task.i || task.round === 1 && window.Answers.fits(lesson.theme, data(), task.n, i - 6);
    async function answer(i) {
        const t = task, r = main.querySelector('.task');
        if (t.busy) return;
        t.tries++;
        const ok = fits(i), button = r.querySelector(`[data-opt="${i}"]`);
        button?.classList.add(ok ? 'ok' : 'no');
        if (!ok && t.tries < 2) {
            K.sfx.wrong();
            t.out.add(i);
            if (button) button.disabled = true;
            r.querySelector('[data-do=check]')?.setAttribute('disabled', '');
            tell(['Не то. Послушайте ещё раз, вторая попытка даёт 5 баллов', 'Этот ответ не подходит. Поверните колесо, ещё одна попытка', 'Это другая фраза. Послушайте остальные'][t.round], 'no');
            if (t.round < 2) { await wait(500); if (task === t) hear(); }
            return;
        }
        t.busy = true;
        t.solved = true;
        const gained = ok ? t.tries === 1 ? 2 : 1 : 0;
        me.marks = K.mark(me.marks, t.i, String(gained));
        at++;
        keep();
        lamps();
        if (at % 3 === 0) send();
        (ok ? K.sfx.right : K.sfx.wrong)();
        tell(ok ? gained === 2 ? 'Верно, 10 баллов' : 'Верно, 5 баллов' : 'Вот правильный ответ', ok ? 'ok' : '');
        r.querySelector(`[data-opt="${t.i}"]`)?.classList.add('ok');
        r.querySelectorAll('[data-opt]').forEach(b => { b.disabled = true; const s = b.querySelector('span'); if (s) { s.hidden = false; s.textContent = phrase(Number(b.dataset.opt))[0]; } });
        r.querySelector('[data-do=check]')?.remove();
        r.insertAdjacentHTML('beforeend', '<button class="btn" data-do="next">Дальше</button>');
        await wait(450);
        if (task !== t) return;
        // Верный ответ звучит ещё раз вместе с переводом: так он запоминается
        const said = ok ? i : t.i;
        await K.say(phrase(said)[0], voiceOf(said), { onStart: () => K.caption(...phrase(said)) });
        if (ok && task === t) { await wait(700); if (task === t && !document.hidden) next(); }
    }

    // Между частями картинка проясняется, и герои разыгрывают разговор, который ученик только что собирал
    function interlude(r) {
        task = null;
        send();
        main.innerHTML = `<section class="card"><small>Помех осталось ${r === 1 ? 'две трети' : 'треть'}</small><h1>${r === 1 ? 'Звук появился' : 'Почти получилось'}</h1><p>Посмотрите кусочек эфира.</p><button class="btn" data-do="round">Дальше</button></section>`;
        main.dataset.round = r;
        K.scene(lesson.p, plan[r * 6 - 6].n);
    }
    async function finale() {
        task = null;
        lamps();
        K.sfx.win();
        finish(true);
        await wait(900);
        if (!task && !training) K.scene(lesson.p, plan[11].n);
    }
    async function finish(fresh) {
        task = null;
        $('tv').hidden = false;
        lamps();
        const sent = demo || training || !fresh && !unsent ? true : null, missed = plan.filter(t => me.marks[t.i] !== '2');
        const status = ok => demo ? 'Это пример, результат никуда не отправлен.' : training ? 'Это была тренировка, у учителя остался первый результат.' : ok === null ? 'Отправляем результат учителю...' : ok ? 'Учитель уже видит ваш результат.' : `Результат не отправлен: ${unsent}`;
        main.innerHTML = `<section class="card end"><small>${esc(me.name || 'Пример')}</small><h1>Эфир восстановлен!</h1><p class="total"><b>${K.points(me.marks)}</b> из ${K.MAX} баллов</p><p class="sent" role="status">${esc(status(sent))}</p>
            ${missed.length ? `<h2>Повторите вслух</h2><ul>${missed.map(t => `<li><button data-say="${t.i}" aria-label="Послушать">${EAR}</button><span><b lang="kk">${esc(phrase(t.i)[0])}</b>${esc(phrase(t.i)[1])}</span></li>`).join('')}</ul>` : '<p>Ни одной ошибки. Отлично!</p>'}
            <button class="btn" data-do="train">Сыграть ещё раз для себя</button>${demo ? '<a class="btn ghost" href="/uchitel?demo">Что видит учитель</a>' : `<a class="btn ghost" href="${lesson.theme ? '/' : `/?lesson=${code}`}">Учиться дальше дома</a><button class="btn ghost" data-do="other">Играет другой ученик</button>`}</section>`;
        if (sent === null) {
            const ok = await send(), p = main.querySelector('.sent');
            if (!p) return;
            p.textContent = status(ok);
            if (!ok) p.insertAdjacentHTML('afterend', '<button class="btn" data-do="resend">Отправить ещё раз</button>');
        }
    }

    /* ---------- Нажатия ---------- */
    document.addEventListener('submit', async e => {
        e.preventDefault();
        const form = e.target, kind = form.dataset.form;
        if (kind === 'code') { location.search = form.code.value.trim().toLowerCase(); return; }
        if (me?.marks) { setPlan(); return next(); }
        const button = form.querySelector('.btn');
        me = { pupil: newId(), name: demo ? '' : form.name.value.replace(/\s+/g, ' ').trim(), marks: K.EMPTY };
        button.disabled = true;
        if (!await send()) {   // без связи с учителем не начинаем: потом результат некуда отправить
            form.querySelector('[role=alert]').textContent = unsent;
            button.disabled = false;
            me = null;
            return;
        }
        keep();
        setPlan();
        next();
    });
    document.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        const { do: act, opt, say } = b.dataset;
        if (opt !== undefined && task) {
            const i = Number(opt);
            if (task.round === 0) return answer(i);
            if (task.busy) return;
            task.picked = i;
            main.querySelectorAll('[data-opt]').forEach(x => x.classList.toggle('sel', x === b));
            main.querySelector('[data-do=check]').disabled = false;
            K.say(phrase(i)[0], 'm', { onStart: () => K.caption() });
        } else if (say !== undefined) K.say(phrase(Number(say))[0], voiceOf(Number(say)), { onStart: () => K.caption(...phrase(Number(say))) });
        else if (act === 'hear' && task) hear();
        else if (act === 'check' && task?.picked !== null && !task.out.has(task.picked)) answer(task.picked);
        else if (act === 'next' || act === 'go') next();
        else if (act === 'round') { K.hush(); roundCard(Number(main.dataset.round)); }
        else if (act === 'again') location.reload();
        else if (act === 'code') askCode();
        else if (act === 'resend') { main.querySelector('.sent').textContent = 'Отправляем...'; b.remove(); send().then(() => finish(!!unsent)); }
        else if (act === 'other') { K.hush(); localStorage.removeItem(key); me = null; training = false; $('bar').hidden = true; K.setNoise(.85); K.caption(); welcome(false); }
        else if (act === 'train') { K.hush(); training = !demo; me = { ...me, pupil: newId(), marks: K.EMPTY }; setPlan(); next(); }
    });
    start();
})();
