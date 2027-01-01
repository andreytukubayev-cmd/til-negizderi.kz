// Аппарат: колёса Луллия и линейки слева, телевизор с диалогом справа (на телефоне сверху).
// Положение кольца — дробный номер сектора: целое число = сектор стоит под указателем.
// Колёса и линейки рисуют одно и то же положение, поэтому режимы переключаются без потерь.

if (typeof currentTheme === 'undefined') {
    var currentTheme = '';
}

// Темы создают пользователи, поэтому их текст нельзя вставлять в разметку как есть
const escapeMarkup = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const RINGS = ['outer', 'middle', 'inner'];
const RING_NAMES = { outer: 'Вопрос', middle: 'Ответ', inner: 'Реакция' };
const RING_EL = { outer: 'originalOuterWheel', middle: 'originalMiddleWheel', inner: 'originalInnerWheel' };
const STRIP_WIDTH = 300;

const device = {
    pos: { outer: 0, middle: 0, inner: 0 },
    target: { outer: 0, middle: 0, inner: 0 },
    shown: {},
    mode: localStorage.getItem('tn_device') === 'ruler' ? 'ruler' : 'wheel',
    linked: false,
    sound: localStorage.getItem('tn_sound') !== '0',
    tint: { middle: 0, inner: 0 },
    announce: null,
    matched: true,
    dragging: false,
    game: null,
    frame: 0
};
window.Device = device;
const wrap6 = n => ((n % 6) + 6) % 6;
const indexOf = ring => wrap6(Math.round(device.pos[ring]));
const calmMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Звук ---------- */
let clickAudio = null;
try {
    clickAudio = new Audio('short-click.mp3');
    clickAudio.volume = 0.35;
} catch (e) { /* без звука */ }

function playClick() {
    if (!clickAudio) return;
    clickAudio.currentTime = 0;
    clickAudio.play().catch(() => {});
}

