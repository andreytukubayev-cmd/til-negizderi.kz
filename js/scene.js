// Экран телевизора: диалог, собранный на колёсах, разыгрывают два персонажа.
// Экран разделён, как в новостях: у каждого своё окно, окно говорящего шире и ярче.

window.Scene = (() => {
    const $ = s => document.querySelector(`#tvScreen ${s}`);

    // Один фон на все диалоги темы
    function placeOf(theme) {
        if (/stolovaya/.test(theme)) return 'canteen';
        if (/aeroport|transport|vyhodnye/.test(theme)) return 'station';
        if (/para|biblioteka|proekt|urok|metodobiedinenie|povishenie|konferenciya|plan_otchet/.test(theme)) return 'classroom';
        if (/^spec_|dekanat|stipendiya|bolnica|soveshanie|zhurnal/.test(theme)) return 'office';
        return 'campus';
    }

    let set = '', lines = [], at = -1, timer = 0, options = {}, busy = false;
    let subtitles = localStorage.getItem('tn_scene_ru') !== '0';

    // Слева парень, справа девушка: оба из роликов, губы подбирает js/talker.js
    const actors = { near: window.Talker.create('guy'), far: window.Talker.create('girl') };

    // Ставит место и персонажей, сам диалог не запускает
    function prepare(theme) {
        const place = placeOf(theme);
        if (place === set) return;
        set = place;
        for (const side of ['near', 'far']) {
            $(`.tv-${side}`).innerHTML = `<img class="place" src="scene/bg_${place}.webp" alt="">`;
            $(`.tv-${side}`).append(actors[side].canvas);
            actors[side].load();
        }
    }
    const silence = () => Object.values(actors).forEach(a => a.hush());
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
        Object.values(actors).forEach(a => a.live(on));
        document.querySelector('.calculator-device').classList.toggle('playing', on);
        document.querySelector('.calculator-device').classList.toggle('role', on && options.mine !== undefined);
    }

    // Произносит одну реплику и зовёт done, когда голос закончил
    function utter(kk, who, done) {
        const time = Math.max(1700, kk.length * 90), id = ++run;
        const end = () => { if (id !== run) return; run++; clearTimeout(timer); silence(); done?.(); };
        clearTimeout(timer);
        const voiced = window.Device?.sound !== false && window.Learn.say(kk, {
            voice: who === 'far' ? 'f' : 'm', onEnd: end, onStart: sound => { if (id === run) actors[who].speak(kk, 0, sound); }
        });
        if (!voiced) actors[who].speak(kk, time / 1000);
        timer = setTimeout(end, voiced ? time * 3 : time);   // если голос не сообщит об окончании
    }
    let run = 0;

    function step(n) {
        clearTimeout(timer);
        run++;
        silence();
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
        silence();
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
