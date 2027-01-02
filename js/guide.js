// Живые подсказки: парень объясняет голосом, рука показывает, куда нажать, остальное затемнено.
// Где видно телевизор, парень говорит прямо с него, а слова идут субтитрами. Где телевизора нет, он в карточке.
// Всё, что выделено рамкой, нажимается по-настоящему и ведёт показ дальше.
// У каждой вкладки свой короткий показ: сам включается при первом открытии, потом по кнопке «?».
const GuideCore = (() => {
    const HELLO = 'Здравствуйте! Здесь вы заговорите по-казахски: послушаете разговор и ответите сами.';
    // at: что показать, hand: куда именно поставить руку, act: человек нажимает это сам, end: нажал сам, значит дальше показывать не нужно, look: смотреть на телевизор, quiet: сначала дождаться конца сцены
    const MAP = { at: '.city', hand: '.city .next .name', text: 'Это ваш день в городе. Каждый дом это новый разговор. Нажмите на тот, что мигает, с него и начнём.', act: true };
    const START = { at: '.ln-start', text: 'Нажмите «Начать». Я покажу линейки и колёса, и вы соберёте первый разговор.', act: true };
    const GUIDES = {
        hello: [{ text: HELLO }, { at: '.ln-choice', text: 'Где вам нужен казахский? Выберите, и я подберу разговоры.', act: true }, MAP, START],
        // Обучение: карта, первая игра на колёсах с показом и понятный конец
        learn: [MAP, START],
        finish: [
            { at: '.ln-tab[data-view=learn]', text: 'Отлично, это ваш первый разговор! Теперь нажмите «Маршрут», и мы вернёмся в город.', act: true },
            { at: '.ln-tab[data-view=wheel]', text: 'В «Колёсах» можно крутить и слушать свободно, без заданий.', end: true },
            { at: '.ln-tab[data-view=dict]', text: 'Во «Фразах» лежат готовые разговоры на каждый случай.', end: true },
            { at: '.ln-tab[data-view=chat]', text: 'В «ИИ-чате» спрашивайте по-русски, как сказать по-казахски.', end: true },
            { at: '.ln-tab[data-view=stats]', text: 'В «Итогах» видно ваши очки.', end: true },
            { at: '.ln-start', text: 'А учимся мы здесь, в городе. Нажмите «Начать»: послушаем фразы первого дома, потом соберём их на колёсах.', act: true }
        ],
        // Первый пройденный шаг
        done: [{ at: '.ln-result .ln-btn:first-of-type', text: 'Шаг пройден! Эта кнопка ведёт к следующему. Когда пройдёте все шаги, дом на карте загорится.', act: true }],
        // Финал дня и грамота
        final: [{ at: '.ln-final .ln-start', text: 'Наступил вечер. Пройдём город ещё раз, теперь без русских слов. В каждом месте один разговор.', act: true }],
        // Проверка уровня: можно пройти сразу, не проходя все места
        check: [{ at: '.ln-final .ln-start', text: 'Это проверка. Восемь мест, в каждом один разговор без русских слов. Шесть верных ответов, и откроется следующий уровень.', act: true }],
        diploma: [{ at: '.ln-diploma canvas', text: 'Вы прошли весь город и целый день говорили по-казахски. Поздравляю! Впишите имя, и грамота ваша.' }],
        lesson: [
            { at: '#tvScreen', text: 'Это урок. Смотрите на нас и слушайте, каждую фразу повторите вслух.', look: true },
            { at: '.ln-opts', text: 'Выберите здесь верный ответ.', act: true },
            { at: '.ln-tiles', text: 'Нажимайте на слова по порядку, чтобы собрать фразу.', act: true },
            { at: '#foot [data-next]', text: 'Потом нажмите «Дальше».', act: true }
        ],
        wheel: [
            { at: '#keyScene', text: 'Нажмите «Смотреть», и мы разыграем разговор с колёс.', act: true },
            { at: '[data-turn=middle]', text: 'Поверните колесо этой кнопкой или пальцем. Девушка ответит по-другому.', act: true, quiet: true },
            { at: '#keyMode', text: 'Здесь колёса меняют на линейки и обратно. Выбирайте, что вам удобнее.', quiet: true },
            { at: '#keyTheme', text: 'Здесь меняют тему разговора.', quiet: true },
            { at: '#keyGame', text: 'А это игра: я спрашиваю, вы ищете ответ. Попробуйте!', act: true }
        ],
        dict: [
            { at: '.ln-spot', text: 'Выберите, где вы сейчас, и я покажу готовые разговоры.', act: true },
            { at: '.ln-talk:first-of-type', text: 'Нажмите на разговор, и мы его произнесём.', act: true }
        ],
        chat: [
            { at: '#chatForm', text: 'Напишите по-русски, что хотите сказать. Помощник переведёт или составит разговор.', end: true },
            { at: '.msg-ideas', text: 'Или нажмите на готовую ситуацию.' }
        ],
        stats: [
            { at: '.ln-cards', text: 'Здесь видно, сколько вы уже прошли.' },
            { at: '.ln-panel:last-of-type', text: 'А здесь вы выбираете цель на день.' }
        ]
    };
    return { GUIDES, texts: [...new Set(Object.values(GUIDES).flat().map(s => s.text))] };
})();

