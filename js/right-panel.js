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
    announce: null,     // какое колесо должно заговорить, когда встанет
    speaking: false,
    turned: false,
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
const playClick = () => window.Sound.tick(0.35);

// Сигналы игры собираются из чистых тонов, файлы для них не нужны
function playTones(notes, type = 'sine', volume = 0.16) {
    if (!device.sound) return;
    try {
        const toneContext = window.Sound.context();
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
    if (t?.pairs) return 'pairs';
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
    document.querySelector('#keyTheme b').textContent = window.Learn?.titleOf(themeName) || t.titleRu || themeName;
    const editBtn = document.getElementById('editConstructorBtn');
    if (editBtn) editBtn.style.display = themeName.startsWith('own_') || t.owner && t.owner === window.currentUserId ? 'flex' : 'none';
    if (typeof updateCurrentTheme === 'function') updateCurrentTheme(currentTheme);
    return true;
}

/* ---------- Отрисовка ---------- */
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

// Колесо нарисовано на своём холсте и дальше только поворачивается. Рисует процессор (willReadFrequently):
// когда контуры и буквы на каждом кадре рисовал видеочип, на Redmi Note 8 колёса превращались в цветной шум.
// Ячейки пустые: на них держатся классы (hot, won) и правила из learn.css, по которым холст узнаёт, как красить сектор
function drawWheel(el, ring) {
    el.innerHTML = window.dataset[ring].map((_, i) =>
        `<div class="segment-cell" data-i="${i}"><b class="svg-text-kk"></b><i class="svg-text-ru"></i><u class="svg-ear"></u></div>`).join('');
}

const EAR_SHAPE = new Path2D('M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11');

// Строки сектора: кегль подбирается под длину дуги, чтобы текст не обрезался
function sectorLines(item, ring) {
    const g = WHEEL_GEOMETRY[ring], kk = splitLines(item.kk, g.limit);
    // Среднее кольцо узкое: под двумя строками казахского перевод лучше одной строкой, а всё вместе мельче
    const ru = splitLines(item.ru, ring === 'middle' && kk.length > 1 ? 42 : g.limit + 4);
    const k = ring === 'middle' ? [1, 1, 1, 0.8, 0.62][kk.length + ru.length] : 1;
    let r = g.top;
    const line = (text, max, lang) => {
        const size = Math.max(8, Math.min(max, (r - max) * 0.94 / (Math.max(text.length, 1) * 0.57)));
        const at = r -= size;
        r -= size * 0.25;
        return { text, size, r: at, lang };
    };
    const top = kk.map(t => line(t, g.kk * k, 'kk'));
    r -= 2;
    return [...top, ...ru.map(t => line(t, g.ru * k, 'ru'))];
}

// Буквы вдоль дуги по одной. Ширина считается по началу строки, чтобы сохранить расстояния между парами букв
function arcText(ctx, { text, r }) {
    const letters = [...text], ends = letters.map((_, n) => ctx.measureText(letters.slice(0, n + 1).join('')).width);
    const half = (ends[ends.length - 1] || 0) / 2;
    letters.forEach((letter, n) => {
        const from = n ? ends[n - 1] : 0, width = ends[n] - from;
        ctx.save();
        ctx.rotate((from + width / 2 - half) / r);
        ctx.fillText(letter, -width / 2, -r);
        ctx.restore();
    });
}

const WHEEL_MARGIN = 26;   // место вокруг колеса под рамку и свечение
const faceOf = ring => document.querySelector(`#wheelsContainer [data-face="${ring}"]`);
function paintWheel(el) {
    const ring = el.dataset.ring, g = WHEEL_GEOMETRY[ring], canvas = faceOf(ring);
    if (!canvas) return;
    const scale = Math.min(2.5, Math.max(0.5, stageScale * (window.devicePixelRatio || 1))), whole = g.size + WHEEL_MARGIN * 2, side = Math.round(whole * scale);
    const looks = [...el.querySelectorAll('.segment-cell')].map(cell => {
        const [kk, ru, ear] = [...cell.children].map(x => getComputedStyle(x)), is = name => cell.classList.contains(name);
        return { i: Number(cell.dataset.i), o: Number(getComputedStyle(cell).getPropertyValue('--o')) || 1,
            kk: kk.visibility !== 'hidden', ru: ru.visibility !== 'hidden', ear: ear.display !== 'none' && ear.visibility !== 'hidden',
            state: is('won') ? 'won' : is('hot') ? 'hot' : is('edit') ? 'edit' : '' };
    });
    const style = getComputedStyle(el), [rim, rimWidth, glow] = ['--rim', '--rim-width', '--glow'].map(name => style.getPropertyValue(name).trim());
    const key = JSON.stringify([side, looks, rim, rimWidth, glow]);
    if (canvas.dataset.key === key) return;
    canvas.dataset.key = key;
    canvas.style.width = canvas.style.height = `${whole}px`;
    if (canvas.width !== side) canvas.width = canvas.height = side;
    const ctx = canvas.getContext('2d', { willReadFrequently: true }), font = style.fontFamily, k = side / whole, turn = Math.PI * 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, side, side);
    ctx.lineJoin = ctx.lineCap = 'round';
    // Свечение, рамка и тёмная основа тоже на холсте: отдельные слои с тенями занимали бы видеопамять
    ctx.setTransform(k, 0, 0, k, side / 2, side / 2);
    const edge = g.size / 2, halo = ctx.createRadialGradient(0, 0, edge, 0, 0, edge + WHEEL_MARGIN);
    halo.addColorStop(0, glow);
    halo.addColorStop(1, 'transparent');
    for (const [radius, fill] of [[edge + WHEEL_MARGIN, halo], [edge + Number(rimWidth), rim], [edge, '#14202a']]) {
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, turn);
        ctx.fillStyle = fill;
        ctx.fill();
    }
    // Выделенные секторы рисуются последними: их контур лежит поверх соседей
    for (const look of looks.sort((a, b) => !!a.state - !!b.state)) {
        const item = window.dataset[ring][look.i];
        if (!item) continue;
        const [fill, stroke, width] = {
            won: ['#5ccf72', '#fff', 7], hot: ['#fff', '#ffcf33', 7], edit: [colorOf(ring, look.i), '#fff', 7]
        }[look.state] || [colorOf(ring, look.i), '#14202a', 2];
        ctx.setTransform(k, 0, 0, k, side / 2, side / 2);
        ctx.rotate(look.i * Math.PI / 3);
        ctx.beginPath();
        ctx.arc(0, 0, g.rOut, -Math.PI * 2 / 3, -Math.PI / 3);
        if (g.rIn) ctx.arc(0, 0, g.rIn, -Math.PI / 3, -Math.PI * 2 / 3, true); else ctx.lineTo(0, 0);
        ctx.closePath();
        ctx.globalAlpha = look.o;
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.stroke();
        ctx.globalAlpha = 0.6 + look.o * 0.4;
        for (const line of sectorLines(item, ring)) {
            if (!look[line.lang]) continue;
            ctx.font = `${line.lang === 'kk' ? 800 : 600} ${line.size.toFixed(1)}px ${font}`;
            ctx.fillStyle = line.lang === 'kk' ? '#0b161d' : '#1d3039';
            arcText(ctx, line);
        }
        // Ступень «На слух»: вместо слов динамик
        if (look.ear) {
            const z = ring === 'outer' ? 1.9 : 2.2;
            ctx.translate(-26, -(g.rIn + g.rOut) / 2 - (ring === 'inner' ? 34 : 26));
            ctx.scale(z, z);
            ctx.globalAlpha = look.o;
            ctx.strokeStyle = '#14202a';
            ctx.lineWidth = 2;
            ctx.stroke(EAR_SHAPE);
        }
    }
    ctx.globalAlpha = 1;
}
const paintWheels = () => document.querySelectorAll('#wheelsContainer .wheel').forEach(paintWheel);