// Сигналы игры собираются из чистых тонов, файлы для них не нужны
let toneContext = null;
function playTones(notes, type = 'sine', volume = 0.16) {
    if (!device.sound) return;
    try {
        toneContext ||= new (window.AudioContext || window.webkitAudioContext)();
        toneContext.resume();
        notes.forEach(([frequency, start, length]) => {
            const osc = toneContext.createOscillator(), gain = toneContext.createGain(), t = toneContext.currentTime + start;
            osc.type = type;
            osc.frequency.value = frequency;
            gain.gain.setValueAtTime(0.0001, t);
            gain.gain.exponentialRampToValueAtTime(volume, t + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
            osc.connect(gain).connect(toneContext.destination);
            osc.start(t);
            osc.stop(t + length);
        });
    } catch (e) { /* без звука */ }
}
window.Sfx = {
    right: () => playTones([[659, 0, 0.22], [988, 0.12, 0.45]]),
    wrong: () => playTones([[196, 0, 0.2], [147, 0.16, 0.34]], 'triangle', 0.24),
    win: () => playTones([[523, 0, 0.25], [659, 0.13, 0.25], [784, 0.26, 0.25], [1047, 0.39, 0.7]])
};

/* ---------- Тема ---------- */
// full: любые сочетания подходят (6×6×6), pairs: ответ стоит в том же секторе, что и вопрос
function themeKind(id) {
    const t = getThemeData(id);
    if (t?.isVariative) return 'full';
    return String(id).startsWith('custom_') ? 'unknown' : 'pairs';
}

function loadTheme(themeName) {
    const t = getThemeData(themeName);
    if (!t) return false;
    currentTheme = themeName;
    window.dataset = { outer: t.outer || [], middle: t.middle || [], inner: t.inner || [] };
    device.game = null;
    device.linked = false;
    mixColors();
    for (const r of RINGS) device.pos[r] = device.target[r] = 0;
    window.Scene?.stop();
    window.Scene?.prepare(themeName);
    regenerateWheels();

    const search = document.getElementById('themeSearch');
    if (search && document.activeElement !== search) {
        search.value = search.dataset.oldValue = t.titleRu || '';
    }
    const editBtn = document.getElementById('editConstructorBtn');
    if (editBtn) editBtn.style.display = t.owner && t.owner === window.currentUserId ? 'flex' : 'none';
    if (typeof updateCurrentTheme === 'function') updateCurrentTheme(currentTheme);
    return true;
}

/* ---------- Отрисовка ---------- */
function svgSectorPath(c, rIn, rOut) {
    const point = (r, deg) => `${c + r * Math.cos(deg * Math.PI / 180)} ${c + r * Math.sin(deg * Math.PI / 180)}`;
    return `M ${point(rOut, -120)} A ${rOut} ${rOut} 0 0 1 ${point(rOut, -60)} L ${point(rIn, -60)} A ${rIn} ${rIn} 0 0 0 ${point(rIn, -120)} Z`;
}

function splitLines(text, limit) {
    const words = String(text || '').split(' ');
    if (String(text || '').length <= limit || words.length < 2) return [String(text || '')];
    // Делим на две строки поровну, чтобы шрифт был как можно крупнее
    let best = 1, diff = Infinity;
    for (let i = 1; i < words.length; i++) {
        const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
        if (d < diff) { diff = d; best = i; }
    }
    return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}

const WHEEL_GEOMETRY = {
    outer: { size: 640, rIn: 265, rOut: 320, top: 314, limit: 99, kk: 19, ru: 14 },
    middle: { size: 530, rIn: 195, rOut: 265, top: 257, limit: 26, kk: 19, ru: 14 },
    inner: { size: 390, rIn: 0, rOut: 195, top: 185, limit: 15, kk: 19, ru: 14 }
};

// Насыщенные цвета снаружи, к центру светлее. Сдвиг случайный, чтобы пары нельзя было найти по цвету
const PALETTE = {
    outer: ['#ff7466', '#ffb52e', '#5ccf72', '#22c3d1', '#5b9bff', '#c184ff'],
    middle: ['#ffa197', '#ffcd6e', '#8fe09e', '#6fdae3', '#91bcff', '#d6adff'],
    inner: ['#ffc9c3', '#ffe2a6', '#bbedc4', '#a9eaf0', '#bdd6ff', '#e6ceff']
};
function mixColors() {
    device.tint = { outer: 0, middle: 1 + Math.floor(Math.random() * 5), inner: 1 + Math.floor(Math.random() * 5) };
}
const colorOf = (ring, i) => PALETTE[ring][wrap6(i + device.tint[ring])];

function drawWheel(el, items, ring) {
    const g = WHEEL_GEOMETRY[ring], c = g.size / 2;
    el.innerHTML = items.map((item, i) => {
        let svg = `<path d="${svgSectorPath(c, g.rIn, g.rOut)}" fill="${colorOf(ring, i)}" stroke="#14202a" stroke-width="2"/>`;
        let r = g.top, n = 0;
        const line = (text, max, cls) => {
            // Кегль подбирается под длину дуги, чтобы текст не обрезался
            const size = Math.max(8, Math.min(max, (r - max) * 0.94 / (Math.max(text.length, 1) * 0.57)));
            r -= size;
            const a = 29 * Math.PI / 180, x = r * Math.sin(a), y = r * Math.cos(a), id = `arc_${ring}_${i}_${n++}`;
            svg += `<path id="${id}" d="M ${c - x} ${c - y} A ${r} ${r} 0 0 1 ${c + x} ${c - y}" fill="none" stroke="none"/>
                <text class="${cls}" style="font-size:${size.toFixed(1)}px"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${escapeMarkup(text)}</textPath></text>`;
            r -= size * 0.25;
        };
        const kk = splitLines(item.kk, g.limit), ru = splitLines(item.ru, g.limit + 4);
        // В среднее кольцо четыре строки помещаются только мельче
        const k = ring === 'middle' ? [1, 1, 1, 0.88, 0.74][kk.length + ru.length] : 1;
        kk.forEach(t => line(t, g.kk * k, 'svg-text-kk'));
        r -= 2;
        ru.forEach(t => line(t, g.ru * k, 'svg-text-ru'));
        return `<div class="segment-cell" data-i="${i}" style="transform:rotate(${i * 60}deg)"><svg class="wheel-svg" viewBox="0 0 ${g.size} ${g.size}">${svg}</svg></div>`;
    }).join('');
}

function regenerateWheels() {
    const container = document.getElementById('wheelsContainer');
    if (!container || !window.dataset) return;
    const mode = window.isConstructorMode ? 'wheel' : device.mode;
    if (window.isConstructorMode) device.game = null;
    const deck = container.parentElement;
    deck.dataset.mode = mode;
    const attrs = r => `data-ring="${r}" tabindex="0" role="slider" aria-label="${RING_NAMES[r]}" aria-valuemin="1" aria-valuemax="6"`;

    if (mode === 'ruler') {
        container.innerHTML = `<div class="rulers">${RINGS.map(r => `<div class="strip strip-${r}" ${attrs(r)}>${window.dataset[r].map((item, i) =>
            `<div class="strip-cell" data-i="${i}" style="background-color:${colorOf(r, i)}"><b>${escapeMarkup(item.kk)}</b><span class="svg-text-ru">${escapeMarkup(item.ru)}</span></div>`).join('')}</div>`).join('')}
            <div class="ruler-cursor"></div></div>`;
    } else {
        container.innerHTML = `<div class="device-body">${RINGS.map(r => `<div class="wheel ${r}-wheel" id="${RING_EL[r]}" ${attrs(r)}></div>`).join('')}<div class="pointer-needle"></div></div>`;
        for (const r of RINGS) drawWheel(document.getElementById(RING_EL[r]), window.dataset[r], r);
    }
    container.querySelectorAll('[data-ring]').forEach(setupRing);
    device.shown = {};
    paint();
    updateKeys();
}

function paint() {
    for (const r of RINGS) {
        const el = document.querySelector(`#wheelsContainer [data-ring="${r}"]`);
        if (!el) continue;
        if (el.classList.contains('wheel')) {
            el.style.transform = `rotate(${-device.pos[r] * 60}deg)`;
        } else {
            for (const cell of el.children) {
                const d = wrap6(Number(cell.dataset.i) - device.pos[r] + 3) - 3;
                cell.style.transform = `translateX(${d * STRIP_WIDTH}px)`;
                cell.classList.toggle('current', Math.abs(d) < 0.5);
            }
        }
    }
    updateWheelsDisplay();
}

/* ---------- Движение ---------- */
function animate() {
    cancelAnimationFrame(device.frame);
    const tick = () => {
        let moving = false;
        for (const r of RINGS) {
            const d = device.target[r] - device.pos[r];
            if (Math.abs(d) < 0.004 || calmMotion.matches) device.pos[r] = device.target[r];
            else { device.pos[r] += d * 0.2; moving = true; }
        }
        paint();
        if (moving && !device.dragging) device.frame = requestAnimationFrame(tick);
        else if (!moving) settled();
    };
    device.frame = requestAnimationFrame(tick);
}

// Колёса встали на место
function settled() {
    const now = RINGS.map(r => wrap6(device.target[r]));
    const fits = themeKind(currentTheme) === 'pairs' && now[0] === now[1] && now[1] === now[2];
    const ring = device.announce;
    device.announce = null;
    if (ring && !device.game && fits && !device.matched) window.Sfx.right();
    device.matched = fits;
    if (ring && device.sound && !window.Scene.busy) {
        window.Learn.say(window.dataset[ring][wrap6(device.target[ring])].kk, { voice: ring === 'middle' ? 'f' : 'm' });
    }
}

/* ---------- Подсветка и озвучка фразы ---------- */
let hot = null, hotTimer = 0;
function setHot(ring, i) {
    if (hot?.ring === ring && hot?.i === i) return false;
    clearTimeout(hotTimer);
    document.querySelectorAll('#wheelsContainer .hot').forEach(el => el.classList.remove('hot'));
    hot = ring ? { ring, i } : null;
    if (ring) document.querySelector(`#wheelsContainer [data-ring="${ring}"] [data-i="${i}"]`)?.classList.add('hot');
    return !!ring;
}
// По-казахски, потом по-русски. В игре перевод был бы подсказкой
function sayPhrase(ring, i) {
    if (!device.sound) return;
    const item = window.dataset[ring][i], { say } = window.Learn;
    say(item.kk, { voice: ring === 'middle' ? 'f' : 'm', onEnd: () => { if (!device.game) say(item.ru, { voice: 'r' }); } });
}

const followers = ring => device.linked || window.isConstructorMode ? RINGS : [ring];
const ringLocked = ring => device.game && (ring !== 'middle' || device.game.solved);

function turnTo(ring, target) {
    if (ringLocked(ring)) return;
    const delta = target - device.target[ring];
    window.Scene.stop();
    window.Learn.hush();
    setHot(null);
    device.announce = ring;
    for (const r of followers(ring)) device.target[r] += delta;
    animate();
}

function setupRing(el) {
    const ring = el.dataset.ring, isWheel = el.classList.contains('wheel');
    let drag = null;

    // Угол от верхней точки по часовой стрелке
    const angle = e => {
        const b = document.querySelector('#wheelsContainer .device-body').getBoundingClientRect();
        return Math.atan2(e.clientX - b.left - b.width / 2, b.top + b.height / 2 - e.clientY) * 180 / Math.PI;
    };
    // Какая фраза под курсором или пальцем
    const sectorAt = e => {
        if (isWheel) return wrap6(Math.round(device.pos[ring] + angle(e) / 60));
        const b = el.getBoundingClientRect();
        return wrap6(Math.round(device.pos[ring] + (e.clientX - b.left - b.width / 2) / (STRIP_WIDTH * stageScale)));
    };
    const place = e => isWheel ? angle(e) / 60 : e.clientX / (STRIP_WIDTH * stageScale);

    el.addEventListener('pointerdown', e => {
        if (e.button || window.isConstructorMode) return;
        cancelAnimationFrame(device.frame);
        for (const r of RINGS) device.target[r] = device.pos[r];
        drag = { last: place(e), x: e.clientX, y: e.clientY, moved: false, speed: 0, t: e.timeStamp };
        device.dragging = true;
        el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', e => {
        if (!drag) {
            // Короткая задержка, чтобы при движении мыши через колёса голоса не сбивались в кашу
            if (e.pointerType !== 'mouse' || window.isConstructorMode) return;
            const i = sectorAt(e);
            if (setHot(ring, i) && !window.Scene.busy && navigator.userActivation?.hasBeenActive) {
                hotTimer = setTimeout(() => { if (!window.Scene.busy) sayPhrase(ring, i); }, 450);
            }
            return;
        }
        if (ringLocked(ring) || !drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 9) return;
        if (!drag.moved) { setHot(null); window.Scene.stop(); }
        drag.moved = true;
        const now = place(e);
        let d = now - drag.last;
        if (isWheel) d = wrap6(d + 3) - 3;      // переход через нижнюю точку колеса
        drag.last = now;
        const dt = Math.max(1, e.timeStamp - drag.t);
        drag.speed = drag.speed * 0.6 + (d / dt) * 0.4;
        drag.t = e.timeStamp;
        for (const r of followers(ring)) device.pos[r] -= d;
        paint();
    });
    const release = e => {
        if (!drag) return;
        const { moved, speed, t } = drag;
        device.dragging = false;
        for (const r of RINGS) device.target[r] = Math.round(device.pos[r]);
        if (moved) {
            const push = e.timeStamp - t < 60 ? Math.max(-2, Math.min(2, speed * 160)) : 0;
            const end = Math.round(device.pos[ring] - push), delta = end - Math.round(device.pos[ring]);
            for (const r of followers(ring)) device.target[r] += delta;
        } else if (e.type === 'pointerup') {
            // Касание выделяет фразу и озвучивает её, крутят колёса кнопки под ними
            const i = sectorAt(e);
            window.Scene.stop();
            setHot(null);
            setHot(ring, i);
            sayPhrase(ring, i);
        }
        drag = null;
        if (moved) { device.announce = ring; animate(); }
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !drag) setHot(null); });
    el.addEventListener('keydown', e => {
        const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        turnTo(ring, Math.round(device.target[ring]) + step);
    });
    let lastWheel = 0;
    el.addEventListener('wheel', e => {
        e.preventDefault();
        if (e.timeStamp - lastWheel < 140) return;
        lastWheel = e.timeStamp;
        turnTo(ring, Math.round(device.target[ring]) + Math.sign(e.deltaY || e.deltaX));
    }, { passive: false });
}

