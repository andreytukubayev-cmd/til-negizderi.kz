// Карта города: маршрут это один день. По улицам едет парень, пройденные места загораются, вечером ждёт финал.
// Место это обычная тема. Главная дорога собрана из восьми тем, остальные стоят в переулках.
const CityCore = (() => {
    const DAYS = {
        stud: {
            main: [['stud_stolovaya', '8:00'], ['stud_transport', '8:30'], ['stud_para', '9:00'], ['stud_biblioteka', '11:00'], ['stud_dekanat', '13:00'], ['stud_proekt', '15:00'], ['stud_sportzal', '17:00'], ['stud_obshezhitie', '19:00']],
            side: ['stud_soveshanie', 'stud_bolnica', 'stud_stipendiya', 'stud_aeroport', 'stud_vyhodnye']
        },
        prof: {
            main: [['prof_stolovaya', '8:00'], ['prof_urok', '8:30'], ['prof_zhurnal', '10:00'], ['prof_konflikt_stud', '11:00'], ['prof_plan_otchet', '13:00'], ['prof_soveshanie', '15:00'], ['prof_konflikt_kollegi', '16:30'], ['prof_rodit_sobran', '18:00']],
            side: ['prof_konferenciya', 'prof_subbotnik', 'prof_metodobiedinenie', 'prof_povishenie_kvalif']
        },
        spec: {
            main: [['spec_planovoe_soveschanie', '9:00'], ['spec_priem_grazhdan', '10:00'], ['spec_telefon_grazhdanin', '11:00'], ['spec_dokumentooborot', '12:00'], ['spec_sluzhebnaya', '14:00'], ['spec_telefon_kollegi', '15:00'], ['spec_proverka_kontrol', '16:00'], ['spec_tson', '17:30']],
            side: ['spec_policia', 'spec_atestacia', 'spec_tender', 'spec_konflikt_nachalnik']
        },
        shk: {
            main: [['shk_utro', '7:00'], ['shk_doroga', '7:30'], ['shk_urok', '8:00'], ['shk_peremena', '9:40'], ['shk_stolovaya', '11:00'], ['shk_kontrolnaya', '12:00'], ['shk_kruzhok', '15:00'], ['shk_druzya', '18:00']],
            side: ['shk_domashka', 'shk_prazdnik', 'shk_telefon', 'shk_magazin', 'shk_video', 'shk_chat', 'shk_dostavka']
        },
        // Общие уровни: до города по занятиям и после него
        easy: {
            main: [['easy_salem', '8:00'], ['easy_kafe', '9:00'], ['easy_koshe', '10:00'], ['easy_duken', '12:00'], ['easy_uaqyt', '14:00'], ['easy_telefon', '15:00'], ['easy_densaulyq', '17:00'], ['easy_qonaq', '19:00']],
            side: []
        },
        long: {
            main: [['long_dos', '9:00'], ['long_pater', '10:00'], ['long_emhana', '11:00'], ['long_zhol', '13:00'], ['long_zhumys', '14:00'], ['long_sheber', '16:00'], ['long_dastur', '18:00'], ['long_pikir', '20:00']],
            side: []
        }
    };
    // Точки на дорогах. Переулок всегда выходит к своему месту на главной дороге
    const ROAD = [[48, 84], [146, 80], [244, 84], [246, 182], [148, 178], [144, 274], [242, 278], [240, 374], [338, 372]];
    const LANES = [[2, [340, 80]], [3, [342, 186]], [4, [50, 182]], [5, [48, 278]], [6, [340, 274]], [7, [144, 372]], [7, [48, 374]]];
    const order = (group, ids) => {
        const d = DAYS[group], list = d ? [...d.main.map(m => m[0]), ...d.side] : [];
        return [...list.filter(id => ids.includes(id)), ...ids.filter(id => !list.includes(id))];
    };
    // Где стоит тема: main от 0 до 7 или переулок от него
    function spot(group, id) {
        const d = DAYS[group], n = d?.main.findIndex(m => m[0] === id) ?? -1;
        if (n >= 0) return { main: n, at: ROAD[n], time: d.main[n][1] };
        const k = d?.side.indexOf(id) ?? -1;
        return k >= 0 ? { main: LANES[k][0], at: LANES[k][1], side: true } : null;
    }
    // Дорога от места к месту по улицам, а не напрямик
    function way(group, from, to) {
        const a = spot(group, from), b = spot(group, to), list = [a.at], step = a.main <= b.main ? 1 : -1;
        if (from === to) return list;
        for (let n = a.main; n !== b.main + step; n += step) list.push(ROAD[n]);
        list.push(b.at);
        return list.filter((p, i) => !i || p !== list[i - 1]);
    }
    return { DAYS, ROAD, LANES, order, spot, way };
})();