function regenerateWheels() {
    device.dragging = false;   // старые колёса исчезают вместе с незаконченным касанием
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
        container.innerHTML = `<div class="device-body">${RINGS.map(r => `<canvas class="wheel-face" data-face="${r}" aria-hidden="true"></canvas>`).join('')}${RINGS.map(r => `<div class="wheel ${r}-wheel" id="${RING_EL[r]}" ${attrs(r)}></div>`).join('')}<div class="pointer-needle"></div></div>`;
        for (const r of RINGS) drawWheel(document.getElementById(RING_EL[r]), r);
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
            faceOf(r).style.transform = `rotate(${-device.pos[r] * 60}deg)`;
            for (const cell of el.querySelectorAll('.segment-cell')) cell.toggleAttribute('aria-current', Number(cell.dataset.i) === indexOf(r));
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
            if (r === device.announce && Math.abs(d) < 0.12 && !device.dragging) announce(r);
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
    if (device.turned && !device.game && fits && !device.matched) window.Sfx.right();
    device.turned = false;
    device.matched = fits;
    retune();
}

// Повёрнутое колесо всегда говорит: фразу под указателем произносит персонаж на экране
function announce(ring) {
    device.announce = null;
    device.turned = true;
    if (window.isConstructorMode) return;
    retune();
    if (device.linked) return window.Scene.play(currentTheme, currentDialog());
    const i = wrap6(Math.round(device.target[ring]));
    device.speaking = true;
    setHot(null);
    setHot(ring, i);
    window.Scene.speak(currentTheme, { ...window.dataset[ring][i], circle: ring }, {
        onEnd: () => { device.speaking = false; setHot(null); if (device.game) askAnswer(); }
    });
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
// По-казахски, потом по-русски
function sayPhrase(ring, i) {
    device.speaking = false;
    const item = window.dataset[ring][i];
    window.Scene.speak(currentTheme, { ...item, circle: ring }, {
        onEnd: () => { if (device.game) askAnswer(); }
    });
}

const followers = ring => device.linked || window.isConstructorMode ? RINGS : [ring];
// Жёлтая рамка ведёт: сначала среднее колесо, потом внутреннее. Крутить можно любое. Во время показа их крутит рука
const gameRing = g => g.demo ? null : g.react ? 'inner' : g.solved ? null : 'middle';
const ringLocked = () => !!device.game && !gameRing(device.game);
// Человек повернул верхнее или среднее колесо: вопрос и ответ могли смениться
function retune() {
    const g = device.game;
    if (!g || g.demo || g.solved && !g.react) return;
    const q = wrap6(device.target.outer);
    if (q !== g.q) { g.q = q; g.misses = 0; }
    if (g.react && !answerFits(q, wrap6(device.target.middle))) {
        g.react = g.solved = false;
        document.querySelectorAll('#wheelsContainer .won').forEach(el => el.classList.remove('won'));
        g.note = null;
        updateKeys();
    }
}

function turnTo(ring, target) {
    if (ringLocked()) return;
    const delta = target - device.target[ring];
    window.Scene.stop();
    window.Learn.hush();
    setHot(null);
    device.speaking = false;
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
        if (ringLocked()) return;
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
            // Пока говорит повёрнутое колесо, случайное движение мыши его не перебивает
            if (device.announce || device.speaking || window.Scene.dialog) return;
            const i = sectorAt(e);
            if (setHot(ring, i) && navigator.userActivation?.hasBeenActive) {
                hotTimer = setTimeout(() => { if (!window.Scene.dialog && !device.announce && !device.speaking) sayPhrase(ring, i); }, 450);
            }
            return;
        }
        if (ringLocked() || !drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 9) return;
        if (!drag.moved) { setHot(null); window.Scene.stop(); window.Learn.hush(); device.speaking = false; }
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
            // В игре нажатый ответ сам встаёт под вопрос
            if (device.game && !ringLocked() && i !== wrap6(device.target[ring])) {
                drag = null;
                return turnTo(ring, device.target[ring] + wrap6(i - device.target[ring] + 3) - 3);
            }
            window.Scene.stop();
            setHot(null);
            setHot(ring, i);
            sayPhrase(ring, i);
        }
        drag = null;
        device.announce = moved ? ring : null;
        animate();   // и после касания: оно могло остановить колесо на полпути
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);   // палец ушёл без отпускания: колесо всё равно встаёт точно
    el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !drag && !device.speaking) setHot(null); });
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
    if (device.game) drawTask();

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
    if (!device.game && !document.querySelector('.quiz')) showDialogNumber(now);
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
    else if (answerFits(now.outer, now.middle)) setStatus('Ответ подходит к вопросу', 'ok');
    else setStatus('Ответ от другого вопроса', 'warn');
}