// Поворот всех колёс на сектор 1–6, нужен конструктору
function rotateToSector(sectorIndex) {
    for (const r of RINGS) device.pos[r] = device.target[r] = sectorIndex - 1;
    paint();
}
window.rotateToSector = rotateToSector;

/* ---------- Экран ---------- */
function updateWheelsDisplay() {
    const now = { outer: indexOf('outer'), middle: indexOf('middle'), inner: indexOf('inner') };
    const first = device.shown.outer === undefined;
    if (!first && RINGS.every(r => device.shown[r] === now[r])) return;
    if (!first) playClick();
    device.shown = now;

    if (window.isConstructorMode) {
        window.switchToSector?.(now.outer + 1);
        return;
    }
    RINGS.forEach((r, n) => {
        const id = ['q', 'a', 'r'][n], item = window.dataset[r][now[r]];
        if (!document.getElementById(`dash-${id}-kk`)) {
            // Конструктор заменяет строки экрана полями ввода, возвращаем их
            document.querySelectorAll('#wheelsDisplay .txt-box')[n].innerHTML =
                `<span class="lang-kk" id="dash-${id}-kk"></span><span class="lang-ru" id="dash-${id}-ru"></span>`;
        }
        document.getElementById(`dash-${id}-kk`).innerText = item?.kk || '-';
        document.getElementById(`dash-${id}-ru`).innerText = item?.ru || '-';
        document.querySelectorAll('#wheelsDisplay .calc-display-line')[n].classList.toggle('long', `${item?.kk}${item?.ru}`.length > 50);
        document.querySelector(`#wheelsContainer [data-ring="${r}"]`)?.setAttribute('aria-valuenow', now[r] + 1);
        document.querySelector(`#wheelsContainer [data-ring="${r}"]`)?.setAttribute('aria-valuetext', item?.kk || '');
    });
    if (!device.game) showDialogNumber(now);
}