if (typeof module !== 'undefined') module.exports = CityCore;
else window.City = (() => {
    const { DAYS, ROAD, LANES, order, spot, way } = CityCore;
    const box = (x, y, w, h, fill, r = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
    const win = (x, y, cols, rows, dx = 8, dy = 9) => Array.from({ length: cols * rows }, (_, i) => `<rect class="w" x="${x + i % cols * dx}" y="${y + Math.floor(i / cols) * dy}" width="5" height="6" rx="1"/>`).join('');
    const path = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`, dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
    const line = (d, color, w = 2) => path(d, 'none', `stroke="${color}" stroke-width="${w}" stroke-linecap="round"`);
    const tree = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${box(-1, -6, 2, 6, '#8a6a4f', 0)}${dot(0, -11, 7, '#5dbb74')}${dot(-2, -13, 3.5, '#86d497')}</g>`;
    // Домики: низ посередине, высота до 48
    const HOUSES = {
        canteen: box(-22, -25, 44, 25, '#fff0d2') + win(-17, -14, 2, 1, 9) + box(7, -15, 9, 15, '#a5502f') + [0, 1, 2, 3, 4, 5].map(i => path(`M${-25 + i * 8.4} -32h8.400v8a4.2 4.2 0 0 1 -8.4 0z`, i % 2 ? '#fff' : '#ff6b5e')).join('') + box(-7, -45, 12, 10, '#ffb52e', 3) + line('M5 -42a3.5 3.5 0 0 1 0 6', '#ffb52e', 2.5) + line('M-4 -48v-1M1 -48v-1', '#c98500'),
        street: line('M22 0V-36', '#50646e', 2.5) + box(15, -44, 14, 11, '#4f8df7', 3) + box(-26, -27, 44, 22, '#22c3d1', 6) + win(-22, -22, 4, 1, 9) + box(-26, -11, 44, 3, '#fff', 0) + dot(-15, -4, 4.5, '#22313a') + dot(8, -4, 4.5, '#22313a') + dot(-15, -4, 1.6, '#fff') + dot(8, -4, 1.6, '#fff'),
        classroom: box(-24, -24, 48, 24, '#ff8a7d') + path('M-27 -24L0 -39L27 -24Z', '#c9473a') + [-19, -10, 6, 15].map(x => box(x, -21, 4, 21, '#fff3ee', 1)).join('') + box(-4, -14, 8, 14, '#7c2d25') + line('M0 -39v-9', '#50646e', 1.5) + path('M0 -48h10l-3 3 3 3h-10z', '#22c3d1'),
        library: box(-24, -9, 48, 9, '#4f8df7') + box(-20, -18, 42, 9, '#ffcf33') + box(-23, -27, 40, 9, '#ff6b5e') + box(-17, -36, 36, 9, '#5ccf72') + [[-24, -9], [-20, -18], [-23, -27], [-17, -36]].map(([x, y]) => box(x + 5, y + 1.5, 3, 6, '#fff', 0)).join('') + path('M-12 -36L-2 -46 12 -36Z', '#c184ff'),
        cabinet: box(-20, -26, 16, 26, '#9cc3ff') + box(-6, -46, 26, 46, '#5b9bff') + win(-2, -42, 3, 4, 7.5, 9) + win(-17, -22, 1, 2) + box(3, -7, 8, 7, '#24406e'),
        gym: path('M-25 0V-14a25 22 0 0 1 50 0V0Z', '#a678f5') + path('M-25 -14a25 22 0 0 1 50 0Z', '#8457d8') + box(-6, -10, 12, 10, '#4b2f86') + line('M-9 -23H9', '#fff', 3) + line('M-10 -28v10M10 -28v10', '#fff', 4) + win(-20, -11, 1, 1) + win(15, -11, 1, 1),
        dorm: box(-23, -38, 46, 38, '#f0a06c') + box(-25, -41, 50, 5, '#c9703d') + win(-18, -33, 5, 2, 8) + win(-18, -14, 2, 1, 8) + win(6, -14, 2, 1, 8) + box(-4, -13, 8, 13, '#7a3f1f'),
        yard: tree(-20, 0, 1.1) + tree(21, 0, .9) + `<g class="wheel-fair">${dot(0, -24, 19, 'none')}<circle cx="0" cy="-24" r="17" fill="none" stroke="#ff6b5e" stroke-width="2.5"/>${[0, 45, 90, 135].map(a => `<path d="M0 -41V-7" stroke="#ff9d8f" stroke-width="1.2" transform="rotate(${a} 0 -24)"/>`).join('')}${[0, 60, 120, 180, 240, 300].map((a, i) => `<circle cx="0" cy="-41" r="3.5" fill="${['#ffcf33', '#22c3d1', '#a678f5'][i % 3]}" transform="rotate(${a} 0 -24)"/>`).join('')}</g>` + line('M0 -24L-9 0M0 -24L9 0', '#50646e', 2.5),
        station: box(-25, -17, 34, 17, '#d7e6ee') + win(-21, -12, 4, 1, 8) + box(12, -32, 8, 32, '#9db6c3') + path('M7 -42h18l-3 11H10z', '#22c3d1') + `<g transform="translate(-9 -32) rotate(-14)">${path('M-15 0h24q6 -1 7 -4q-3 -3 -8 -3h-19l-5 -6h-4l2 9z', '#fff', 'stroke="#4f8df7" stroke-width="1.5"')}${path('M-3 -3l-7 9h4l10 -9z', '#4f8df7')}</g>`,
        meeting: path('M-25 -13a25 27 0 0 1 50 0Z', '#4fd1c5') + line('M0 -40v-7', '#50646e', 1.5) + path('M0 -48h9v5h-9z', '#ffcf33') + box(-26, -14, 52, 14, '#e9fbf8') + win(-21, -10, 5, 1, 9.5) + line('M-13 -14Q-12 -32 0 -40M13 -14Q12 -32 0 -40', '#2fa79b', 1.5),
        office: box(-23, -28, 46, 28, '#bfeee6') + box(-25, -32, 50, 6, '#14a394') + win(-18, -22, 2, 2, 8) + win(6, -22, 2, 2, 8) + box(-4, -14, 8, 14, '#0c5f56') + dot(0, -38, 8, '#ffcf33') + line('M-5 -38h10M0 -43v10M-3.5 -41.500l7 7M3.5 -41.500l-7 7', '#a86f00', 1.3),
        clinic: box(-23, -30, 46, 30, '#fff') + box(-23, -33, 46, 5, '#ff6b5e') + win(-18, -12, 2, 1, 8) + win(6, -12, 2, 1, 8) + box(-4, -11, 8, 11, '#9fd6e0') + box(-3, -27, 6, 14, '#ff3f33', 1) + box(-7, -23, 14, 6, '#ff3f33', 1),
        police: box(-23, -28, 46, 28, '#5a83e8') + box(-25, -31, 50, 5, '#24469c') + win(-18, -21, 1, 2) + win(13, -21, 1, 2) + box(-4, -12, 8, 12, '#16306f') + path('M0 -27l2 4.5 5 .5 -3.7 3.3 1.1 5 -4.4 -2.7 -4.4 2.7 1.1 -5 -3.7 -3.3 5 -.5z', '#ffcf33') + box(-4, -37, 4, 5, '#ff3f33', 1) + box(0, -37, 4, 5, '#4fc3ff', 1),
        campus: box(-25, -22, 50, 22, '#8fe09e') + box(-8, -40, 16, 40, '#5ccf72') + path('M-10 -40L0 -48L10 -40Z', '#1f8a4c') + dot(0, -31, 5.5, '#fff') + line('M0 -31v-3.500M0 -31h2.5', '#14232b', 1.3) + win(-21, -16, 1, 1) + win(16, -16, 1, 1) + box(-4, -12, 8, 12, '#14613a'),
        booth: box(-13, -42, 26, 42, '#ff6b5e', 4) + box(-9, -33, 18, 27, '#cdeff5') + path('M-5 -27q5 -5 10 0l-1 4h-3v-2h-2v2h-3z', '#14232b') + box(-5, -21, 10, 9, '#14232b', 2) + dot(0, -16.5, 2.5, '#fff') + box(-11, -40, 22, 5, '#fff', 1),
        archive: [0, 1, 2].map(i => box(-20, -14 - i * 14, 40, 13, ['#ffb52e', '#ffcd6e', '#ffe2a6'][i]) + box(-6, -10 - i * 14, 12, 4, '#8a5a00', 2)).join('') + box(-12, -48, 18, 8, '#fff', 1),
        bank: box(-24, -6, 48, 6, '#d6a21a') + [-19, -7, 5, 14].map(x => box(x, -24, 5, 18, '#ffe9a8', 1)).join('') + path('M-26 -24L0 -42L26 -24Z', '#ffcf33') + dot(0, -30, 5, '#a86f00') + line('M-2.5 -32.500h5M-2.5 -30.500h5M0 -30.500v4', '#fff', 1.2)
    };
    const SPECIAL = { stud_stipendiya: 'bank', spec_tender: 'bank', spec_telefon_grazhdanin: 'booth', spec_telefon_kollegi: 'booth', spec_dokumentooborot: 'archive', spec_sluzhebnaya: 'archive', prof_zhurnal: 'archive', prof_urok: 'campus', prof_konflikt_stud: 'classroom', prof_plan_otchet: 'cabinet', prof_povishenie_kvalif: 'library', stud_proekt: 'campus', prof_konferenciya: 'station', spec_atestacia: 'campus', shk_urok: 'campus', shk_peremena: 'classroom', shk_kontrolnaya: 'archive', shk_prazdnik: 'meeting', shk_telefon: 'booth', shk_magazin: 'bank', shk_video: 'cabinet', shk_chat: 'office', shk_dostavka: 'canteen', easy_duken: 'bank', easy_uaqyt: 'office', easy_telefon: 'booth', easy_salem: 'campus', long_zhumys: 'cabinet', long_sheber: 'archive', long_dastur: 'meeting' };
    // Башня с золотым шаром стоит в конце дня
    const TOWER = path('M-9 0L-4 -40H4L9 0Z', '#eef6f8') + line('M-7 -2L3 -38M7 -2L-3 -38M-5 -20h10', '#9db6c3', 1.5) + path('M-13 -48Q-4 -38 -4 -34H4Q4 -38 13 -48Z', '#dbe8ed') + `<circle class="sun" cx="0" cy="-55" r="12" fill="#ffcf33"/>` + path('M-7 -60a9 9 0 0 1 8 -4', 'none', 'stroke="#fff3c4" stroke-width="2.5" stroke-linecap="round"');
    const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
    const points = list => list.map(p => p.join(' ')).join('L');
    const label = (text, y) => {
        const words = text.split(' '), lines = text.length > 14 && words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [text];
        return lines.map((t, i) => `<text y="${y + i * 11.5}">${esc(t)}</text>`).join('');
    };

    // places: [{ id, name, stars, full }], here: выбранное место, next: куда ехать дальше
    // evening: последний проход, весь город уже в огнях, won: финал пройден
    function draw(group, places, here, next, { evening, won, open } = {}) {
        const day = DAYS[group], find = id => places.find(p => p.id === id), done = day.main.filter(([id]) => find(id)?.full).length;
        const ready = evening ? day.main.findIndex(([id]) => id === next) : day.main.findIndex(([id]) => !find(id)?.full), road = ready < 0 ? ROAD : ROAD.slice(0, ready + 1);
        const building = p => {
            const s = spot(group, p.id);
            if (!s) return '';
            const kind = SPECIAL[p.id] || window.Scene.placeOf(p.id), [x, y] = s.at;
            return `<g class="spot ${s.side ? 'side' : ''} ${p.full ? 'full' : p.stars ? 'part' : ''} ${p.id === next ? 'next' : ''}" transform="translate(${x} ${y})" role="button" tabindex="0" data-open="${esc(p.id)}" aria-label="${esc(p.name)}${p.full ? ', пройдено' : ''}" ${p.id === here ? 'aria-current="true"' : ''}>
                <rect class="touch" x="-47" y="-62" width="94" height="92"/>${p.id === next ? '<ellipse class="pulse" cy="-4" rx="34" ry="12"/>' : ''}
                <ellipse class="pad" cy="-2" rx="32" ry="9"/><g class="house" transform="translate(0 -6)">${HOUSES[kind] || HOUSES.campus}</g>
                ${p.full ? '<path class="won" transform="translate(-27 -50) scale(.72)" d="M12 2l3 6.6 7.1.8-5.3 4.8 1.5 7L12 17.6 5.7 21.200l1.5-7L1.9 9.4 9 8.600z"/>' : ''}
                <g class="name">${label(p.name, 16)}</g></g>`;
        };
        const sides = places.filter(p => spot(group, p.id)?.side).map(p => spot(group, p.id));
        return `<div class="city" data-time="${evening ? 3 : Math.min(3, Math.floor(done / 2.5))}"><svg viewBox="0 0 390 408" role="group" aria-label="Карта города: пройдено ${done} из 8 мест">
            <rect class="ground" width="390" height="408"/>
            <path class="park" d="M288 96q52 10 102 0v62q-54 14 -100 -4zM0 196q48 8 96 2 14 26 -2 50 -48 8 -94 2zM168 292q34 -8 52 4v58q-26 10 -50 2z"/>
            <path class="river" d="M390 214C330 236 300 214 262 226S196 236 176 218 96 232 88 306 40 322 0 322"/>
            ${[[18, 128], [96, 122], [196, 124], [298, 118], [196, 36], [96, 34], [294, 36], [196, 224], [300, 318], [96, 322], [194, 320], [100, 404], [292, 222], [190, 404]].map(([x, y], i) => i % 3 ? box(x - 9, y - 9, 8, 9, 'var(--block)') + box(x + 1, y - 13, 9, 13, 'var(--block)') : tree(x, y, .8) + tree(x + 11, y + 2, .6)).join('')}
            ${sides.map(s => `<path class="lane" d="M${points([ROAD[s.main], s.at])}"/>`).join('')}
            <path class="road-edge" d="M${points(ROAD)}"/><path class="road" d="M${points(ROAD)}"/><path class="road-mark" d="M${points(ROAD)}"/>
            ${road.length > 1 ? `<path class="passed" d="M${points(road)}"/>` : ''}
            ${places.map(building).join('')}
            <g class="spot goal ${won || open ? 'open' : ''}" transform="translate(${ROAD[8].join(' ')})" role="button" tabindex="0" ${won || open ? 'data-final' : 'data-goal'} aria-label="Финал дня"><rect class="touch" x="-47" y="-76" width="94" height="108"/><ellipse class="pad" cy="-2" rx="32" ry="9"/>${TOWER}${won ? '<path class="won" transform="translate(-27 -50) scale(.72)" d="M12 2l3 6.6 7.1.8-5.3 4.8 1.5 7L12 17.6 5.7 21.2l1.5-7L1.9 9.4 9 8.6z"/>' : ''}<g class="name">${label('Финал', 16)}</g></g>
            <g class="man" aria-hidden="true"><path d="M0 0l-6 -9h12z" fill="#cb3b25"/><circle cy="-22" r="16" fill="#cb3b25"/><circle cy="-22" r="13.5" fill="#cfe3ea"/><clipPath id="manClip"><circle cy="-22" r="13.5"/></clipPath><image href="scene/guy/s/00.webp" x="-21" y="-37" width="42" height="42" clip-path="url(#manClip)"/></g>
        </svg><p class="city-note" role="status" hidden></p></div>`;
    }

    /* ---------- Поездка: человек видит, как двигается по городу ---------- */
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const places = JSON.parse(localStorage.getItem('tn_at') || '{}');
    let trip = null, frame = 0;
    function put([x, y]) { document.querySelector('.city .man')?.setAttribute('transform', `translate(${(x + 27).toFixed(1)} ${(y + 2).toFixed(1)})`); }
    function ride() {
        cancelAnimationFrame(frame);
        if (!trip) return;
        const { list, sizes, total, start, time } = trip, k = Math.min(1, (performance.now() - start) / time), soft = k * k * (3 - 2 * k);
        let left = soft * total, i = 0;
        while (i < sizes.length - 1 && left > sizes[i]) left -= sizes[i++];
        const [a, b] = [list[i], list[i + 1]], part = sizes[i] ? left / sizes[i] : 1;
        put([a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part]);
        if (k < 1) frame = requestAnimationFrame(ride); else trip = null;
    }
    // Зовётся после каждой отрисовки: парень едет от прошлого места к выбранному
    function go(group, id) {
        if (!spot(group, id)) return;
        const from = spot(group, places[group]) ? places[group] : id;
        if (from === id) { if (trip?.to === id) return ride(); return put(spot(group, id).at); }
        places[group] = id;
        localStorage.setItem('tn_at', JSON.stringify(places));
        const list = way(group, from, id), sizes = list.slice(1).map((p, i) => Math.hypot(p[0] - list[i][0], p[1] - list[i][1])), total = sizes.reduce((a, b) => a + b, 0);
        if (calm.matches) return put(list.at(-1));
        trip = { to: id, list, sizes, total, start: performance.now(), time: Math.min(2600, 500 + total * 5) };
        ride();
    }
    let noteTimer = 0;
    function note(text) {
        const el = document.querySelector('.city-note');
        if (!el) return;
        el.textContent = text;
        el.hidden = false;
        clearTimeout(noteTimer);
        noteTimer = setTimeout(() => { el.hidden = true; }, 6000);
    }
    document.addEventListener('click', e => {
        if (e.target.closest?.('[data-goal]')) note('Финал дня: вечером вы пройдёте по городу ещё раз, уже без подсказок. Он откроется, когда все 8 мест на дороге загорятся.');
    });
    document.addEventListener('keydown', e => {
        const el = e.target.closest?.('.city [role=button]');
        if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); el.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    });
    return { has: g => !!DAYS[g], order, spot, draw, go, days: DAYS };
})();
