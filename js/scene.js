// Экран телевизора: диалог, собранный на колёсах, разыгрывают два персонажа.
// Экран разделён, как в новостях: у каждого своё окно, окно говорящего шире и ярче.

window.Scene = (() => {
    const FRAMES = ['closed', 'half', 'open', 'blink'];
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const $ = s => document.querySelector(`#tvScreen ${s}`);

    // Один фон на все диалоги темы
    function placeOf(theme) {
        if (/stolovaya/.test(theme)) return 'canteen';
        if (/aeroport|transport|vyhodnye/.test(theme)) return 'station';
        if (/para|biblioteka|proekt|urok|metodobiedinenie|povishenie|konferenciya|plan_otchet/.test(theme)) return 'classroom';
        if (/^spec_|dekanat|stipendiya|bolnica|soveshanie|zhurnal/.test(theme)) return 'office';
        return 'campus';
    }
    const castOf = theme => ({ prof: 'prof', spec: 'spec' }[String(theme).split('_')[0]] || 'stud');

    let set = '', lines = [], at = -1, timer = 0, talker = '', options = {}, busy = false;
    let subtitles = localStorage.getItem('tn_scene_ru') !== '0';

    // Парень из ролика: кусок с речью идёт по кругу, пока звучит голос, в паузах стоит кадр молчания.
    // Кадры лежат в scene/guy, их собирает tools/scene-art/guy/loop.py
    const clip = (() => {
        const COUNT = 52, FPS = 24, FADE = 140;
        const load = async name => {
            const img = new Image();
            img.src = `scene/guy/${name}.webp`;
            await img.decode();
            return window.createImageBitmap ? createImageBitmap(img) : img;
        };
        let rest = null, loop = null, began = 0, ended = 0, last = 0, raf = 0;
        const canvas = Object.assign(document.createElement('canvas'), { className: 'face clip on', width: 640, height: 640 });
        const g = canvas.getContext('2d');
        function draw(frame, over, alpha) {
            g.clearRect(0, 0, 640, 640);
            g.drawImage(frame, 0, 0);
            if (!over) return;
            g.globalAlpha = alpha;
            g.drawImage(over, 0, 0);
            g.globalAlpha = 1;
        }
        function tick(now) {
            raf = 0;
            if (!rest) return;
            if (began && loop) {
                last = Math.max(0, Math.floor((now - began) / 1000 * FPS)) % COUNT;
                canvas.dataset.frame = last;
                draw(loop[last]);
            } else {
                // Речь кончилась: рот мягко закрывается
                const part = loop && ended ? (now - ended) / FADE : 1;
                canvas.dataset.frame = 'rest';
                if (part >= 1) return draw(rest);
                draw(loop[last], rest, Math.max(0, part));
            }
            raf = requestAnimationFrame(tick);
        }
        const wake = () => { raf = raf || requestAnimationFrame(tick); };
        let loading = false;
        return {
            canvas,
            load() {
                if (loading) return;
                loading = true;
                load('rest').then(img => { rest = img; wake(); })
                    .then(() => Promise.all(Array.from({ length: COUNT }, (_, i) => load(String(i).padStart(2, '0')))))
                    .then(list => { loop = list; wake(); })
                    .catch(() => { loading = false; });
            },
            talk(on) {
                if (on === !!began || calm.matches) return;
                began = on ? performance.now() : 0;
                ended = on ? 0 : performance.now();
                wake();
            },
        };
    })();

    // Ставит место и персонажей, сам диалог не запускает
    function prepare(theme) {
        const next = `${placeOf(theme)}:${castOf(theme)}`;
        if (next === set) return;
        set = next;
        const [place, cast] = next.split(':');
        const back = `<img class="place" src="scene/bg_${place}.webp" alt="">`;
        $('.tv-near').innerHTML = back;
        $('.tv-near').append(clip.canvas);
        clip.load();
        $('.tv-far').innerHTML = back + FRAMES.map(f => `<img class="face f-${f}" src="scene/${cast}_f_${f}.webp" alt="">`).join('');
        frame('closed');
    }
    function frame(name) {
        $('.tv-far').dataset.frame = name;
        $('.tv-far').querySelectorAll('.face').forEach(img => img.classList.toggle('on', img.classList.contains(`f-${name}`)));
    }

    // Девушка пока из отдельных картинок: губы двигаются, пока звучит голос, в остальное время она моргает
    setInterval(() => {
        if (!set || document.hidden || calm.matches) return;
        const now = $('.tv-far').dataset.frame;
        if (talker === 'far') {
            const next = FRAMES.slice(0, 3).filter(f => f !== now);
            frame(next[Math.floor(Math.random() * next.length)]);
        } else if (now !== 'closed') frame('closed');
        else if (Math.random() < 0.03) frame('blink');
    }, 125);

    function talk(side) {
        talker = side;
        clip.talk(side === 'near');
        if (!side && set) frame('closed');
    }
    function look(side) { document.getElementById('tvScreen').dataset.focus = side; }
    function caption(kk, ru) {
        $('.tv-sub b').textContent = kk || '';
        $('.tv-sub span').textContent = ru || '';
        $('.tv-sub').hidden = !kk && !ru;
        $('.tv-sub span').hidden = !subtitles && !!kk;
    }
    function hint(text, state = '') {
        $('.tv-hint').textContent = text || '';
        $('.tv-hint').dataset.state = state;
        $('.tv-hint').hidden = !text;
    }
    function buttons(list) {
        $('.tv-ask').innerHTML = '';
        $('.tv-ask').hidden = !list;
        for (const [label, fn, main] of list || []) {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = label;
            b.className = main ? 'main' : '';
            b.addEventListener('click', e => { e.stopPropagation(); fn(); });
            $('.tv-ask').append(b);
        }
    }
    function playing(on) {
        busy = on;
        document.querySelector('.calculator-device').classList.toggle('playing', on);
        document.querySelector('.calculator-device').classList.toggle('role', on && options.mine !== undefined);
    }

    // Произносит одну реплику и зовёт done, когда голос закончил
    function utter(kk, who, done) {
        const time = Math.max(1700, kk.length * 90), id = ++run;
        const end = () => { if (id !== run) return; run++; clearTimeout(timer); talk(''); done?.(); };
        clearTimeout(timer);
        talk(who);
        const voiced = window.Device?.sound !== false && window.Learn.say(kk, { voice: who === 'far' ? 'f' : 'm', onEnd: end });
        timer = setTimeout(end, voiced ? time * 3 : time);   // если голос не сообщит об окончании
    }
    let run = 0;

    function step(n) {
        clearTimeout(timer);
        run++;
        talk('');
        buttons(null);
        window.Learn.hush();
        if (n >= lines.length) {
            const { onEnd } = options;
            stop();
            return onEnd?.();
        }
        at = n;
        const { kk, ru } = lines[n], who = n === 1 ? 'far' : 'near';
        look(who);
        if (options.mine === n) return yourTurn(kk, ru);
        caption(kk, ru);
        // Сначала раскрывается окно говорящего, потом персонаж начинает говорить
        timer = setTimeout(() => utter(kk, who, () => { timer = setTimeout(() => step(n + 1), 650); }), 550);
    }

    // Роль: реплику произносит сам человек, потом сравнивает себя с образцом
    function yourTurn(kk, ru) {
        caption('', ru);
        hint('Ваша реплика. Скажите её вслух по-казахски');
        buttons([['Услышать ответ', () => {
            buttons(null);
            hint('');
            caption(kk, ru);
            utter(kk, 'far', () => {
                hint('Получилось сказать так же?');
                const go = ok => { hint(''); options.onAnswer?.(ok); step(at + 1); };
                buttons([['Пока нет', () => go(false)], ['Получилось', () => go(true), true]]);
            });
        }, true]]);
    }

    function play(theme, dialog, opts = {}) {
        stop();
        prepare(theme);
        lines = dialog;
        options = opts;
        playing(true);
        step(0);
    }
    // Одна фраза урока; при задании «на слух» субтитров нет
    function speak(theme, item, { silentText } = {}) {
        stop();
        prepare(theme);
        const who = item.circle === 'middle' ? 'far' : 'near';
        look(who);
        caption(silentText ? '' : item.kk, silentText ? '' : item.ru);
        playing(true);
        utter(item.kk, who, () => { timer = setTimeout(stop, 1200); });
    }
    function stop() {
        clearTimeout(timer);
        run++;
        if (busy) window.Learn.hush();
        lines = [];
        at = -1;
        options = {};
        talk('');
        look('');
        if (set) { caption('', ''); hint(''); buttons(null); }
        playing(false);
    }

    document.addEventListener('DOMContentLoaded', () => {
        const ru = $('.tv-ru');
        const show = () => { ru.setAttribute('aria-pressed', subtitles); if (at >= 0 && options.mine !== at) caption(lines[at].kk, lines[at].ru); };
        ru.addEventListener('click', e => {
            e.stopPropagation();
            subtitles = !subtitles;
            localStorage.setItem('tn_scene_ru', subtitles ? '1' : '0');
            show();
        });
        show();
    });
    return { prepare, play, speak, stop, hint, get busy() { return busy; }, get asking() { return options.mine === at && at >= 0; }, skip: () => { if (at >= 0 && options.mine !== at) step(at + 1); } };
})();