function setStatus(text, state = '') {
    const el = document.getElementById('deviceStatus');
    el.textContent = text;
    el.dataset.state = state;
}

function showDialogNumber(now) {
    if (themeKind(currentTheme) !== 'pairs') {
        return setStatus(`Сочетание ${now.outer * 36 + now.middle * 6 + now.inner + 1} из 216`);
    }
    if (now.outer === now.middle && now.middle === now.inner) setStatus(`Диалог ${now.outer + 1} из 6`, 'ok');
    else if (now.outer === now.middle) setStatus('Ответ подходит к вопросу', 'ok');
    else setStatus('Ответ от другого вопроса', 'warn');
}

/* ---------- Кнопки аппарата ---------- */
function updateKeys() {
    const key = id => document.getElementById(id), g = device.game, stage = document.querySelector('.calculator-device');
    const label = (id, text) => { key(id).querySelector('span').textContent = text; };
    label('keyMode', device.mode === 'ruler' ? 'Колёса' : 'Линейки');
    label('keyGame', g ? 'Выйти из игры' : 'Играть');
    label('keyCheck', g?.solved ? 'Дальше' : 'Проверить');
    key('keyLink').setAttribute('aria-pressed', device.linked);
    key('keyGame').setAttribute('aria-pressed', !!g);
    key('keySound').setAttribute('aria-pressed', device.sound);
    key('keySound').setAttribute('aria-label', device.sound ? 'Выключить звук' : 'Включить звук');
    key('keyCheck').hidden = !g;
    for (const r of ['outer', 'inner']) document.querySelector(`[data-turn=${r}]`).hidden = !!g;
    document.querySelector('[data-turn=middle]').hidden = !!g?.solved;
    for (const id of ['keyScene', 'keyLink', 'keyMode', 'keyNext']) key(id).disabled = !!g;
    key('resetWheelsBtn').hidden = device.mode === 'ruler' || !!g || !!window.isConstructorMode;
    stage.classList.toggle('constructing', !!window.isConstructorMode);
    stage.classList.toggle('game', !!g && !g.solved);
    stage.classList.toggle('in-game', !!g);
    fitDevice();
}