/* ---------- Кнопки аппарата ---------- */
function updateKeys() {
    const key = id => document.getElementById(id), g = device.game, stage = document.querySelector('.calculator-device');
    const label = (id, text) => { key(id).querySelector('span').textContent = text; };
    label('keyMode', device.mode === 'ruler' ? 'Колёса' : 'Линейки');
    label('keyGame', g?.demo ? 'Пропустить' : g ? 'Выйти' : 'Играть');
    label('keyCheck', g?.react ? 'Послушать разговор' : g?.solved ? 'Дальше' : 'Проверить');
    label('keyScene', g ? 'Вопрос ещё раз' : 'Смотреть');
    key('keyLink').setAttribute('aria-pressed', device.linked);
    key('keyGame').setAttribute('aria-pressed', false);
    key('keySound').setAttribute('aria-pressed', device.sound);
    key('keySound').setAttribute('aria-label', device.sound ? 'Выключить звук' : 'Включить звук');
    key('keyCheck').hidden = !g;
    key('keySound').nextElementSibling.textContent = device.sound ? 'Звук' : 'Без звука';
    for (const r of RINGS) document.querySelector(`[data-turn=${r}]`).hidden = !!g;
    for (const id of ['keyLink', 'keyNext']) key(id).disabled = !!g;
    key('keyMode').disabled = !!g && g.solved && !g.react;
    for (const id of ['keyScene', 'keyHelp']) key(id).disabled = !!g && (g.solved && !g.react || !!g.demo);
    drawTask();
    key('resetWheelsBtn').hidden = device.mode === 'ruler' || !!g || !!window.isConstructorMode;
    stage.classList.toggle('constructing', !!window.isConstructorMode);
    stage.classList.toggle('in-game', !!g);
    stage.classList.toggle('solved', !!g?.solved);
    stage.classList.toggle('react', !!g?.react);
    stage.dataset.hard = g?.hard && !g.reveal && !g.demo ? g.hard : '';
    stage.classList.toggle('demo', !!g?.demo);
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
    if (themeKind(currentTheme) === 'pairs' && !answerFits(wrap6(device.target.outer), wrap6(device.target.middle))) {
        for (const r of ['middle', 'inner']) device.target[r] = Math.round(device.target[r]) + wrap6(device.target.outer - device.target[r]);
        animate();
    }
    window.Scene.play(currentTheme, currentDialog());
}