if (typeof module !== 'undefined') module.exports = GuideCore;
else window.Guide = (() => {
    const { GUIDES } = GuideCore;
    const seen = new Set((localStorage.getItem('tn_guide') || '').split(' ').filter(Boolean));
    let run = null, man = null, portrait = null, frame = 0;
    const root = document.createElement('div'), $ = s => root.querySelector(s);
    root.id = 'guide';
    root.hidden = true;
    root.innerHTML = `<div class="gd-dim"></div><div class="gd-tv"></div><div class="gd-ring"></div>
        <section class="gd-card" role="dialog" aria-label="Подсказка"><div class="gd-face"></div><p aria-live="polite"></p><span class="gd-wait"><i class="warmer"></i>Включаю голос…</span><div class="gd-keys"><button type="button" data-skip>Пропустить</button><button type="button" data-go>Дальше</button></div></section>
        <div class="gd-hand" aria-hidden="true"><svg viewBox="0 0 48 60"><path d="M17 4a5 5 0 0 1 10 0v19l12 3c4 1 6 4 5 8l-3 15c-1 5-4 8-9 8H21c-4 0-6-2-8-5L3 37c-3-5 3-9 7-5l7 7z"/></svg></div>`;

    const wait = ms => new Promise(r => setTimeout(r, ms));
    const found = at => [...document.querySelectorAll(at)].filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
    // Общая рамка вокруг всех подходящих элементов, обрезанная краями экрана
    function area(at) {
        const list = at ? found(at).map(el => el.getBoundingClientRect()) : [];
        if (!list.length) return null;
        // В прокручиваемом списке видна только его часть
        const pad = 6, r = f => list.map(f), box = found(at)[0].closest('#learnView, #messages')?.getBoundingClientRect() || { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
        const x = Math.max(2, box.left, Math.min(...r(b => b.left)) - pad), y = Math.max(2, box.top, Math.min(...r(b => b.top)) - pad);
        return { x, y, r: Math.min(innerWidth - 2, box.right, Math.max(...r(b => b.right)) + pad), b: Math.min(innerHeight - 2, box.bottom - 2, Math.max(...r(b => b.bottom)) + pad) };
    }
    // Телевизор виден целиком: парень говорит с него, вторая его копия не нужна
    function screen() {
        const r = document.getElementById('tvScreen').getBoundingClientRect();
        return r.width > 120 && r.top >= -4 && r.bottom <= innerHeight + 4 && r.left >= -4 && r.right <= innerWidth + 4 ? { x: r.left, y: r.top, r: r.right, b: r.bottom } : null;
    }
    const hole = ({ x, y, r, b }, k) => `M${x + k} ${y}H${r - k}Q${r} ${y} ${r} ${y + k}V${b - k}Q${r} ${b} ${r - k} ${b}H${x + k}Q${x} ${b} ${x} ${b - k}V${y + k}Q${x} ${y} ${x + k} ${y}Z`;
    // Рамка, затемнение, карточка и рука следуют за элементом, даже если страница сдвинулась
    function place() {
        frame = requestAnimationFrame(place);
        if (!run || root.hidden) return;
        const { step } = run, a = step.look ? null : area(step.at), tv = run.tv && screen(), W = innerWidth, H = innerHeight;
        const card = $('.gd-card');
        card.style.maxWidth = tv && tv.b - tv.y < 170 && tv.x > 260 ? `${tv.x - 20}px` : '';
        const cw = card.offsetWidth, ch = card.offsetHeight, gap = 14;
        for (const s of ['.gd-ring', '.gd-hand']) $(s).hidden = !a;
        // Сквозь отверстия в затемнении видно и можно нажать. Телевизор только виден: его закрывает прозрачный щит
        $('.gd-dim').style.clipPath = `path(evenodd, "M0 0H${W}V${H}H0Z${a ? hole(a, 16) : ''}${tv ? hole(tv, 18) : ''}")`;
        Object.assign($('.gd-tv').style, tv ? { display: 'block', transform: `translate(${tv.x}px, ${tv.y}px)`, width: `${tv.r - tv.x}px`, height: `${tv.b - tv.y}px` } : { display: 'none' });
        const middle = (n, size, max) => Math.max(8, Math.min(max - size - 8, n - size / 2));
        let x = (W - cw) / 2, y = (H - ch) / 2;
        if (a) {
            Object.assign($('.gd-ring').style, { transform: `translate(${a.x}px, ${a.y}px)`, width: `${a.r - a.x}px`, height: `${a.b - a.y}px` });
            // Большая область: слова не закрывают то место, куда показывает рука
            const t = step.hand && found(step.hand)[0]?.getBoundingClientRect(), c = t ? { x: t.left - 20, y: t.top - 64, r: t.right + 20, b: t.bottom + 44 } : a;
            const cx = (c.x + c.r) / 2, cy = (c.y + c.b) / 2, rooms = [['down', H - c.b - ch], ['up', c.y - ch], ['right', W - c.r - cw], ['left', c.x - cw]];
            const side = (rooms.find(([, n]) => n >= gap * 2) || rooms.sort((p, q) => q[1] - p[1])[0])[0];
            if (side === 'down' || side === 'up') { x = middle(cx, cw, W); y = side === 'down' ? c.b + gap : c.y - ch - gap; }
            else { y = middle(cy, ch, H); x = side === 'right' ? c.r + gap : c.x - cw - gap; }
            x = Math.max(8, Math.min(W - cw - 8, x)); y = Math.max(8, Math.min(H - ch - 8, y));
            // Рука показывает на первую кнопку из выделенных, а если нажимать не нужно, стоит у нижнего края
            const first = step.act && (step.hand && found(step.hand)[0] || found(step.at)[0]).getBoundingClientRect();
            // Маленькую вкладку рука закрыла бы целиком: хватает рамки, а для нажатия рука стоит у края
            const small = a.b - a.y < 90 && a.r - a.x < 130 && !!found(step.at)[0].closest('.ln-tabs');
            if (small && !step.act) $('.gd-hand').hidden = true;
            const [hx, hy] = first ? [first.left + first.width * (small ? .92 : .72), first.top + first.height * .55] : [cx, a.b - 22];
            $('.gd-hand').style.transform = `translate(${Math.min(W - 40, hx - 24)}px, ${Math.min(H - 14, hy)}px)`;
        }
        if (tv) {
            // Субтитры под парнем: у нижнего края экрана, рядом с ним
            const tall = tv.b - tv.y, free = (px, py) => py + ch <= H - 4 && !(a && py + ch > a.y - 4 && py < a.b + 4 && px < a.r && px + cw > a.x);
            x = middle((tv.x + tv.r) / 2, cw, W);
            // Лица закрывать нельзя: слова под экраном, на низком экране слева от него, иначе там, где свободно
            const side = tv.x - cw - 8, spots = tall > 300 ? [[x, Math.min(H - ch - 6, tv.b - 46)], [x, tv.b - ch - 8]] : [[x, tv.b + 4], [side, tv.b - ch], [side, tv.y + 6], [x, a ? a.b + 10 : tv.b + 4], [x, H - ch - 6]].filter(([px]) => px >= 4);
            [x, y] = spots.find(([px, py]) => free(px, py)) || spots.at(-1);
        }
        card.style.transform = `translate(${x}px, ${y}px)`;
    }

    // Слова, губы и голос начинаются вместе. Пока голос загружается, видно, что всё работает
    const say = text => card => { $('.gd-card').dataset.state = card; if (card === 'on') $('p').textContent = text; };
    function tell(text, press) {
        const mine = run, step = run.step, state = say(text);
        const here = () => run === mine && run.step === step;
        return new Promise(done => {
            let timer = 0;
            const end = () => { clearTimeout(timer); if (here()) man.hush(); done(); };
            // Без звука карточка остаётся столько, сколько нужно, чтобы прочитать
            const read = () => { clearTimeout(slow); if (!here()) return done(); state('on'); timer = setTimeout(end, Math.max(2500, text.length * 75)); };
            state('off');
            const slow = setTimeout(() => here() && state('wait'), 250);
            if (window.Device?.sound === false) return read();
            const voice = Promise.all([window.Learn.preload(text, 'r'), man.ready()]).then(([v]) => !!v, () => false);
            press.then(() => { clearTimeout(slow); end(); });
            Promise.race([voice, wait(6000).then(() => false)]).then(ok => {
                if (!here()) return done();
                if (!ok) return read();
                window.Learn.say(text, {
                    voice: 'r', onEnd: end, onFail: read,
                    onStart: sound => { if (!here()) return; clearTimeout(slow); state('on'); timer = setTimeout(end, 15000); man.speak(text, 0, sound); }
                }) || read();
            });
        });
    }
    const fetchVoice = steps => { if (window.Device?.sound !== false) for (const s of steps) if (s) window.Learn.preload(s.text, 'r')?.catch(() => {}); };
    // Ждёт, пока на экране появится нужный элемент
    async function appear(at, mine) {
        for (let i = 0; i < 12 && run === mine; i++) {
            if (found(at).length) return true;
            await wait(100);
        }
        return false;
    }
    async function calm(mine) {
        release();
        root.hidden = true;
        await wait(700);
        while (run === mine && (window.Scene.busy || document.querySelector('dialog[open]'))) await wait(200);
    }
    // Кто говорит: парень на телевизоре или его портрет в карточке
    function release() {
        if (run?.tv) window.Scene.host(false);
        portrait?.live(false);
    }
    function show(step, last) {
        run.step = step;
        const tv = run.tv = !!screen();
        root.classList.toggle('hosted', tv);
        root.classList.toggle('act', !!step.act);
        if (tv) man = window.Scene.host(true);
        else {
            if (!portrait) { portrait = window.Talker.create('guy'); $('.gd-face').append(portrait.canvas); }
            man = portrait;
            man.load();
            man.live(true);
        }
        $('[data-go]').hidden = !!step.act || tv && !step.go;
        $('[data-go]').textContent = step.go || (last ? 'Понятно' : 'Дальше');
        $('[data-skip]').hidden = last && !step.act && !tv;
        const el = step.at && found(step.at)[0], r = el?.getBoundingClientRect();
        if (r && (r.top < 50 || r.bottom > innerHeight - 70) && r.height < innerHeight * .6) el.scrollIntoView({ block: 'center' });
        say(step.text)('on');
        root.hidden = false;
    }

    async function start(name, ask) {
        stop();
        seen.add(name);
        localStorage.setItem('tn_guide', [...seen].join(' '));
        const mine = run = { name }, steps = GUIDES[name];
        if (name === 'hello' || name === 'learn') window.Learn.tour = true;
        window.Scene.stop();
        window.Learn.hush();
        cancelAnimationFrame(frame);
        place();
        fetchVoice(steps.slice(0, 2));
        // Голос разрешён только после касания, поэтому знакомство начинается с кнопки
        if (ask) {
            show({ text: 'Здравствуйте! Показать, как здесь всё устроено?', go: 'Показать' });
            await new Promise(r => { mine.go = r; });
            if (run !== mine) return;
        }
        for (const [i, step] of steps.entries()) {
            fetchVoice(steps.slice(i, i + 2));
            if (step.quiet) await calm(mine);
            if (run !== mine) return;
            // Новая страница появляется не сразу, а на этой всё уже видно
            if (step.at && !(!i || steps[i - 1].act ? await appear(step.at, mine) : found(step.at).length)) continue;
            if (run !== mine) return;
            const last = !steps.slice(i + 1).some(s => !s.at || found(s.at).length || step.act);
            const press = new Promise(r => { mine.go = r; });
            show(step, last);
            const told = tell(step.text, press);
            await (step.act ? press : Promise.race([press, last && !run.tv ? press : told.then(() => wait(900))]));
            if (run !== mine) return;
            window.Learn.hush();
            man.hush();
            if (mine.hit) { mine.hit = false; release(); root.hidden = true; await wait(350); }
        }
        if (run === mine) { stop(true); visit(); }
    }
    function stop(done) {
        if (!run) return;
        const { name, step } = run, own = done === true && step?.act;   // человек сам нажал кнопку урока: там уже своя фраза
        if (!root.hidden) release();
        if (!done) window.Learn.tour = false;   // пропустил показ, значит «Начать» ведёт сразу к уроку
        run = null;
        root.hidden = true;
        cancelAnimationFrame(frame);
        if (done !== true || name === 'lesson' && !own) window.Learn.hush();
        if (name === 'lesson' && !own) window.Learn.replay();   // показ прервал фразу урока, повторяем её
    }

    // Какой показ подходит тому, что сейчас на экране
    function current() {
        if (window.Learn.inLesson && document.body.dataset.view === 'learn') return 'lesson';
        const view = document.body.dataset.view;
        return view === 'learn' && !document.querySelector('.ln-hero') ? document.querySelector('.ln-welcome') ? 'hello' : document.querySelector('.ln-result [data-stage]') ? 'done' : null : view;
    }
    function visit() {
        setTimeout(() => {
            const name = current();
            if (!name || run || seen.has(name) || window.Device?.game && found('.calculator-device').length || window.isConstructorMode || document.querySelector('dialog[open], .sidebar.open, .calculator-device.role')) return;
            // Ученик пришёл по ссылке учителя: сразу к уроку, обход города ему не нужен
            if (name === 'learn' && localStorage.getItem('tn_group') === 'class') return;
            const first = !seen.size;
            if (name === 'hello') seen.add('learn');
            start(name, first);
        }, 350);
    }

    document.addEventListener('DOMContentLoaded', () => {
        document.body.append(root);
        document.getElementById('guideBtn').addEventListener('click', () => {
            if (window.Device?.game && !document.querySelector('.ln-task')?.offsetWidth) return document.getElementById('keyHelp').click();
            const name = current();
            if (name) start(name);
        });
        root.addEventListener('click', e => {
            if (e.target.closest('[data-skip]')) stop(); else if (e.target.closest('[data-go]')) run?.go?.();
        });
        // Нажатие на показанную кнопку срабатывает как обычно и ведёт показ дальше
        document.addEventListener('click', e => { if (run?.step?.at && !root.hidden && e.target.closest?.(run.step.at)) { if (run.step.end) return stop(true); run.hit = true; run.go(); } }, true);
        document.addEventListener('keydown', e => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) stop(); });
        // Первые слова загружаются раньше, чем человек нажмёт «Показать»
        if (!seen.size) fetchVoice(GUIDES.hello.slice(0, 2));
        visit();
    });
    return { visit, start, stop, get running() { return !!run; } };
})();