function randomDialog() {
    const spin = () => 6 + Math.floor(Math.random() * 6);
    const same = spin();
    for (const r of RINGS) device.target[r] = Math.round(device.target[r]) + (device.linked ? same : spin());
    animate();
}

// Три реплики, которые сейчас стоят (или вот-вот встанут) под указателем
const currentDialog = () => RINGS.map(r => window.dataset[r][wrap6(Math.round(device.target[r]))]);

// Ручка «Диалог»: следующий диалог темы, а в теме 6×6×6 случайное сочетание
function nextDialog() {
    window.Scene.stop();
    if (themeKind(currentTheme) === 'pairs') {
        const next = wrap6(device.target.outer + 1);
        for (const r of RINGS) device.target[r] = Math.round(device.target[r]) + (wrap6(next - device.target[r]) || 6);
        animate();
    } else randomDialog();
    return currentDialog();
}

// Разыгрывает собранный диалог. Если ответ от другого вопроса, сначала подбирает подходящий
function watchDialog() {
    if (themeKind(currentTheme) === 'pairs') {
        for (const r of ['middle', 'inner']) device.target[r] = Math.round(device.target[r]) + wrap6(device.target.outer - device.target[r]);
        animate();
    }
    window.Scene.play(currentTheme, currentDialog());
}

function toggleLink() {
    device.linked = !device.linked;
    if (device.linked) {
        // Сцепляем кольца на одном секторе, поворачивая их кратчайшим путём
        for (const r of ['middle', 'inner']) {
            const d = wrap6(device.target.outer - device.target[r] + 3) - 3;
            device.target[r] = Math.round(device.target[r] + d);
        }
        animate();
    }
    updateKeys();
}