// Во время урока колёса стоят на той же фразе. Пока человек отвечает, надписи скрыты: они были бы подсказкой
device.follow = (item, hide) => {
    if (device.game || window.isConstructorMode) return;
    document.querySelector('.calculator-device').classList.toggle('quiz', !!hide);
    if (!item) { device.shown = {}; return paint(); }
    if (item.theme !== currentTheme && getThemeData(item.theme)) loadTheme(item.theme);
    if (item.theme === currentTheme) {
        for (const r of RINGS) device.target[r] = Math.round(device.target[r]) + wrap6(item.sector - Math.round(device.target[r]) + 3) - 3;
        device.announce = null;
        device.shown = {};
        animate();
    }
    if (hide) setStatus('Сначала ответьте в уроке');
};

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
function startMission(rounds = 3, onDone = null, onStep = null, hard = '', demo = !localStorage.getItem('tn_gamedemo2')) {
    device.game = { hard: hard || '', rounds, done: 0, errors: 0, used: [], onDone, onStep, solved: false };
    device.linked = false;
    window.Scene.stop();
    if (demo) showDemo(demo === 'tour'); else nextRound();
}

// Одна строка под колёсами говорит, что делать сейчас
function drawTask(text, state) {
    const box = document.getElementById('gameTask'), g = device.game, stars = document.querySelector('.tv-stars');
    box.hidden = stars.hidden = !g;
    if (!g) return;
    [...stars.children].forEach((star, i) => { star.classList.toggle('on', i < g.done + (g.solved && !g.react ? 1 : 0)); star.classList.toggle('off', i >= g.rounds); });
    stars.setAttribute('aria-label', `Найдено ответов: ${g.done}`);
    const ring = gameRing(g), at = wrap6(Math.round(device.target[ring || 'middle']));
    if (text) g.note = { text, state, at };
    // Замечание живёт, пока человек не повернул колесо
    if (g.note && ring && g.note.at !== at) g.note = null;
    const ruler = device.mode === 'ruler', wanted = window.dataset.middle[g.q]?.ru.replace(/[.\s]+$/, '');
    box.dataset.state = g.note?.state || '';
    box.firstElementChild.textContent = g.note?.text || (g.demo ? '' : g.react ? `Теперь ${ruler ? 'нижняя линейка' : 'внутреннее колесо'}: что скажет парень?` : themeKind(currentTheme) === 'pairs' ? g.hard === 'ear' ? `Крутите ${ruler ? 'среднюю линейку' : 'среднее колесо'} и слушайте ответы девушки` : `${ruler ? 'Сдвиньте среднюю линейку' : 'Поверните среднее колесо'}: что ответит девушка?` : `Найдите на ${ruler ? 'средней линейке' : 'среднем колесе'}: «${wanted}»`);
}

