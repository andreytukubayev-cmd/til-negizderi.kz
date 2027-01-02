// Страница учителя: создать игру, показать её на доске, получить таблицу с баллами
(() => {
    const K = window.Klass, { esc, wait } = K, main = document.getElementById('main'), nav = document.getElementById('nav');
    const params = new URLSearchParams(location.search), auth = window.supabaseClient.auth;
    const GROUPS = [['easy', 'Короткие фразы'], ['stud', 'Учёба'], ['prof', 'Преподавание'], ['spec', 'Госслужба'], ['shk', 'Школа'], ['long', 'Длинные разговоры']];
    let user = null, game = null, pupils = [], view = '', timer = 0, seen = 0, showing = false, opens = false, scale = Number(localStorage.getItem('tn_scale')) || 5;

    const token = async () => (await auth.getSession()).data.session?.access_token || '';
    const call = async (path, body) => K.api(path, body, await token());
    const day = iso => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
    const linkOf = id => `${location.origin}/igra?${id}`, demo = params.has('demo');
    const many = (n, one, few, lot) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? few : lot}`;
    const sure = b => {   // удаление только со второго нажатия
        if (b.dataset.sure) return true;
        const was = b.textContent;
        b.dataset.sure = 1; b.textContent = b.dataset.drop ? 'Удалить?' : 'Точно удалить?';
        setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = was; } }, 4000);
        return false;
    };

    /* ---------- Без входа: зачем это учителю ---------- */
    function hello() {
        nav.innerHTML = '';
        main.innerHTML = `<section class="intro"><h1>Игра для класса на 7 минут</h1>
            <ol><li><b>Выберите тему.</b> Готовых ${themes().length}, ничего составлять не нужно.</li><li><b>Покажите QR на доске.</b> Ученики входят с телефонов без регистрации, по имени.</li><li><b>Чините телевизор всем классом.</b> Каждый верный ответ убирает помехи на экране.</li><li><b>Получите таблицу.</b> Баллы, процент и оценка по каждому ученику.</li></ol>
            <div class="row"><button class="btn" data-do="login">Войти через Google</button><a class="btn ghost" href="/uchitel?demo">Посмотреть пример</a></div></section>`;
    }
    async function login() {
        localStorage.setItem('tn_back', JSON.stringify([Date.now(), location.pathname + location.search]));
        await window.signInWithGoogle();
    }

    /* ---------- Новая игра и прошлые игры ---------- */
    const themes = () => Object.keys(window.WHEELS_LIBRARY).filter(id => /^(stud|prof|spec)_/.test(id) && !window.WHEELS_LIBRARY[id].isVariative);
    function ownSets() {
        try { return Object.entries(JSON.parse(localStorage.getItem(`tn_progress:${user}`))?.sets || {}).filter(([, s]) => s?.p?.length === 18 && s.p.every(x => x[0]?.trim() && x[1]?.trim() && !/^Сектор \d$/.test(x[0]))); } catch { return []; }
    }
    async function home() {
        view = 'home';
        nav.innerHTML = '';
        const own = ownSets(), want = params.get('set') ? `own_${params.get('set')}` : params.get('theme');
        const option = (id, name) => `<option value="${esc(id)}" ${id === want ? 'selected' : ''}>${esc(name)}</option>`;
        main.innerHTML = `<section class="make"><h1>Игра для класса</h1><p>Займёт около 7 минут. У каждого ученика 18 заданий и до 180 баллов.</p>
            <form><label>Тема<select name="theme">${own.length ? `<optgroup label="Мои уроки">${own.map(([id, s]) => option(`own_${id}`, s.ru)).join('')}</optgroup>` : ''}${GROUPS.map(([g, name]) => `<optgroup label="${name}">${themes().filter(id => id.startsWith(g)).map(id => option(id, K.titleOf(id))).join('')}</optgroup>`).join('')}</select></label>
            <label>Класс или группа<input name="grp" maxlength="30" autocomplete="off" placeholder="Например, 9 Б"></label><p role="alert"></p>
            <button class="btn">Создать игру</button><button type="button" class="btn ghost" data-do="try">Сыграть самому</button></form></section><section id="past"></section>`;
        try {
            const { games } = await call('/api/class');
            if (view !== 'home') return;
            document.getElementById('past').innerHTML = games.length ? `<h2>Ваши игры</h2><ul class="games">${games.map(g => `<li><a href="/uchitel?game=${g.id}"><b>${esc(g.theme ? K.titleOf(g.theme) : g.title_ru)}</b><span>${[g.grp && esc(g.grp), day(g.created_at), many(g.pupils, 'ученик', 'ученика', 'учеников')].filter(Boolean).join(', ')}</span></a></li>`).join('')}</ul>` : '';
        } catch (e) { const past = document.getElementById('past'); if (past) past.innerHTML = `<p role="alert">${esc(e.message)}</p>`; }
    }
    async function create(form) {
        const button = form.querySelector('.btn'), alert = form.querySelector('[role=alert]'), theme = form.theme.value, grp = form.grp.value;
        button.disabled = true;
        alert.textContent = '';
        try {
            const set = theme.startsWith('own_') && ownSets().find(([id]) => `own_${id}` === theme)[1];
            const { id } = await call('/api/lesson', set ? { ru: set.ru, kk: set.kk, p: set.p, grp } : { theme, grp });
            history.pushState(null, '', `/uchitel?game=${id}`);
            await open(id);
        } catch (e) {
            button.disabled = false;
            if (e.status === 402) alert.innerHTML = 'Игра по своему уроку открывается тем, кто поддержал проект. <a href="/?author=1">Как открыть</a>. Готовые темы бесплатны.';
            else alert.textContent = e.message;
        }
    }

    /* ---------- Доска: общий телевизор, QR и кто уже в игре ---------- */
    // Пример без входа и базы: придуманные ученики проходят игру на глазах
    function example() {
        const names = ['Айгүл Б.', 'Алия К.', 'Данияр С.', 'Ержан Т.', 'Мария П.', 'Тимур А.'], skill = [.93, .8, .9, .55, .7, .84];
        game = { id: 'demo', theme: 'stud_stolovaya', grp: 'пример', created_at: new Date().toISOString(), name: K.titleOf('stud_stolovaya'), p: K.phrasesOf('stud_stolovaya') };
        pupils = [];
        const again = setInterval(() => {
            if (document.hidden) return;
            if (pupils.length < names.length) pupils.push({ pupil: `demo${pupils.length}`, name: names[pupils.length], marks: K.EMPTY, started_at: new Date().toISOString(), finished_at: null });
            for (const [n, x] of pupils.entries()) {
                const left = [...x.marks].findIndex(c => c === '-');
                if (left < 0 || Math.random() < .25) continue;
                x.marks = K.mark(x.marks, left, Math.random() < skill[n] ? '2' : Math.random() < .7 ? '1' : '0');
                if (left === 17) x.finished_at = new Date(+new Date(x.started_at) + (5 + n % 4) * 6e4).toISOString();
            }
            update();
            if (pupils.length === names.length && pupils.every(x => !x.marks.includes('-'))) clearInterval(again);
        }, 1500);
        board();
    }
    async function open(id) {
        clearTimeout(timer);
        main.innerHTML = '<p class="note" role="status">Открываем игру...</p>';
        try { ({ game, pupils } = await call(`/api/class?id=${id}`)); } catch (e) {
            main.innerHTML = `<section class="intro"><h1>Игра не открылась</h1><p>${esc(e.message)}</p><a class="btn" href="/uchitel">К моим играм</a></section>`;
            return;
        }
        game.name = game.theme ? K.titleOf(game.theme) : game.title_ru;
        game.p = game.phrases || K.phrasesOf(game.theme);
        seen = 0;
        opens = false;
        opened = Date.now();
        const old = Date.now() - new Date(game.created_at) > 20 * 36e5;
        if (pupils.length && old) table(); else board();
        poll();
        if (game.phrases && !old) warm();
    }
    // В чём суть игры: три шага с маленькими живыми картинками, класс видит их, пока входит
    const EAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>';
    const steps = () => `<div class="how"><ol>${[
        ['Поймите вопрос', `<i class="p-ear">${EAR}</i><i class="p-list"><u></u><u class="yes"></u><u></u></i>`],
        ['Найдите ответ на колесе', '<i class="p-disc"></i>'],
        ['Узнайте фразу на слух', `<i class="p-row"><u>${EAR}</u><u class="yes">${EAR}</u><u>${EAR}</u></i>`]
    ].map(([name, art]) => `<li><span class="art" aria-hidden="true">${art}</span><b>${name}</b></li>`).join('')}</ol><button class="btn" data-do="rules">${EAR}Объяснить классу</button></div>`;
    let telling = false;
    async function rules(button) {
        const stop = () => { telling = false; K.caption(); K.look(''); button.lastChild.textContent = 'Объяснить классу'; document.querySelectorAll('.how li').forEach(li => li.classList.remove('on')); update(); };
        if (telling) { K.hush(); return stop(); }
        if (showing) return;
        telling = true;
        button.lastChild.textContent = 'Остановить';
        K.RULES.forEach(r => K.preload(r.text, 'r').catch(() => {}));
        for (const [n, { text, part }] of K.RULES.entries()) {
            const ok = await K.say(text, 'r', { onStart: () => {
                K.caption('', text);
                K.setNoise(.85 * (1 - Math.max(seen, n / 4)));   // на глазах класса картинка проясняется
                document.querySelectorAll('.how li').forEach((li, i) => li.classList.toggle('on', i === part));
            } });
            if (!ok || !telling || !button.isConnected) return;
            await wait(350);
            if (!telling || !button.isConnected) return;
        }
        stop();
    }
    const tabs = () => { nav.innerHTML = `<button data-do="board" aria-pressed="${view === 'board'}">Доска</button><button data-do="table" aria-pressed="${view === 'table'}">Баллы</button><a href="/uchitel">${demo ? 'Создать свою' : 'Все игры'}</a>`; };
    async function board() {
        view = 'board';
        showing = telling = false;
        tabs();
        main.innerHTML = `<section class="board"><div class="left"><div id="tv"></div>${steps()}<div class="meter"><p id="state" role="status"></p><button class="btn ghost" data-do="show">Посмотреть эфир вместе</button></div></div>
            <div class="right"><h1>${esc(game.name)}${game.grp ? ` <small>${esc(game.grp)}</small>` : ''}</h1><div class="join"><div class="qr" role="img" aria-label="QR-код для входа в игру"></div><div><p>Наведите камеру или откройте</p><p class="link">${esc(linkOf(game.id).replace(/^https?:\/\//, ''))}</p><button class="btn ghost" data-do="share">${navigator.share ? 'Отправить ссылку' : 'Скопировать ссылку'}</button></div></div><p id="warm" role="status"></p><button class="btn ghost" data-do="points" hidden>Показать баллы</button><ul id="who"></ul></div></section>`;
        K.makeTv(document.getElementById('tv'), game.name, game.theme);
        update();
        try {
            if (!window.qrcode) await K.script('/js/qr.js');
            const code = window.qrcode(0, 'M');
            code.addData(linkOf(game.id));
            code.make();
            const box = main.querySelector('.qr');
            if (box) box.innerHTML = code.createSvgTag({ scalable: true, margin: 2 });
        } catch (e) { console.warn(e); main.querySelector('.qr')?.remove(); }
    }
    function update() {
        const total = pupils.length * 18, got = pupils.reduce((n, x) => n + K.done(x.marks), 0), ready = pupils.filter(x => !x.marks.includes('-')).length;
        if (view === 'table') return table();
        if (view !== 'board') return;
        seen = Math.max(seen, total ? got / total : 0);   // опоздавший не возвращает помехи
        if (!showing && !telling) K.setNoise(.85 * (1 - seen));
        const all = total && ready === pupils.length;
        document.getElementById('state').innerHTML = !total ? 'Ждём первых учеников' : all ? `<b>Эфир восстановлен!</b> Закончили все: ${ready}` : `<b>${Math.round(seen * 100)}%</b> эфира вернули. Закончили ${ready} из ${pupils.length}`;
        main.querySelector('.how').hidden = showing || !!all;   // когда эфир восстановлен, телевизору нужно место
        if (!showing) main.querySelector('[data-do=show]').classList.toggle('ghost', !all);
        // Во время игры видно, кто сколько прошёл. Баллы появляются, когда закончили все или когда их открыл учитель
        const who = document.getElementById('who'), final = all || opens && ready;
        main.querySelector('[data-do=points]').hidden = !ready || !!final;
        main.querySelector('.join').hidden = !!all;
        who.classList.toggle('scores', !!final);
        who.innerHTML = final ? [...pupils].sort((a, b) => a.marks.includes('-') - b.marks.includes('-') || K.points(b.marks) - K.points(a.marks) || a.name.localeCompare(b.name, 'ru')).map(x => x.marks.includes('-')
            ? `<li><b>${esc(x.name)}</b><span>ещё играет</span></li>` : `<li><b>${esc(x.name)}</b><span><i>верно </i>${18 - [...x.marks].filter(c => c === '0').length} из 18</span><strong>${K.points(x.marks)}</strong></li>`).join('') : pupils.map(x => `<li style="--p:${K.done(x.marks) / 18 * 100}%" class="${x.marks.includes('-') ? '' : 'done'}">${esc(x.name)}</li>`).join('');
    }
    let opened = Date.now();
    function poll() {
        clearTimeout(timer);
        const playing = !pupils.length || pupils.some(x => x.marks.includes('-')), age = Date.now() - opened;
        if (age > 3 * 36e5) return;   // забытая вкладка не тратит запросы
        timer = setTimeout(async () => {
            if (!document.hidden && game) try {
                const id = game.id, got = await call(`/api/class?id=${id}`);
                if (game?.id === id && JSON.stringify(got.pupils) !== JSON.stringify(pupils)) { pupils = got.pupils; update(); }
            } catch (e) { console.warn('Результаты не обновились:', e.message); }
            poll();
        }, age > 40 * 6e4 ? 30000 : playing ? 5000 : 10000);
    }
    // Новые фразы сервер озвучивает по две секунды. Делаем это до учеников, чтобы у них всё звучало сразу
    async function warm() {
        const key = `tn_warm:${game.id}`, list = game.p.map(([kk], i) => [kk, i >= 6 && i < 12 ? 'f' : 'm']);
        if (localStorage.getItem(key)) return;
        let ready = 0, lost = 0;
        const say = text => { const p = document.getElementById('warm'); if (p) p.textContent = text; };
        say('Готовим голоса, подождите с началом');
        await Promise.all([0, 1].map(async () => {
            while (list.length) { const x = list.shift(); await K.preload(...x).then(() => { ready++; }, () => { lost++; }); say(`Готовим голоса: ${ready} из 18`); }
        }));
        say(lost ? 'Часть голосов не загрузилась. Проверьте интернет и откройте страницу ещё раз' : 'Голоса готовы, можно начинать');
        if (!lost) localStorage.setItem(key, 1);
    }
    // Финал урока: класс вместе смотрит эфир и повторяет за героями
    async function show(button) {
        if (showing) { showing = false; K.hush(); K.caption(); button.textContent = 'Посмотреть эфир вместе'; update(); return; }
        if (telling) { telling = false; K.hush(); }
        showing = true;
        main.querySelector('.how').hidden = true;
        button.textContent = 'Остановить';
        K.setNoise(0);
        const box = document.getElementById('tv');
        for (let i = 0; i < 6; i++) {
            const ok = await K.scene(game.p, i, { repeat: true, onLine: on => box.classList.toggle('repeat', on) });
            box.classList.remove('repeat');
            if (!ok || !showing || !box.isConnected) return;
            await wait(900);
            if (!showing || !box.isConnected) return;
        }
        show(button);
    }

    /* ---------- Таблица ---------- */
    const rows = () => [...pupils].sort((a, b) => a.name.localeCompare(b.name, 'ru')).map(x => ({ ...x, left: 18 - K.done(x.marks), points: K.points(x.marks), pct: K.percent(x.marks) }));
    const SCALES = [[5, 'из 5'], [10, 'из 10'], [100, 'в процентах']];
    function table() {
        if (view === 'board') { K.hush(); showing = telling = false; }
        view = 'table';
        tabs();
        const list = rows(), hard = K.hardest(pupils.map(x => x.marks), game.p), done = list.filter(x => !x.left);
        const time = x => x.finished_at ? `${Math.max(1, Math.round((new Date(x.finished_at) - new Date(x.started_at)) / 6e4))} мин` : '';
        main.innerHTML = `<section class="sheet"><h1>${esc(game.name)}${game.grp ? `, ${esc(game.grp)}` : ''}</h1><p>${day(game.created_at)}. ${list.length ? `${many(list.length, 'ученик', 'ученика', 'учеников')}, закончили ${done.length}${done.length ? `, в среднем ${Math.round(done.reduce((n, x) => n + x.pct, 0) / done.length)}%` : ''}.` : 'Пока никто не вошёл.'}</p>
            ${list.length ? `<div class="scales" role="group" aria-label="Оценка">${SCALES.map(([n, name]) => `<button data-scale="${n}" aria-pressed="${n === scale}">${name}</button>`).join('')}</div>
            <div class="wrap"><table><thead><tr><th>Ученик</th><th>Баллы</th>${scale === 100 ? '' : '<th>%</th>'}<th>Оценка</th><th class="time">Время</th><th></th></tr></thead><tbody>${list.map(x => `<tr><th scope="row">${esc(x.name)}</th><td>${x.points}</td>${scale === 100 ? '' : `<td>${x.pct}</td>`}<td>${x.left ? `<small>осталось ${x.left}</small>` : `<b>${K.grade(x.pct, scale)}${scale === 100 ? '%' : ''}</b>`}</td><td class="time">${time(x)}</td><td><button class="drop" data-drop="${x.pupil}" aria-label="Удалить: ${esc(x.name)}">✕</button></td></tr>`).join('')}</tbody></table></div>
            <p class="hint">${scale === 5 ? '5 от 90%, 4 от 70%, 3 от 50%.' : scale === 10 ? 'Процент, делённый на 10.' : 'Доля набранных баллов.'} Это предложение, окончательную оценку ставите вы. Считается только первое прохождение.</p>
            <div class="row"><button class="btn" data-do="copy">Скопировать таблицу</button>${demo ? '' : '<button class="btn ghost" data-do="remove">Удалить игру и результаты</button>'}</div>` : ''}
            ${hard.length ? `<h2>Повторить на следующем уроке</h2><ul class="hard">${hard.map(x => `<li><b lang="kk">${esc(x.kk)}</b> ${esc(x.ru)} <small>ошиблись ${x.missed} из ${x.seen}</small></li>`).join('')}</ul>` : ''}<p class="hint">${demo ? 'Это пример, имена придуманы.' : 'Имена и результаты хранятся до 90 дней, видите их только вы.'}</p></section>`;
    }
    async function copy(b) {
        const text = [['Ученик', 'Баллы', '%', 'Оценка'], ...rows().map(x => [x.name.replace(/^[=+@-]/, "'$&"), x.points, x.pct, x.left ? `осталось ${x.left}` : K.grade(x.pct, scale)])].map(r => r.join('\t')).join('\n');
        try { await navigator.clipboard.writeText(text); b.textContent = 'Скопировано, вставьте в Excel'; } catch { getSelection().selectAllChildren(main.querySelector('table')); b.textContent = 'Таблица выделена, скопируйте её'; }
    }

    document.addEventListener('submit', e => { e.preventDefault(); create(e.target); });
    document.addEventListener('click', async e => {
        const b = e.target.closest('button');
        if (!b) return;
        const { do: act, scale: s, drop } = b.dataset;
        if (s) { scale = Number(s); localStorage.setItem('tn_scale', s); return table(); }
        if (drop) {
            if (!sure(b)) return;
            try { if (!demo) await call('/api/class', { action: 'drop', id: game.id, pupil: drop }); pupils = pupils.filter(x => x.pupil !== drop); table(); } catch (error) { b.textContent = error.message; }
        } else if (act === 'login') login();
        else if (act === 'try') { const id = b.form.theme.value; if (!id.startsWith('own_')) window.open(`/igra?demo=${id}`, '_blank'); else b.form.querySelector('[role=alert]').textContent = 'Свой урок можно послушать в разделе «Мои наборы» на главной. Сыграть в него вы сможете после создания игры.'; }
        else if (act === 'board') board();
        else if (act === 'table') table();
        else if (act === 'show') show(b);
        else if (act === 'rules') rules(b);
        else if (act === 'points') { opens = true; update(); }
        else if (act === 'copy') copy(b);
        else if (act === 'share') {
            if (navigator.share) return navigator.share({ title: game.name, text: `Игра на казахском: ${game.name}`, url: linkOf(game.id) }).catch(() => {});
            try { await navigator.clipboard.writeText(linkOf(game.id)); b.textContent = 'Скопировано'; } catch { getSelection().selectAllChildren(main.querySelector('.link')); }
        } else if (act === 'remove' && sure(b)) {
            try { await call('/api/class', { action: 'remove', id: game.id }); location.href = '/uchitel'; } catch (error) { b.textContent = error.message; }
        }
    });
    window.addEventListener('popstate', () => location.reload());

    (async () => {
        try { await K.loadLibrary(); } catch (e) { main.innerHTML = `<p class="note">${esc(e.message)}</p>`; return; }
        if (demo) return example();
        const { data } = await auth.getSession();
        user = data.session?.user?.id || null;
        auth.onAuthStateChange((_event, s) => setTimeout(() => { if (!user && s?.user) location.reload(); }, 0));
        if (!user) return hello();
        if (/^[a-z0-9]{8}$/.test(params.get('game') || '')) return open(params.get('game'));
        home();
    })();
})();