/* ---------- Игра: найти на колесе ответ, после верного диалог разыгрывается на экране ---------- */
// onDone(ошибок) зовётся после последнего диалога
function startMission(rounds = 3, onDone = null, onStep = null) {
    device.game = { rounds, done: 0, errors: 0, used: [], onDone, onStep };
    device.linked = false;
    nextRound();
}

function nextRound() {
    const g = device.game, free = [0, 1, 2, 3, 4, 5].filter(i => !g.used.includes(i));
    const q = free[Math.floor(Math.random() * free.length)];
    Object.assign(g, { q, solved: false, misses: 0 });
    g.used.push(q);
    mixColors();
    regenerateWheels();
    const other = () => (q + 1 + Math.floor(Math.random() * 5)) % 6;
    const go = (r, i) => { device.target[r] = Math.round(device.target[r]) + 6 + wrap6(i - Math.round(device.target[r])); };
    go('outer', q); go('middle', other()); go('inner', other());
    setStatus(`Диалог ${g.done + 1} из ${g.rounds}`);
    animate();
    g.onStep?.(g.done);
    const pairs = themeKind(currentTheme) === 'pairs';
    const ask = () => {
        if (device.game !== g || g.solved) return;
        window.Scene.hint(pairs ? 'Какой ответ подходит? Найдите его кнопкой «Ответ» и нажмите «Проверить»'
            : `Ответьте по-казахски: «${window.dataset.middle[q].ru.replace(/[.\s]+$/, '')}». Найдите фразу кнопкой «Ответ»`);
    };
    if (pairs) window.Scene.play(currentTheme, [window.dataset.outer[q]], { onEnd: ask });
    else ask();
}

function checkRound() {
    const g = device.game;
    if (g.solved) return finishRound();
    const id = `${currentTheme}:middle:${g.q}`;
    window.Scene.stop();
    if (wrap6(device.target.middle) === g.q) {
        g.solved = true;
        if (!g.misses) window.Learn.credit(id, true);
        window.Sfx.right();
        device.announce = null;
        if (themeKind(currentTheme) === 'pairs') device.target.inner = Math.round(device.target.inner) + wrap6(g.q - Math.round(device.target.inner));
        setStatus(g.misses ? 'Верно!' : 'Верно! +2 очка', 'ok');
        setHot(null);
        updateKeys();
        animate();
        const show = () => { if (device.game === g && g.solved) window.Scene.play(currentTheme, currentDialog(), { onEnd: finishRound }); };
        window.Scene.hint('Верно! Смотрите, как это звучит в разговоре', 'ok');
        setTimeout(show, 900);
    } else {
        if (!g.misses) { window.Learn.credit(id, false); g.errors++; }
        g.misses++;
        window.Sfx.wrong();
        setStatus('Не подходит', 'warn');
        const deck = document.querySelector('.calc-wheels-deck');
        deck.classList.remove('shake');
        void deck.offsetWidth;
        deck.classList.add('shake');
        if (g.misses < 2) window.Scene.hint('Этот ответ не подходит. Крутите дальше', 'warn');
        else {
            window.Scene.hint('Подсказка: нужный ответ подсвечен на среднем колесе', 'warn');
            setHot(null);
            setHot('middle', g.q);
        }
    }
}

function finishRound() {
    const g = device.game;
    if (!g?.solved) return;
    g.done++;
    window.Scene.stop();
    if (g.done < g.rounds) return nextRound();
    const { onDone, errors } = g;
    stopMission();
    window.Sfx.win();
    if (onDone) onDone(errors);
    else window.Scene.hint(errors ? 'Игра пройдена. Попробуйте ещё раз, чтобы собрать всё без ошибок' : 'Все диалоги собраны без ошибок!', 'ok');
}

function stopMission() {
    device.game = null;
    window.Scene.stop();
    mixColors();
    regenerateWheels();
    settled();
}

