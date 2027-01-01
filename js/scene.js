// Экран телевизора: диалог, собранный на колёсах, разыгрывают два персонажа.
// Экран разделён, как в новостях: у каждого своё окно, окно говорящего шире и ярче.

window.Scene = (() => {
    const $ = s => document.querySelector(`#tvScreen ${s}`);

    // Один фон на все диалоги темы
    const PLACES = {
        canteen: 'stud_stolovaya prof_stolovaya', station: 'stud_aeroport', library: 'stud_biblioteka', dorm: 'stud_obshezhitie',
        gym: 'stud_sportzal', clinic: 'stud_bolnica', street: 'stud_transport', yard: 'stud_vyhodnye prof_subbotnik', police: 'spec_policia',
        classroom: 'stud_para stud_proekt prof_urok prof_plan_otchet prof_povishenie_kvalif',
        meeting: 'stud_soveshanie prof_soveshanie prof_konferenciya prof_metodobiedinenie prof_rodit_sobran spec_planovoe_soveschanie spec_tender spec_atestacia',
        cabinet: 'stud_dekanat prof_zhurnal prof_konflikt_kollegi spec_proverka_kontrol spec_dokumentooborot spec_sluzhebnaya spec_konflikt_nachalnik spec_telefon_grazhdanin spec_telefon_kollegi',
        office: 'stud_stipendiya spec_priem_grazhdan spec_tson', campus: 'prof_konflikt_stud'
    };
    // Что видно над головами: середина кадра у парня, у девушки (доля ширины) и сдвиг вверх (доля высоты)
    const VIEWS = {
        canteen: [.45, .67, .2], station: [.75, .22, .1], library: [.7, .17, .16], dorm: [.22, .8, .3], gym: [.72, .12, .15], clinic: [.755, .345, .3],
        street: [.84, .12, .1], yard: [.2, .78, .1], police: [.35, .74, .24], classroom: [.555, .78, .3], meeting: [.37, .78, .3], cabinet: [.3, .75, .28],
        office: [.25, .78, .2], campus: [.9, .2, .25]
    };
    // У наборов пользователей место угадываем по названию
    const WORDS = [
        ['canteen', /столов|кафе|ресторан|магазин|рын(ок|к)|базар|еда|обед|покупк/], ['station', /аэропорт|вокзал|поезд|самол/],
        ['street', /автобус|такси|дорог|улиц|транспорт|останов/], ['clinic', /аптек|больниц|врач|здоров|поликлиник|лекарств/], ['library', /библиот|книг/],
        ['gym', /спорт|трениров|фитнес/], ['dorm', /общежит|сосед|дом|квартир|семь/], ['police', /полиц|штраф/], ['yard', /выходн|парк|прогул|погод|знаком|природ/],
        ['meeting', /совещ|собран|конференц|встреч/], ['classroom', /урок|школ|универ|колледж|заняти|лекци|экзамен/], ['cabinet', /работ|офис|документ|собесед|начальн|телефон|звон/],
        ['office', /банк|цон|почт|приём|прием/]
    ];
    function placeOf(theme) {
        const ready = Object.keys(PLACES).find(p => PLACES[p].split(' ').includes(theme));
        if (ready) return ready;
        const title = String(window.WHEELS_LIBRARY[theme]?.titleRu || theme).toLowerCase();
        return WORDS.find(([, w]) => w.test(title))?.[0] || 'campus';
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
            const [near, far, up] = VIEWS[place], x = ((side === 'near' ? near : far) - .1) / .8 * 100;
            $(`.tv-${side}`).innerHTML = `<img class="place" fetchpriority="low" src="scene/bg_${place}.webp" alt="" style="top:${-up * 100}%;object-position:${Math.min(100, Math.max(0, x))}% 50%">`;
            $(`.tv-${side}`).append(actors[side].canvas);
            actors[side].load();
        }
    }
    // Голос ещё загружается: телевизор «прогревается», чтобы тишина не выглядела поломкой
    let warming = 0;
    function warm(on) {
        clearTimeout(warming);
        if (on) warming = setTimeout(() => document.getElementById('tvScreen').classList.add('warm'), 300);
        else document.getElementById('tvScreen').classList.remove('warm');
    }
    const silence = () => { warm(false); Object.values(actors).forEach(a => a.hush()); };
    function look(side) { document.getElementById('tvScreen').dataset.focus = side; }
    // На трудных ступенях игры перевода нет ни в словах, ни в голосе, а «на слух» нет и казахских слов
    const strict = () => { const g = window.Device?.game; return g?.hard && !g.reveal ? g.hard : ''; };
    function caption(kk, ru) {
        if (strict()) { ru = ''; if (strict() === 'ear') kk = ''; }
        $('.tv-sub b').textContent = kk || '';
        $('.tv-sub span').textContent = ru || '';
        $('.tv-sub').hidden = !kk && !ru;
        $('.tv-sub').classList.toggle('long', (kk || '').length > 30 || (ru || '').length > 44);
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
        document.querySelector('.calculator-device').classList.toggle('role', on && !!options.mine);
    }

    // Персонаж произносит текст и зовёт done, когда голос закончил
    let run = 0, opened = -1e4, blocked = false;
    const unblock = () => { if (blocked) { blocked = false; hint(''); } };
    // begin: голос зазвучал, в этот же миг появляются слова и двигаются губы
    function utter(text, who, done, { ru, slow, read, begin } = {}) {
        const time = Math.max(ru ? 1200 : 1700, text.length * 90), id = ++run;
        const end = () => { if (id !== run) return; run++; clearTimeout(timer); silence(); done?.(); };
        clearTimeout(timer);
        const go = () => { warm(false); begin?.(); begin = null; };
        const voice = ru ? (who === 'far' ? 'w' : 'r') : (who === 'far' ? 'f' : 'm');
        const voiced = window.Device?.sound !== false && window.Learn.say(text, {
            voice, slow, onEnd: end,
            onStart: sound => {
                if (id !== run) return;
                go();
                actors[who].speak(text, 0, sound);
                clearTimeout(timer);
                timer = setTimeout(end, time * 4);
            },
            onFail: e => {
                if (id !== run) return;
                if (e.name !== 'NotAllowedError') return late();
                // Браузер запретил звук: ждём касания и повторяем эту же фразу
                clearTimeout(timer);
                silence();
                go();
                hint('Нажмите, чтобы включить голос', 'warn');
                blocked = true;
                window.Sound.onOpen(() => { if (id === run) { opened = performance.now(); unblock(); utter(text, who, done, { ru, slow, read }); } });
            }
        });
        // Без записи казахскую фразу персонаж проговаривает беззвучно, перевод только читают
        const mute = () => {
            go();
            if (!ru) actors[who].speak(text, time / 1000);
            clearTimeout(timer);
            timer = setTimeout(end, ru && !read ? 900 : time);
        };
        const late = () => { if (id !== run) return; window.Learn.hush(); hint('Голос не загрузился, проверьте интернет', 'warn'); mute(); };
        if (voiced) { warm(true); timer = setTimeout(late, 9000); }
        else mute();
    }
    // По-казахски и сразу по-русски тем же голосом: так фраза запоминается
    function utterBoth({ kk, ru }, who, done, { slow, kkOnly, begin } = {}) {
        utter(kk, who, () => {
            if (kkOnly || !russian || !ru || strict()) return done();
            timer = setTimeout(() => utter(ru, who, done, { ru: true }), 250);
        }, { slow, begin });
    }

    function step(n) {
        unblock();
        clearTimeout(timer);
        run++;
        silence();
        buttons(null);
        window.Learn.hush();
        if (n >= lines.length) {
            const { onEnd } = options;
            options = {};
            stop();
            return onEnd?.();
        }
        at = n;
        const { kk, ru } = lines[n], who = n === 1 ? 'far' : 'near';
        look(who);
        if (isMine(n)) return yourTurn(kk, ru, who);
        caption('', '');
        options.onLine?.(n);
        // Сначала раскрывается окно говорящего, потом персонаж начинает говорить
        timer = setTimeout(() => utterBoth({ kk, ru }, who, () => {
            if (!options.repeat) { timer = setTimeout(() => step(n + 1), 500); return; }
            // Тишина, чтобы повторить вслух: чем длиннее фраза, тем дольше
            const wait = Math.min(9000, 1800 + kk.length * 95);
            hint('Повторите вслух', 'ok');
            options.onRepeat?.(wait);
            timer = setTimeout(() => { hint(''); step(n + 1); }, wait);
        }, { begin: () => caption(kk, ru) }), 450);
    }

    // Роль: реплику произносит сам человек, потом сравнивает себя с образцом
    const isMine = n => !!options.mine?.includes(n);
    function yourTurn(kk, ru, who) {
        caption('', ru);
        hint('Скажите по-казахски');
        buttons([['Услышать ответ', () => {
            buttons(null);
            hint('');
            utter(kk, who, () => {
                hint('Получилось сказать так же?');
                const go = ok => { hint(''); options.onAnswer?.(ok, at); step(at + 1); };
                buttons([['Пока нет', () => go(false)], ['Получилось', () => go(true), true]]);
            }, { begin: () => caption(kk, ru) });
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
        caption('', '');
        if (window.Device?.sound !== false && russian && !kkOnly && item.ru) window.Learn.preload(item.ru, who === 'far' ? 'w' : 'r')?.catch(() => {});
        if (window.Device?.sound === false) hint('Звук выключен, включите его кнопкой «Звук»', 'warn');
        playing(true);
        utterBoth(item, who, () => {
            if (onEnd) { stop(); return onEnd(); }
            timer = setTimeout(stop, 1200);
        }, { slow, kkOnly, begin: () => caption(silentText ? '' : item.kk, kkOnly ? '' : item.ru) });
    }
    // Парень объясняет по-русски. Слова показывает аппарат, под парнем остаётся его вопрос
    function tell(theme, text, { line, onEnd } = {}) {
        stop();
        prepare(theme);
        look('near');
        caption(line?.kk, line?.ru);
        playing(true);
        utter(text, 'near', () => { stop(); onEnd?.(); }, { ru: true, read: true });
    }
    // Надпись и кнопки, которые остаются на экране, пока человек думает
    function prompt(text, { line, state, list, side = '' } = {}) {
        look(side);
        hint(text, state);
        caption(line?.kk, line?.ru);
        buttons(list);
    }
    function stop() {
        const { onStop } = options;
        blocked = false;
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
        onStop?.();   // диалог прервали на середине
    }

    document.addEventListener('DOMContentLoaded', () => {
        const ru = $('.tv-ru');
        const show = () => { ru.setAttribute('aria-pressed', russian); if (at >= 0 && !isMine(at)) caption(lines[at].kk, lines[at].ru); };
        ru.addEventListener('click', e => {
            e.stopPropagation();
            russian = !russian;
            localStorage.setItem('tn_scene_ru', russian ? '1' : '0');
            show();
        });
        show();
    });
    // Подсказки говорит тот же парень с экрана
    function host(on) {
        look(on ? 'near' : '');
        document.querySelector('.calculator-device').classList.toggle('hosting', on);
        document.getElementById('tvScreen').classList.toggle('hosting', on);
        silence();
        actors.near.live(on);
        return actors.near;
    }
    return { host, placeOf, prepare, play, speak, tell, stop, hint, prompt, get dialog() { return lines.length > 0; }, get busy() { return busy; }, get asking() { return at >= 0 && isMine(at); }, skip: () => { if (!blocked && performance.now() - opened > 700 && at >= 0 && !isMine(at)) step(at + 1); } };
})();