// Вопрос парня: сам звучит в начале и по кнопке «Вопрос ещё раз»
function askQuestion() {
    const g = device.game;
    if (g?.react && !g.demo) return window.Scene.play(currentTheme, currentDialog().slice(0, 2), { onEnd: askAnswer });
    if (!g || g.solved || g.demo) return;
    if (themeKind(currentTheme) === 'pairs') window.Scene.play(currentTheme, [window.dataset.outer[g.q]], { onEnd: askAnswer });
    else askAnswer();
}

const pick = list => list[Math.floor(Math.random() * list.length)];
// В парной теме принимается любой ответ, подходящий по смыслу (js/answers.js), в остальных ищем названную фразу
const answerFits = (q, a) => themeKind(currentTheme) === 'pairs' ? window.Answers.fits(currentTheme, window.dataset, q, a) : q === a;
function wrongAnswers(q) {
    const list = [0, 1, 2, 3, 4, 5].filter(a => !answerFits(q, a));
    return list.length ? list : [0, 1, 2, 3, 4, 5].filter(a => a !== q);
}
// Вопросы, к которым подходит почти всё, пропускаем: там нечего искать
function questions() {
    const all = [0, 1, 2, 3, 4, 5], good = all.filter(q => all.filter(a => !answerFits(q, a)).length > 1);
    return good.length >= 3 ? good : all;
}

// Ставит под стрелку вопрос q, а на среднее колесо заведомо другой ответ
function setRound(q, answer) {
    Object.assign(device.game, { q, reveal: false, solved: false, react: false, misses: 0, note: null });
    mixColors();
    regenerateWheels();
    const go = (r, i) => { device.target[r] = Math.round(device.target[r]) + 6 + wrap6(i - Math.round(device.target[r])); };
    go('outer', q); go('middle', answer); go('inner', q + 1 + Math.floor(Math.random() * 5));
    setStatus('');
    updateKeys();
    animate();
}

