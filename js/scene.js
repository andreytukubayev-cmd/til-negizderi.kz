// Экран телевизора: диалог, собранный на колёсах, разыгрывают два персонажа.
// Экран разделён, как в новостях: у каждого своё окно, окно говорящего шире и ярче.

window.Scene = (() => {
    const $ = s => document.querySelector(`#tvScreen ${s}`);

    // Один фон на все диалоги темы
    function placeOf(theme) {
        // У наборов пользователей место угадываем по названию
        const title = /^(own|custom)_|\s|^[А-ЯЁ]/.test(theme) ? String(window.WHEELS_LIBRARY[theme]?.titleRu || theme).toLowerCase() : '';
        if (/столов|кафе|ресторан|магазин|рынок|рынк|базар|еда|обед/.test(title)) return 'canteen';
        if (/аэропорт|вокзал|автобус|такси|поезд|дорог|поездк/.test(title)) return 'station';
        if (/урок|школ|универ|колледж|заняти|лекци|библиот|экзамен/.test(title)) return 'classroom';
        if (/работ|офис|банк|аптек|больниц|врач|документ|собесед|совещ/.test(title)) return 'office';
        if (/stolovaya/.test(theme)) return 'canteen';
        if (/aeroport|transport|vyhodnye/.test(theme)) return 'station';
        if (/para|biblioteka|proekt|urok|metodobiedinenie|povishenie|konferenciya|plan_otchet/.test(theme)) return 'classroom';
        if (/^spec_|dekanat|stipendiya|bolnica|soveshanie|zhurnal/.test(theme)) return 'office';
        return 'campus';
    }

    let set = '', lines = [], at = -1, timer = 0, options = {}, busy = false;
    let russian = localStorage.getItem('tn_scene_ru') !== '0';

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
        $('.tv-sub span').hidden = !russian && !!kk;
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
        for (const el of ['.calculator-device', '#tvScreen']) document.querySelector(el).classList.toggle('playing', on);
        document.querySelector('.calculator-device').classList.toggle('role', on && options.mine !== undefined);
    }

    // Персонаж произносит текст и зовёт done, когда голос закончил
    let run = 0;
    function utter(text, who, done, { ru, slow } = {}) {
        const time = Math.max(ru ? 1200 : 1700, text.length * 90), id = ++run;
        const end = () => { if (id !== run) return; run++; clearTimeout(timer); silence(); done?.(); };
        clearTimeout(timer);
        const voice = ru ? (who === 'far' ? 'w' : 'r') : (who === 'far' ? 'f' : 'm');
        const voiced = window.Device?.sound !== false && window.Learn.say(text, {
            voice, slow, onEnd: end,
            onStart: sound => {
                if (id !== run) return;
                actors[who].speak(text, 0, sound);
                clearTimeout(timer);
                timer = setTimeout(end, time * 4);
            },
            onFail: e => {
                if (id !== run) return;
                if (e.name !== 'NotAllowedError') { hint('Голос не загрузился, проверьте интернет', 'warn'); return mute(); }
                // Браузер запретил звук: ждём касания и повторяем эту же фразу
                clearTimeout(timer);
                silence();
                hint('Браузер не пустил голос', 'warn');
                buttons([['Включить голос', () => { hint(''); buttons(null); utter(text, who, done, { ru, slow }); }, true]]);
            }
        });
        // Без записи казахскую фразу персонаж проговаривает беззвучно, перевод только читают
        const mute = () => {
            if (!ru) actors[who].speak(text, time / 1000);
            clearTimeout(timer);
            timer = setTimeout(end, ru ? 900 : time);
        };
        if (voiced) timer = setTimeout(end, 15000);   // если голос не сообщит об окончании
        else mute();
    }
    // По-казахски и сразу по-русски тем же голосом: так фраза запоминается
    function utterBoth({ kk, ru }, who, done, { slow, kkOnly } = {}) {
        utter(kk, who, () => {
            if (kkOnly || !russian || !ru) return done();
            timer = setTimeout(() => utter(ru, who, done, { ru: true }), 250);
        }, { slow });
    }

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
        timer = setTimeout(() => utterBoth({ kk, ru }, who, () => { timer = setTimeout(() => step(n + 1), 500); }), 450);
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
        // Новые фразы сервер озвучивает пару секунд, поэтому просим их заранее
        if (window.Device?.sound !== false) dialog.forEach((l, i) => {
            window.Learn.preload(l.kk, i === 1 ? 'f' : 'm')?.catch(() => {});
            if (russian && l.ru) window.Learn.preload(l.ru, i === 1 ? 'w' : 'r')?.catch(() => {});
        });
        playing(true);
        step(0);
    }
    // Одна фраза урока; при задании «на слух» субтитров нет
    function speak(theme, item, { silentText, kkOnly = silentText, slow, onEnd } = {}) {
        stop();
        prepare(theme);
        const who = item.circle === 'middle' ? 'far' : 'near';
        look(who);
        caption(silentText ? '' : item.kk, kkOnly ? '' : item.ru);
        if (window.Device?.sound === false) hint('Звук выключен, его включает ручка «Звук»', 'warn');
        playing(true);
        utterBoth(item, who, () => {
            if (onEnd) { stop(); return onEnd(); }
            timer = setTimeout(stop, 1200);
        }, { slow, kkOnly });
    }
    // Надпись и кнопки, которые остаются на экране, пока человек думает
    function prompt(text, { line, state, list, side = '' } = {}) {
        look(side);
        hint(text, state);
        caption(line?.kk, line?.ru);
        buttons(list);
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
        const show = () => { ru.setAttribute('aria-pressed', russian); if (at >= 0 && options.mine !== at) caption(lines[at].kk, lines[at].ru); };
        ru.addEventListener('click', e => {
            e.stopPropagation();
            russian = !russian;
            localStorage.setItem('tn_scene_ru', russian ? '1' : '0');
            show();
        });
        show();
    });
    return { prepare, play, speak, stop, hint, prompt, get dialog() { return lines.length > 0; }, get busy() { return busy; }, get asking() { return options.mine === at && at >= 0; }, skip: () => { if (at >= 0 && options.mine !== at) step(at + 1); } };
})();
