// Живые подсказки: парень объясняет голосом, рука показывает, куда нажать, остальное затемнено.
// У каждой вкладки свой короткий показ: сам включается при первом открытии, потом по кнопке «?».
const GuideCore = (() => {
    const HELLO = 'Здравствуйте! Здесь вы заговорите по-казахски: послушаете разговор и ответите сами.';
    // at: что показать, act: человек нажимает это сам, quiet: сначала дождаться конца сцены
    const START = { at: '.ln-hero > [data-stage]', text: 'Нажмите эту кнопку, и мы вместе разберём разговор.', act: true };
    const GUIDES = {
        hello: [{ text: HELLO }, { at: '.ln-choice', text: 'Где вам нужен казахский? Выберите, и я подберу разговоры.', act: true }, START],
        learn: [
            { at: '.ln-stages', text: 'Это шаги одной темы. За каждый шаг вы получаете звёзды.' },
            { at: '.calculator-device', text: 'А это колёса. Крутите их и собирайте свои разговоры.' },
            START
        ],
        lesson: [
            { at: '#tvScreen', text: 'Смотрите на нас и слушайте. Каждую фразу повторите вслух.' },
            { at: '.ln-opts', text: 'Выберите здесь верный ответ.' },
            { at: '.ln-tiles', text: 'Нажимайте на слова по порядку, чтобы собрать фразу.' },
            { at: '#foot [data-next]', text: 'Потом нажмите «Дальше».' }
        ],
        wheel: [
            { at: '#keyScene', text: 'Нажмите «Смотреть», и мы разыграем разговор с колёс.', act: true },
            { at: '[data-turn=middle]', text: 'Поверните колесо этой кнопкой или пальцем. Девушка ответит по-другому.', act: true, quiet: true },
            { at: '#keyTheme', text: 'Здесь меняют тему разговора.', quiet: true },
            { at: '#keyGame', text: 'А это игра: я спрашиваю, вы ищете ответ. Попробуйте!' }
        ],
        dict: [
            { at: '.ln-spot', text: 'Выберите, где вы сейчас, и я покажу готовые разговоры.', act: true },
            { at: '.ln-talk:first-of-type', text: 'Нажмите на разговор, и мы его произнесём.', act: true }
        ],
        chat: [
            { at: '#chatForm', text: 'Напишите по-русски, что хотите сказать. Помощник переведёт или составит разговор.' },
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
    let run = null, man = null, frame = 0;
    const root = document.createElement('div'), $ = s => root.querySelector(s);
    root.id = 'guide';
    root.hidden = true;
    root.innerHTML = `<div class="gd-block"></div><div class="gd-dim"></div><div class="gd-ring"></div>
        <section class="gd-card" role="dialog" aria-label="Подсказка"><div class="gd-face"></div><p aria-live="polite"></p><div class="gd-keys"><button type="button" data-skip>Пропустить</button><button type="button" data-go>Дальше</button></div></section>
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
    // Рамка, затемнение, карточка и рука следуют за элементом, даже если страница сдвинулась
    function place() {
        frame = requestAnimationFrame(place);
        if (!run || root.hidden) return;
        const a = area(run.step?.at), W = innerWidth, H = innerHeight, card = $('.gd-card'), cw = card.offsetWidth, ch = card.offsetHeight, gap = 14;
        for (const s of ['.gd-ring', '.gd-hand']) $(s).hidden = !a;
        $('.gd-dim').classList.toggle('dark', !a);   // с рамкой темноту даёт её тень: у неё круглые углы
        $('.gd-dim').style.clipPath = a ? `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${a.x}px ${a.y}px, ${a.r}px ${a.y}px, ${a.r}px ${a.b}px, ${a.x}px ${a.b}px, ${a.x}px ${a.y}px)` : '';
        const middle = (n, size, max) => Math.max(8, Math.min(max - size - 8, n - size / 2));
        let x = (W - cw) / 2, y = (H - ch) / 2;
        if (a) {
            Object.assign($('.gd-ring').style, { transform: `translate(${a.x}px, ${a.y}px)`, width: `${a.r - a.x}px`, height: `${a.b - a.y}px` });
            const cx = (a.x + a.r) / 2, cy = (a.y + a.b) / 2, rooms = [['down', H - a.b - ch], ['up', a.y - ch], ['right', W - a.r - cw], ['left', a.x - cw]];
            const side = (rooms.find(([, n]) => n >= gap * 2) || rooms.sort((p, q) => q[1] - p[1])[0])[0];
            if (side === 'down' || side === 'up') { x = middle(cx, cw, W); y = side === 'down' ? a.b + gap : a.y - ch - gap; }
            else { y = middle(cy, ch, H); x = side === 'right' ? a.r + gap : a.x - cw - gap; }
            x = Math.max(8, Math.min(W - cw - 8, x)); y = Math.max(8, Math.min(H - ch - 8, y));
            // Рука стоит в нижней правой части элемента и не закрывает карточку
            $('.gd-hand').style.transform = `translate(${Math.min(W - 50, a.x + (a.r - a.x) * .72)}px, ${Math.min(H - 48, a.y + (a.b - a.y) * (a.b - a.y > 130 ? .5 : .55))}px)`;
        }
        card.style.transform = `translate(${x}px, ${y}px)`;
    }

    // Голос и губы; без звука карточка остаётся столько, сколько нужно, чтобы прочитать
    function tell(text) {
        return new Promise(done => {
            const mine = run, end = () => { if (run === mine) man.hush(); done(); };
            let timer = setTimeout(end, Math.max(2500, text.length * 75));
            if (window.Device?.sound === false) return;
            window.Learn.say(text, {
                voice: 'r', onEnd: () => { clearTimeout(timer); end(); },
                onStart: sound => { if (run !== mine) return; clearTimeout(timer); timer = setTimeout(end, 15000); man.speak(text, 0, sound); }
            });
        });
    }
    // Ждёт, пока на экране появится нужный элемент
    async function appear(at, mine) {
        for (let i = 0; i < 12 && run === mine; i++) {
            if (found(at).length) return true;
            await wait(100);
        }
        return false;
    }
    async function calm(mine) {
        root.hidden = true;
        await wait(700);
        while (run === mine && window.Scene.busy) await wait(200);
    }
    function show(step, last) {
        run.step = step;
        $('p').textContent = step.text;
        $('.gd-block').hidden = !!step.act;
        $('[data-go]').hidden = !!step.act;
        $('[data-go]').textContent = step.go || (last ? 'Понятно' : 'Дальше');
        $('[data-skip]').hidden = last && !step.act;
        root.classList.toggle('act', !!step.act);
        root.hidden = false;
        const el = step.at && found(step.at)[0], r = el?.getBoundingClientRect();
        if (r && (r.top < 50 || r.bottom > innerHeight - 70) && r.height < innerHeight * .6) el.scrollIntoView({ block: 'center' });
    }

    async function start(name, ask) {
        stop();
        seen.add(name);
        localStorage.setItem('tn_guide', [...seen].join(' '));
        const mine = run = { name };
        if (!man) { man = window.Talker.create('guy'); $('.gd-face').append(man.canvas); }
        man.load();
        window.Scene.stop();
        window.Learn.hush();
        cancelAnimationFrame(frame);
        place();
        // Голос разрешён только после касания, поэтому знакомство начинается с кнопки
        if (ask) {
            show({ text: 'Здравствуйте! Показать, как здесь всё устроено?', go: 'Показать' });
            await new Promise(r => { mine.go = r; });
            if (run !== mine) return;
        }
        man.live(true);
        const steps = GUIDES[name];
        for (const [i, step] of steps.entries()) {
            if (step.quiet) await calm(mine);
            if (run !== mine) return;
            // Новая страница появляется не сразу, а на этой всё уже видно
            if (step.at && !(!i || steps[i - 1].act ? await appear(step.at, mine) : found(step.at).length)) continue;
            if (run !== mine) return;
            const last = !steps.slice(i + 1).some(s => !s.at || found(s.at).length || step.act);
            const press = new Promise(r => { mine.go = r; });
            show(step, last);
            const told = tell(step.text);
            await (step.act ? press : Promise.race([press, last ? press : told.then(() => wait(900))]));
            if (run !== mine) return;
            window.Learn.hush();
            man.hush();
            if (step.act) { root.hidden = true; await wait(350); }
        }
        if (run === mine) stop(true);
    }
    function stop(done) {
        if (!run) return;
        const { name } = run;
        run = null;
        root.hidden = true;
        cancelAnimationFrame(frame);
        man?.live(false);
        if (done !== true || name === 'lesson') window.Learn.hush();
        if (name === 'lesson') window.Learn.replay();   // показ прервал фразу урока, повторяем её
    }

    // Какой показ подходит тому, что сейчас на экране
    function current() {
        if (window.Learn.inLesson && document.body.dataset.view === 'learn') return 'lesson';
        const view = document.body.dataset.view;
        return view === 'learn' && !document.querySelector('.ln-hero') ? document.querySelector('.ln-welcome') ? 'hello' : null : view;
    }
    function visit() {
        setTimeout(() => {
            const name = current();
            if (!name || run || seen.has(name) || window.Device?.game || window.isConstructorMode || document.querySelector('dialog[open], .sidebar.open')) return;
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
        document.addEventListener('click', e => { if (run?.step?.act && !root.hidden && e.target.closest?.(run.step.at)) run.go(); }, true);
        document.addEventListener('keydown', e => { if (e.key === 'Escape') stop(); });
        visit();
    });
    return { visit, start, stop, get running() { return !!run; } };
})();