function nextRound() {
    const g = device.game, q = pick(questions().filter(i => !g.used.includes(i)));
    g.used.push(q);
    g.onStep?.(g.done);
    setRound(q, pick(wrongAnswers(q)));
    askQuestion();
}

// Вопрос остаётся на экране, пока человек ищет ответ
function askAnswer() {
    const g = device.game;
    if (g?.react && !g.demo) return window.Scene.prompt('', { line: currentDialog()[1], side: 'far' });
    if (!g || g.solved || g.demo) return;
    const pairs = themeKind(currentTheme) === 'pairs';
    window.Scene.prompt('', { line: pairs ? window.dataset.outer[g.q] : null, side: pairs ? 'near' : '' });
}

const answerCell = () => document.querySelector(`#wheelsContainer [data-ring="middle"] [data-i="${wrap6(Math.round(device.target.middle))}"]`);

function checkRound() {
    const g = device.game;
    if (!g || g.demo) return;
    retune();
    if (g.solved && !g.react) return finishRound();
    device.announce = null;
    device.speaking = false;
    window.Scene.stop();
    setHot(null);
    if (g.react) {
        // Любая реакция годится: разыгрываем всё, что собрано на колёсах
        g.react = false;
        g.reveal = true;
        drawTask('Слушайте ваш разговор', 'ok');
        updateKeys();
        return window.Scene.play(currentTheme, currentDialog(), { onEnd: finishRound });
    }
    const chosen = wrap6(Math.round(device.target.middle)), right = answerFits(g.q, chosen), id = `${currentTheme}:middle:${right ? chosen : g.q}`;
    if (right) {
        g.solved = g.react = true;
        window.Sfx.right();
        answerCell().classList.add('won');
        if (!g.misses) {
            window.Learn.credit(id, true);
            const fly = document.createElement('div');
            fly.className = 'fly';
            fly.textContent = '+2 очка';
            fly.addEventListener('animationend', () => fly.remove());
            document.querySelector('.calc-wheels-deck').append(fly);
        }
        g.note = null;
        drawTask(`Подошло! Теперь ${device.mode === 'ruler' ? 'нижняя линейка' : 'внутреннее колесо'}: что скажет парень?`, 'ok');
        updateKeys();
        animate();
        askAnswer();
    } else {
        if (!g.misses) { window.Learn.credit(id, false); g.errors++; }
        g.misses++;
        window.Sfx.wrong();
        const deck = document.querySelector('.calc-wheels-deck');
        deck.classList.remove('shake');
        void deck.offsetWidth;
        deck.classList.add('shake');
        if (g.misses > 1 && !g.exam) setHot('middle', g.q);   // после второй ошибки показываем ответ
        drawTask(g.misses > 1 && !g.exam ? 'Не подходит. Нажмите на белую фразу, это нужный ответ' : 'Не подходит, крутите дальше', 'warn');
        askAnswer();
    }
}