/* ---------- Размер: аппарат рисуется один раз и масштабируется целиком ---------- */
let stageScale = 1;
// A: колёса с экраном фраз слева, телевизор справа. B: телевизор сверху, колёса снизу (телефон).
// C: телефон на боку, всё рядом. K: конструктор, телевизор не нужен
function fitDevice() {
    const room = document.getElementById('deviceRoom'), stage = document.querySelector('.calculator-device');
    const w = room.clientWidth, h = room.clientHeight;
    if (!w || !h) return;
    const size = { A: [1200, 880], B: [660, 985], C: [1130, 520], K: [660, 780] };
    const fit = Object.fromEntries(Object.entries(size).map(([k, [a, b]]) => [k, Math.min(w / a, h / b)]));
    const best = Math.max(fit.B, fit.C);
    const layout = window.isConstructorMode ? 'K' : fit.A >= 0.72 || fit.A >= best * 0.85 ? 'A' : fit.B >= fit.C ? 'B' : 'C';
    stageScale = Math.min(fit[layout], 1.6);
    const limit = { A: [1560, 1120], B: [660, 1330], C: [1400, 620], K: [660, 1005] }[layout];
    const width = Math.min(limit[0], Math.floor(w / stageScale)), height = Math.min(limit[1], Math.floor(h / stageScale));
    stage.dataset.layout = layout;
    stage.style.width = `${width}px`;
    stage.style.height = `${height}px`;
    stage.style.setProperty('--tv', `${Math.max(420, height - 60 - 96 - 668)}px`);
    stage.style.transform = `translate(${(w - width * stageScale) / 2}px, ${(h - height * stageScale) / 2}px) scale(${stageScale})`;
}

document.addEventListener('DOMContentLoaded', () => {
    new ResizeObserver(fitDevice).observe(document.getElementById('deviceRoom'));
    fitDevice();
    const on = (id, fn) => document.getElementById(id).addEventListener('click', fn);
    on('keyMode', () => {
        device.mode = device.mode === 'ruler' ? 'wheel' : 'ruler';
        localStorage.setItem('tn_device', device.mode);
        regenerateWheels();
    });
    on('keyLink', toggleLink);
    on('keyNext', nextDialog);
    on('keySound', () => {
        device.sound = !device.sound;
        localStorage.setItem('tn_sound', device.sound ? '1' : '0');
        if (!device.sound) window.Learn.hush();
        updateKeys();
    });
    document.querySelectorAll('[data-turn]').forEach(b => b.addEventListener('click', () => turnTo(b.dataset.turn, Math.round(device.target[b.dataset.turn]) + 1)));
    on('wheelsDisplay', e => {
        // Касание строки на экране озвучивает её
        const row = e.target.closest('.calc-display-line');
        if (!row || window.isConstructorMode) return;
        const n = [...row.parentElement.children].indexOf(row);
        window.Scene.stop();
        sayPhrase(RINGS[n], wrap6(device.target[RINGS[n]]));
    });
    on('keyGame', () => {
        if (!device.game) return startMission();
        const mission = device.game.onDone;
        stopMission();
        if (mission) window.Learn.show('learn');
    });
    on('keyScene', watchDialog);
    on('tvScreen', () => {
        if (window.Scene.busy) return window.Scene.skip();
        if (!device.game) watchDialog();
    });
    on('resetWheelsBtn', () => {
        for (const r of RINGS) device.target[r] = Math.round(device.target[r] / 6) * 6;
        animate();
    });
    on('keyCheck', checkRound);
});

window.findAndRenderTheme = function(aiSuggestedWord) {
    if (typeof searchTheme !== 'function') return;
    const matchedThemeId = searchTheme(aiSuggestedWord);
    if (matchedThemeId) {
        loadTheme(matchedThemeId);
    }
};