/* ---------- Показ: один раунд проходит сам, рука крутит колесо, парень объясняет ---------- */
function setMode(mode) {
    device.mode = mode;
    localStorage.setItem('tn_device', mode);
    regenerateWheels();
}
async function showDemo(tour) {
    const g = device.game, run = {}, text = LearnCore.GAME_DEMO, pairs = themeKind(currentTheme) === 'pairs';
    const stage = document.querySelector('.calculator-device'), hand = document.getElementById('demoHand');
    const q = pick(questions().filter(i => !answerFits(i, wrap6(i + 4)))) ?? 0, alive = () => device.game === g && g.demo === run;
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const tell = line => new Promise(done => {
        drawTask(line);
        window.Scene.tell(currentTheme, line, { line: pairs ? window.dataset.outer[q] : null, onEnd: done });
    });
    const put = (x, y) => {
        const s = stage.getBoundingClientRect();
        hand.style.transform = `translate(${(x - s.left) / stageScale}px, ${(y - s.top) / stageScale}px)`;
    };
    // Место на колесе: turn это доля сектора от стрелки
    const onRing = (turn, ring = 'middle') => {
        const far = ring === 'middle' ? .36 : .21;
        const body = document.querySelector('#wheelsContainer .device-body')?.getBoundingClientRect();
        if (body) return put(body.left + body.width * (.5 + far * Math.sin(turn * Math.PI / 3)), body.top + body.height * (.5 - far * Math.cos(turn * Math.PI / 3)));
        const strip = document.querySelector(`.strip-${ring}`).getBoundingClientRect();
        put(strip.left + strip.width / 2 + turn * STRIP_WIDTH * stageScale, strip.top + strip.height * .6);
    };
    const drag = (ring = 'middle') => new Promise(done => {
        const from = device.target[ring], start = performance.now();
        const frame = now => {
            if (!alive()) return;
            const k = Math.min(1, Math.max(0, now - start) / 800), part = k * k * (3 - 2 * k);
            device.pos[ring] = device.target[ring] = k < 1 ? from + part : from + 1;
            paint();
            onRing(.5 - part, ring);
            if (k < 1) requestAnimationFrame(frame); else done();
        };
        requestAnimationFrame(frame);
    });
    g.demo = run;
    g.tour = tour;
    if (tour) setMode('ruler');
    window.Scene.stop();
    setHot(null);
    setRound(q, q + 4);
    hand.className = '';
    await wait(900);
    if (!alive()) return;
    if (tour) {
        // Сначала линейки, потом кнопка, которая меняет их на колёса: человек выберет, что ему удобнее
        const both = async line => {
            const said = tell(line);
            hand.className = 'on';
            for (let i = 0; i < 2 && alive(); i++) {
                hand.className = 'on glide'; onRing(.5); await wait(500);
                hand.className = 'on press'; await drag(); await wait(350);
            }
            await said;
        };
        await both(text.rulers);
        if (!alive()) return;
        const swap = document.getElementById('keyMode'), s = swap.getBoundingClientRect(), told = tell(text.swap);
        hand.className = 'on glide';
        put(s.left + s.width * .6, s.top + s.height * .5);
        await told;
        if (!alive()) return;
        hand.className = 'on press';
        await wait(350);
        if (!alive()) return;
        setMode('wheel');
        await wait(500);
        if (!alive()) return;
        await both(text.wheels);
        if (!alive()) return;
        hand.className = '';
        setRound(q, q + 4);
        await wait(700);
        if (!alive()) return;
    }
    const ruler = device.mode === 'ruler';
    await tell(pairs ? text.ask : text.find);
    if (!alive()) return;
    onRing(.5);
    hand.className = 'on';
    const turning = tell(ruler ? text.slide : text.turn);
    await wait(900);
    for (let i = 0; i < 2 && alive(); i++) {
        hand.className = 'on glide';
        onRing(.5);
        await wait(450);
        hand.className = 'on press';
        await drag();
        await wait(250);
    }
    await turning;
    if (!alive()) return;
    const key = document.getElementById('keyCheck'), toKey = () => {
        const b = key.getBoundingClientRect();
        hand.className = 'on glide';
        put(b.left + b.width * .8, b.top + b.height * .2);
    };
    const checking = tell(text.check);
    toKey();
    await checking;
    if (!alive()) return;
    hand.className = 'on press';
    key.classList.add('down');
    await wait(300);
    key.classList.remove('down');
    if (!alive()) return;
    window.Sfx.right();
    answerCell().classList.add('won');
    // Второй шаг: рамка переходит на внутреннее колесо
    g.solved = g.react = true;
    updateKeys();
    await wait(500);
    if (!alive()) return;
    const replying = tell(ruler ? text.replySlide : text.reply);
    hand.className = 'on glide';
    onRing(.5, 'inner');
    await wait(1700);
    if (!alive()) return;
    hand.className = 'on press';
    await drag('inner');
    hand.className = 'on';
    await replying;
    if (!alive()) return;
    const going = tell(text.go);
    toKey();
    await going;
    if (alive()) endDemo();
}
function endDemo() {
    localStorage.setItem('tn_gamedemo2', '1');
    document.getElementById('demoHand').className = '';
    if (device.game.tour) setMode('wheel');
    Object.assign(device.game, { demo: null, react: false, solved: false });
    window.Scene.stop();
    nextRound();
}

function finishRound() {
    const g = device.game;
    if (!g?.solved) return;
    g.done++;
    document.querySelector('.fly')?.remove();
    window.Scene.stop();
    if (g.done < g.rounds) return nextRound();
    const { onDone, errors } = g;
    stopMission();
    window.Sfx.win();
    if (onDone) return onDone(errors);
    window.Scene.prompt(errors ? `Игра пройдена, ошибок: ${errors}` : 'Все ответы найдены без ошибок!', {
        state: 'ok', list: [['Выбрать тему', window.Learn.pickTheme], ['Следующая тема', () => playTheme(window.Learn.nextTheme(currentTheme)), true]]
    });
}

// Смена темы: во время игры новая тема сразу начинается с первого вопроса
function playTheme(id) {
    window.Learn.openTheme(id);
    loadTheme(id);
    startMission();
}
window.chooseTheme = id => {
    const playing = !!device.game;
    if (playing) { stopMission(); playTheme(id); }
    else { window.Learn.openTheme(id); loadTheme(id); }
    window.Learn.openDevice();
};

function stopMission() {
    device.game = null;
    document.getElementById('demoHand').className = '';
    window.Scene.stop();
    updateKeys();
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
    const playing = !!device.game;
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
    stage.style.setProperty('--scale', stageScale);
    stage.style.setProperty('--tv', `${playing ? Math.max(424, height - 64 - 80 - 92 - 650) : Math.max(440, height - 64 - 96 - 668)}px`);
    stage.style.transform = `translate(${(w - width * stageScale) / 2}px, ${(h - height * stageScale) / 2}px) scale(${stageScale})`;
    paintWheels();
}

document.addEventListener('DOMContentLoaded', () => {
    new ResizeObserver(fitDevice).observe(document.getElementById('deviceRoom'));
    // Любая смена подсветки или состояния игры перерисовывает затронутое колесо
    const look = new MutationObserver(paintWheels), watch = ['class', 'aria-current', 'data-hard', 'data-view'];
    look.observe(document.getElementById('wheelsContainer'), { subtree: true, childList: true, attributes: true, attributeFilter: watch });
    for (let el = document.getElementById('wheelsContainer').parentElement; el; el = el.parentElement) look.observe(el, { attributes: true, attributeFilter: watch });
    fitDevice();
    const on = (id, fn) => document.getElementById(id).addEventListener('click', fn);
    on('keyMode', () => {
        if (!device.game?.demo) setMode(device.mode === 'ruler' ? 'wheel' : 'ruler');
    });
    on('keyLink', toggleLink);
    on('keyNext', () => window.Scene.play(currentTheme, nextDialog()));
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
        if (device.game.demo) return endDemo();
        const mission = device.game.onDone;
        stopMission();
        if (mission) window.Learn.show('learn');
    });
    on('keyScene', () => device.game ? askQuestion() : watchDialog());
    on('tvScreen', () => {
        if (window.Learn.replay()) return;
        if (window.Scene.busy) return window.Scene.skip();
        if (device.game) askQuestion(); else watchDialog();
    });
    on('resetWheelsBtn', () => {
        for (const r of RINGS) device.target[r] = Math.round(device.target[r] / 6) * 6;
        animate();
    });
    on('keyCheck', checkRound);
    on('keyTheme', () => window.Learn.pickTheme());
    on('keyHelp', () => {
        if (!device.game) return startMission(3, null, null, true);
        device.game.used.pop();   // после показа этот же раунд начинается заново
        showDemo();
    });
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
        if (allThemes.length > 0 && !getThemeData(currentTheme)) {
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