document.addEventListener('DOMContentLoaded', () => {
    if (typeof getAllThemes === 'function') {
        const allThemes = getAllThemes();
        if (allThemes.length > 0) {
            loadTheme(allThemes[0]);
        }
    }
    
    const themeSearch = document.getElementById('themeSearch');
    const suggestionsBox = document.getElementById('searchSuggestions');
    const clearSearchBtn = document.getElementById('clearSearchBtn'); 

    if (themeSearch && suggestionsBox) {
        const toggleClearButton = (text) => {
            if (clearSearchBtn) {
                clearSearchBtn.style.display = text.length > 0 ? 'block' : 'none';
            }
        };

        const showSuggestions = (query) => {
            if (typeof getAllThemes !== 'function' || typeof getThemeData !== 'function') return;
            
            const allThemes = getAllThemes();
            suggestionsBox.innerHTML = ''; 
            
            const matches = allThemes.filter(themeKey => {
                if (!query) return true;
                const data = getThemeData(themeKey);
                const searchStr = `${themeKey} ${data?.titleRu || ''} ${data?.titleKk || ''}`.toLowerCase();
                return searchStr.includes(query.toLowerCase());
            });

            if (matches.length === 0) {
                suggestionsBox.innerHTML = '<div class="suggestion-item" style="color:#94a3b8; cursor:default;">Ничего не найдено</div>';
                suggestionsBox.style.display = 'block';
                return;
            }

            const itemsContainer = document.createElement('div');
            itemsContainer.className = 'suggestions-items-container';
            itemsContainer.style.maxHeight = '420px';
            itemsContainer.style.overflowY = 'auto';
            itemsContainer.style.scrollBehavior = 'smooth'; 

            matches.forEach(themeKey => {
                const data = getThemeData(themeKey);
                const title = data?.titleRu || themeKey;
                
                const div = document.createElement('div');
                const isCurrent = (currentTheme === themeKey);
                
                div.className = `suggestion-item ${isCurrent ? 'active-theme-item' : ''}`;
                
                // ИЗМЕНЕНИЕ: Если тема помечена как вариативная, красим её и добавляем звезду
                if (data && data.isVariative) {
                    div.innerHTML = `⭐ <span style="font-weight: 600; color: #ffd60a;">${escapeMarkup(title)}</span> <small style="color: #64748b; font-size: 10px; margin-left: 4px;">(216 диалогов)</small>`;
                } else {
                    div.innerText = title;
                }
                
                div.addEventListener('mousedown', (e) => {
                    e.preventDefault();
                    loadTheme(themeKey);
                    themeSearch.value = title; 
                    themeSearch.dataset.oldValue = title; 
                    toggleClearButton(title); 
                    hideSuggestions();
                    themeSearch.blur();
                    
                    if (window.Learn) {
                        window.Learn.openDevice();
                    }
                });
                
                itemsContainer.appendChild(div);
            });

            suggestionsBox.appendChild(itemsContainer);

            if (matches.length > 8) {
                const scrollUpBtn = document.createElement('div');
                scrollUpBtn.className = 'suggestions-scroll-btn scroll-up';
                scrollUpBtn.innerHTML = '▲';
                
                const scrollDownBtn = document.createElement('div');
                scrollDownBtn.className = 'suggestions-scroll-btn scroll-down';
                scrollDownBtn.innerHTML = '▼';

                scrollUpBtn.addEventListener('mousedown', (e) => {
                    e.preventDefault();
                    itemsContainer.scrollTop -= 110;
                });

                scrollDownBtn.addEventListener('mousedown', (e) => {
                    e.preventDefault();
                    itemsContainer.scrollTop += 110;
                });

                suggestionsBox.insertBefore(scrollUpBtn, itemsContainer);
                suggestionsBox.appendChild(scrollDownBtn);
            }
            
            suggestionsBox.style.display = 'block';
        };

        const hideSuggestions = () => {
            suggestionsBox.style.display = 'none';
        };

        themeSearch.addEventListener('input', (e) => {
            const query = e.target.value.trim();
            toggleClearButton(query); 
            showSuggestions(query); 
        });

        if (clearSearchBtn) {
            clearSearchBtn.addEventListener('click', () => {
                themeSearch.value = ''; 
                themeSearch.dataset.oldValue = ''; 
                clearSearchBtn.style.display = 'none'; 
                themeSearch.focus(); 
                showSuggestions(''); 
            });
        }

        themeSearch.addEventListener('blur', () => {
            setTimeout(() => {
                if (themeSearch.value.trim() === '' && themeSearch.dataset.oldValue) {
                    themeSearch.value = themeSearch.dataset.oldValue;
                    toggleClearButton(themeSearch.value);
                }
                hideSuggestions();
            }, 250);
        });

        themeSearch.addEventListener('focus', () => {
            themeSearch.dataset.oldValue = themeSearch.value;
            themeSearch.value = ''; 
            toggleClearButton('');   
            showSuggestions('');    
        });

        themeSearch.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const query = themeSearch.value.trim();
                
                if (typeof searchTheme === 'function' && query.length > 0) {
                    const found = searchTheme(query);
                    if (found) {
                        loadTheme(found);
                        const data = typeof getThemeData === 'function' ? getThemeData(found) : null;
                        const title = data?.titleRu || found;
                        themeSearch.value = title;
                        themeSearch.dataset.oldValue = title;
                        toggleClearButton(themeSearch.value);
                    }
                }
                themeSearch.blur();
                hideSuggestions();
                
                if (window.Learn) {
                    window.Learn.openDevice();
                }
            }
        });

        toggleClearButton(themeSearch.value);
    }
});
