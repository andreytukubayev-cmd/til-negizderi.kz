// Картинки раздела малышей: рисунки SVG из кода, чтобы их можно было красить, считать и оживлять.
// Каждый рисунок занимает квадрат 100 на 100, земля на высоте 92.
window.KidsArt = (() => {
    const HUES = { red: ['#f0473a', '#b92b20'], yellow: ['#ffcb2e', '#d99a00'], blue: ['#3f86f2', '#2359b8'], green: ['#4cbf63', '#2a8742'], white: ['#ffffff', '#c3cfd6'], black: ['#3b434b', '#14191e'] };
    const INK = '#22313a';
    const g = (inner, more = '') => `<g ${more}>${inner}</g>`;
    const p = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
    const line = (d, color, w) => p(d, 'none', `stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`);
    const oval = (x, y, rx, ry, fill, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
    const dot = (x, y, r, fill) => oval(x, y, r, r, fill);
    // Глаз открыт и закрыт: какой виден, решает класс sleeping
    const eye = (x, y, r = 3.4) => `<g class="eye-open">${dot(x, y, r, '#17212a')}${dot(x + r * .3, y - r * .35, r * .36, '#fff')}</g><g class="eye-shut">${line(`M${x - r} ${y}q${r} ${r} ${r * 2} 0`, '#17212a', 1.8)}</g>`;
    const legs = (xs, top, color, hoof, w = 8) => xs.map((x, i) => g(`<rect x="${x - w / 2}" y="${top}" width="${w}" height="${92 - top}" rx="${w / 2.4}" fill="${color}"/>${hoof ? `<rect x="${x - w / 2}" y="86" width="${w}" height="6" rx="2" fill="${hoof}"/>` : ''}`, `class="leg l${i % 2}" style="transform-origin:${x}px ${top}px"`)).join('');

    const ANIMALS = {
        cat: ([c, d]) => g(line('M19 70C4 62 8 40 17 35', c, 7), 'class="tail" style="transform-origin:19px 70px"') + legs([28, 54], 66, d) + legs([36, 62], 66, c)
            + p('M18 66q0-20 24-20h14q14 0 14 18 0 15-14 15H32q-14 0-14-13z', c) + line('M32 47v8M40 46v8M48 46v8', d, 3)
            + g(p('M50 27L51 8 65 19zM92 27L91 8 77 19z', c) + p('M54 21l1-7 6 5zM88 21l-1-7-6 5z', '#ffb3b0') + oval(71, 34, 22, 19, c) + line('M71 16v6M64 17l2 5M78 17l-2 5', d, 2.4)
                + oval(71, 42, 10, 7, '#fff8ef') + eye(62, 32) + eye(80, 32) + p('M68 38h6l-3 4z', '#e8736e') + `<g class="mouth">${line('M71 42q-1 4-5 3M71 42q1 4 5 3', INK, 1.5)}</g>` + line('M52 39l-9-2M52 43l-9 2M90 39l8-2M90 43l8 2', d, 1.2), 'class="head" style="transform-origin:62px 50px"'),
        dog: ([c, d]) => g(line('M18 56C8 50 8 40 12 34', c, 7), 'class="tail" style="transform-origin:18px 56px"') + legs([27, 55], 64, d, '', 9) + legs([36, 64], 64, c, '', 9)
            + p('M16 62q0-17 22-17h20q16 0 16 17 0 16-16 16H31q-15 0-15-16z', c) + oval(36, 56, 11, 8, d, 'opacity=".55"')
            + line('M57 50q8 7 19 5', '#e5483b', 5) + dot(68, 58, 3.5, '#ffcb2e')
            + g(oval(71, 31, 19, 19, c) + p('M56 17q-12-1-12 17 0 13 8 12 6-1 7-14z', d) + p('M84 16q11 0 11 16 0 13-7 12-5-1-7-14z', d) + oval(74, 40, 12, 9, '#fff8ef') + eye(66, 28) + eye(81, 28) + oval(75, 35.500, 4.6, 3.4, '#17212a')
                + `<g class="mouth">${p('M68 42q7 7 13 0l-2 1q-1 8-5 8t-4-8z', '#f0746d')}</g>`, 'class="head" style="transform-origin:62px 48px"'),
        horse: ([c, d]) => g(p('M17 47C4 50 4 66 8 78 12 72 18 66 21 56z', d), 'class="tail" style="transform-origin:18px 48px"') + legs([27, 57], 60, d, INK, 7.5) + legs([35, 65], 60, c, INK, 7.5)
            + p('M15 54q0-13 20-12 18 2 26-4l11 12q1 19-15 19H31q-16 0-16-15z', c)
            + g(p('M52 50L66 12q3-6 10-5l12 16q5 7 3 11-3 5-9 3l-7-5L70 54z', c) + p('M50 50q-4-22 10-36 6-7 12-6l-3 12q-9 10-9 30z', d) + p('M68 10l1-8 7 7z', c) + p('M86 24q6 7 5 10-3 5-9 3 0-6 4-13z', '#fff3e2', 'opacity=".75"') + dot(88, 31, 1.4, INK) + eye(77, 18, 3) + `<g class="mouth">${line('M82 36q4 1 7-1', INK, 1.4)}</g>`, 'class="head" style="transform-origin:60px 48px"'),
        sheep: ([c, d], own) => { const face = own ? '#4b4038' : d; return legs([30, 54], 68, face, '', 7) + legs([39, 63], 68, face, '', 7)
            + [[22, 58, 12], [30, 46, 13], [44, 41, 14], [58, 45, 13], [66, 57, 12], [57, 69, 12], [42, 72, 12], [28, 69, 12]].map(([x, y, r]) => dot(x, y, r, c)).join('') + oval(44, 57, 24, 18, c)
            + line('M30 55q4-6 8 0 4 6 8 0M40 68q4-6 8 0', d, 2)
            + g(oval(62, 33, 8, 4.5, face, 'transform="rotate(18 62 33)"') + oval(92, 33, 8, 4.5, face, 'transform="rotate(-18 92 33)"') + oval(77, 38, 13, 16, face) + [[67, 23, 8], [77, 19, 9], [87, 23, 8]].map(([x, y, r]) => dot(x, y, r, c)).join('')
                + dot(71.500, 36, 4.8, '#fff') + dot(83, 36, 4.800, '#fff') + eye(72, 36, 3) + eye(83, 36, 3) + `<g class="mouth">${line('M73 47q4 4 8 0', '#ffd2c9', 2)}</g>`, 'class="head" style="transform-origin:66px 48px"'); },
        camel: ([c, d]) => g(line('M12 54q-6 6-4 14', d, 3.5), 'class="tail" style="transform-origin:12px 54px"') + legs([24, 54], 60, d, '', 7) + legs([32, 62], 60, c, '', 7)
            + p('M10 60q0-10 6-14Q18 24 27 24q8 0 11 15Q41 24 49 24q9 0 12 20 7 4 7 15 0 11-13 11H24Q10 70 10 60z', c) + p('M20 32q3-9 8-8 6 1 8 10-8 4-16-2zM42 32q3-9 8-8 6 1 8 10-8 4-16-2z', d)
            + p('M35 40h7l3 18q-7 4-14 0z', '#e5483b') + line('M33 53q5 3 11 0', '#ffcb2e', 2.5)
            + g(p('M58 62q16 2 16-20V26l10 2q1 42-22 42z', c) + p('M68 24q0-13 12-13 5 0 9 4 9 1 9 8t-9 7H76q-8 0-8-6z', c) + p('M69 15l-3-8 8 3z', c) + p('M70 12q5-5 11-3l-4 6z', d) + eye(81, 18, 3) + dot(94, 20, 1.3, INK) + `<g class="mouth">${line('M88 26q4 1 7-1', INK, 1.5)}</g>`, 'class="head" style="transform-origin:64px 60px"'),
        bird: ([c, d]) => line('M42 78v12M54 78v12M36 91h10M48 91h10', '#e58a1f', 3) + g(p('M22 58L4 48l4 12-6 6 22 6z', d), 'class="tail" style="transform-origin:22px 62px"')
            + p('M18 62q2-20 24-25 2-20 21-20 20 0 20 22 0 42-37 42-26 0-28-19z', c) + p('M44 76q20 2 28-20-2 23-20 25-6 0-8-5z', '#fff3dc', 'opacity=".8"')
            + g(p('M28 56q14-10 30 2-6 17-22 14-8-3-8-16z', d) + line('M36 62q6 5 12 2', c, 2), 'class="wing" style="transform-origin:32px 58px"')
            + g(line('M62 18q-1-8 4-11M67 18q2-7 7-8', d, 3) + `<g class="mouth">${p('M81 32l15 4-14 7z', '#ffa62b')}${line('M82 37h11', '#c96f00', 1.5)}</g>` + eye(70, 32, 4), 'class="head" style="transform-origin:60px 44px"')
    };
    // Свой цвет каждого зверя
    const OWN = { cat: ['#f4a04a', '#cf7526'], dog: ['#c98d58', '#8c5a30'], horse: ['#a9673c', '#5d3318'], sheep: ['#fffaf0', '#d8cdbb'], camel: ['#e3b063', '#b8823a'], bird: ['#35b9c9', '#1a8494'] };
    const animal = (id, hue) => ANIMALS[id](hue ? HUES[hue] : OWN[id], !hue);

    const THINGS = {
        apple: ([c, d]) => p('M50 34C38 22 13 27 14 54q1 36 24 37 7 0 12-3 5 3 12 3 23-1 24-37C87 27 62 22 50 34z', c) + p('M72 36q9 6 8 22-2 18-12 26 8-22 4-48z', d, 'opacity=".5"') + line('M50 35q0-13 6-20', '#7a4b26', 5) + p('M55 24q5-15 24-13-4 15-24 13z', '#4cbf63') + oval(31, 46, 6, 9, '#fff', 'opacity=".55" transform="rotate(20 31 46)"'),
        ball: ([c, d]) => dot(50, 53, 38, c) + p('M50 15q-22 38 0 76 22-38 0-76z', '#fff', 'opacity=".85"') + line('M50 15q-22 38 0 76M50 15q22 38 0 76M13 46q37 16 74 0', d, 3) + `<circle cx="50" cy="53" r="38" fill="none" stroke="${d}" stroke-width="3"/>` + oval(31, 34, 7, 5, '#fff', 'opacity=".7" transform="rotate(-35 31 34)"'),
        car: ([c, d]) => p('M22 48q7-22 18-22h20q10 0 19 22z', c) + p('M29 47q5-15 12-15h6v15zM52 47V32h8q6 0 11 15z', '#cfeaf5') + p('M6 62q0-14 15-15h57q16 1 16 17v8q0 5-6 5H12q-6 0-6-6z', c) + p('M6 66h88v6q0 5-6 5H12q-6 0-6-6z', d, 'opacity=".6"') + line('M50 48v26', d, 2) + line('M55 55h7', d, 3) + dot(89, 59, 4, '#ffe27a')
            + [27, 73].map(x => dot(x, 78, 13, INK) + dot(x, 78, 6, '#dfe7eb')).join(''),
        flower: ([c, d]) => line('M50 50v40', '#3b9c50', 6) + p('M50 82q-20 2-24-14 20-2 24 14zM50 88q20 0 24-16-19 0-24 16z', '#4cbf63') + [0, 60, 120, 180, 240, 300].map(a => `<ellipse cx="50" cy="18" rx="12" ry="15" fill="${c}" stroke="${d}" stroke-width="2" transform="rotate(${a} 50 36)"/>`).join('') + dot(50, 36, 10, '#ffb52e') + dot(47, 33, 2, '#c97b00') + dot(53, 37, 2, '#c97b00') + dot(48, 40, 2, '#c97b00'),
        balloon: ([c, d]) => line('M50 70q-9 9 0 15t0 13', '#7c8d96', 2.5) + oval(50, 37, 28, 33, c) + p('M66 11q13 26-10 58 22-5 22-32 0-18-12-26z', d, 'opacity=".4"') + p('M44 75l6-7 6 7z', d) + oval(38, 25, 6, 10, '#fff', 'opacity=".65" transform="rotate(25 38 25)"'),
        house: ([c, d]) => `<rect x="66" y="16" width="10" height="24" fill="#8a5a3b"/>` + p('M17 46h66v46H17z', c) + p('M17 46h66v8H17z', d, 'opacity=".4"') + p('M8 50L50 10l42 40z', '#9b5a3c') + p('M8 50L50 10l42 40h-9L50 18 17 50z', '#c27c55') + `<rect x="26" y="60" width="18" height="17" rx="2" fill="#bfe6f5" stroke="${d}" stroke-width="2.5"/>` + line('M35 60v17M26 68.500h18', d, 2) + p('M55 92V64q0-3 3-3h13q3 0 3 3v28z', '#7a4b26') + dot(70, 78, 2, '#ffcb2e')
    };
    const FOODS = {
        water: () => p('M24 18h52l-6 68q-1 6-7 6H37q-6 0-7-6z', '#e6f6fc') + p('M27 38q11-6 23 0t24 0l-4.400 48q-1 4-6 4H37q-5 0-6-4z', '#56b9ec') + p('M24 18h52l-6 68q-1 6-7 6H37q-6 0-7-6z', 'none', 'stroke="#8fb9ca" stroke-width="3"') + line('M36 48l2 30', '#fff', 4),
        milk: () => p('M26 38l10-18h28l10 18v50q0 4-4 4H30q-4 0-4-4z', '#fff') + p('M26 38l10-18h28l10 18z', '#7fb6ff') + `<rect x="35" y="11" width="30" height="10" rx="2" fill="#3f86f2"/>` + p('M26 62q12-9 24 0t24 0v26q0 4-4 4H30q-4 0-4-4z', '#3f86f2') + p('M26 38l10-18h28l10 18v50q0 4-4 4H30q-4 0-4-4z', 'none', 'stroke="#9db6c8" stroke-width="2.500"') + p('M50 42q-7 9-7 13a7 7 0 0 0 14 0q0-4-7-13z', '#cfe3f5'),
        pear: () => p('M50 20q12 0 13 17 1 8 9 17 9 11 4 24-6 14-26 14T24 78q-5-13 4-24 8-9 9-17 1-17 13-17z', '#c5d84a') + p('M62 34q0 10 9 20 9 11 4 24-5 11-17 13 16-24 4-57z', '#98ab24', 'opacity=".55"') + line('M50 21q0-9 5-14', '#7a4b26', 5) + p('M54 15q6-11 20-8-5 12-20 8z', '#4cbf63') + oval(37, 62, 5, 9, '#fff', 'opacity=".5" transform="rotate(15 37 62)"'),
        bread: () => p('M10 56q0-26 40-26t40 26q0 9-7 10v18q0 6-6 6H23q-6 0-6-6V66q-7-1-7-10z', '#c97b35') + p('M17 56q0-19 33-19t33 19q0 5-6 5v18q0 4-4 4H27q-4 0-4-4V61q-6 0-6-5z', '#f5cd8c') + line('M36 46l6 8M50 44l6 8M64 46l6 8', '#d99a50', 4),
        meat: () => line('M70 70l15 14', '#f0d9ae', 9) + dot(84, 88, 6, '#f0d9ae') + dot(89, 82, 6, '#f0d9ae') + p('M14 42q2-26 32-26 34 2 36 32 0 27-26 30Q14 78 14 42z', '#a8452f') + p('M22 42q2-18 24-18 24 2 26 22 0 20-18 22-32 0-32-26z', '#d9694c') + line('M34 40q8-8 18-4M36 54q10 6 20 0', '#f3a38c', 4),
        carrot: () => p('M50 30q-4-18-16-20 0 14 12 22zM50 30q0-18 4-24 9 8 2 24zM52 30q6-16 20-14-3 13-18 18z', '#4cbf63') + p('M32 38q4-10 19-10t18 10q3 12-12 48-6 11-12 0-16-36-13-48z', '#ff8a2b') + line('M36 46h12M52 56h12M42 68h9', '#d9650c', 3.500)
    };
    // Число: точки, как на кубике, и цифра под ними
    const DICE = [[[50, 36]], [[32, 36], [68, 36]], [[26, 24], [50, 36], [74, 48]], [[32, 22], [68, 22], [32, 50], [68, 50]], [[30, 20], [70, 20], [50, 36], [30, 52], [70, 52]], [[26, 24], [50, 24], [74, 24], [26, 50], [50, 50], [74, 50]]];
    const number = i => DICE[i].map(([x, y]) => dot(x, y, 9, INK)).join('') + `<text x="50" y="94" text-anchor="middle" font-size="36" font-weight="800" fill="${INK}" font-family="system-ui, sans-serif">${i + 1}</text>`;
    const color = id => p('M50 8q34 0 38 32 4 22-12 24-10 2-8 14t-20 14Q12 90 10 52 12 10 50 8z', HUES[id][0], `stroke="${HUES[id][1]}" stroke-width="4"`) + oval(34, 32, 8, 12, '#fff', 'opacity=".5" transform="rotate(35 34 32)"');

    // Зверь занят делом: движение описано в deti.css, предмет рисуется рядом
    const PROPS = {
        sleep: g(['M78 30h11l-11 13h11', 'M90 12h7l-7 8h7'].map((d, i) => line(d, '#4f6bd6', 4 - i)).join(''), 'class="zzz"'),
        run: g(line('M2 50h14M-2 64h13M4 78h12', '#8fa9b5', 3.5), 'class="wind"'),
        jump: g(line('M30 97h40', '#8fa9b5', 4), 'class="shadow"'),
        eat: p('M66 78h34l-5 14H71z', '#e5483b') + p('M68 78q4-10 15-10t15 10z', '#ffcb2e'),
        sing: g(p('M84 8v17a5 5 0 1 1-3-4V5l14-4v17a5 5 0 1 1-3-4V4z', '#a24fd0'), 'class="note"') + g(p('M6 20v13a4 4 0 1 1-3-3V18z', '#2c8ad6', 'transform="translate(4 -6) scale(1.2)"'), 'class="note late"'),
        dance: g(line('M10 20l5 5M16 10l2 7M90 16l-5 5M84 6l-2 7', '#ff9f1c', 4), 'class="spark"')
    };
    const acting = (id, act) => (act === 'sleep' ? '' : act === 'eat' || act === 'sing' || act === 'dance' ? '' : PROPS[act]) + g(g(animal(id), `class="body"`), `class="do do-${act} ${act === 'sleep' ? 'sleeping' : ''}"`) + (['sleep', 'eat', 'sing', 'dance'].includes(act) ? PROPS[act] : '');

    // Действие на кольце показывает ребёнок, чтобы его не путали со зверями внешнего кольца. Руки и ноги это ломаные
    const SKIN = '#f2c49b', TOP = '#3f86f2', DOWN = '#2359b8';
    const head = (x, y, mouth, shut) => dot(x, y, 17, SKIN) + p(`M${x - 18} ${y - 1}q-1-19 18-19t18 19q-6-9-13-9-12 4-23 9z`, '#2b2320') + g(eye(x - 6, y + 3, 2.6) + eye(x + 7, y + 3, 2.6), shut ? 'class="sleeping"' : '') + mouth(x, y + 9);
    const smile = (x, y) => line(`M${x - 4} ${y}q4 4 8 0`, '#b5482f', 2.2), open = (x, y) => oval(x, y + 1, 4, 4.5, '#b5482f');
    const body = (arms, legs, x = 50) => legs.map(l => line(l, DOWN, 8)).join('') + arms.map(a => line(a, SKIN, 6.5)).join('') + `<rect x="${x - 11}" y="42" width="22" height="27" rx="8" fill="${TOP}"/>`;
    const KID = {
        sleep: () => `<rect x="4" y="40" width="7" height="46" rx="3" fill="#8a5a3b"/><rect x="6" y="66" width="88" height="14" rx="4" fill="#b07a4f"/>` + p('M12 52h26v15H12z', '#fff', 'stroke="#c3cfd6" stroke-width="2"') + head(30, 46, smile, true) + p('M40 52q30-10 54 6v14H40z', '#a24fd0') + g(line('M62 26h11l-11 13h11', '#4f6bd6', 4) + line('M80 8h8l-8 9h8', '#4f6bd6', 3)),
        run: () => g(body(['M48 48L66 56 74 46', 'M52 48L34 56 28 66'], ['M52 66L68 74 64 90', 'M48 66L36 78 20 76']) + head(56, 24, smile), 'transform="rotate(8 50 60)"') + line('M2 40h14M0 54h12', '#8fa9b5', 3.5),
        jump: () => g(body(['M46 48L28 32 22 18', 'M54 48L72 32 78 18'], ['M46 66L32 72 38 84', 'M54 66L68 72 62 84']) + head(50, 24, open), 'transform="translate(0 -5)"') + line('M34 96h32', '#8fa9b5', 4),
        eat: () => body(['M46 50L32 62 40 72', 'M54 50L74 58 64 40'], []) + head(50, 24, open) + line('M64 40l-6-5', '#8f9ba3', 4) + p('M8 72h84v8H8z', '#b07a4f') + p('M28 58h32l-5 14H33z', '#e5483b') + p('M30 58q14-12 28 0z', '#ffcb2e') + line('M16 80v14M84 80v14', '#8a5a3b', 6),
        sing: () => body(['M46 50L36 60 48 54', 'M54 50L72 52 80 40'], ['M46 66V92', 'M54 66V92']) + head(50, 24, open) + line('M46 54l3-10', '#22313a', 5) + dot(50, 41, 5, '#5b6b75') + p('M84 8v17a5 5 0 1 1-3-4V5l14-4v17a5 5 0 1 1-3-4V4z', '#a24fd0') + p('M12 20v15a5 5 0 1 1-3-4V19z', '#2c8ad6'),
        dance: () => g(body(['M46 48L26 46 20 28', 'M54 48L72 58 84 48'], ['M46 66L42 92', 'M54 66L74 70 72 86']) + head(48, 24, smile), 'transform="rotate(-7 50 60)"') + line('M6 14l5 5M14 6l2 7M92 20l-6 4M86 8l-3 7', '#ff9f1c', 4)
    };
    const svg = (inner, box = '0 0 100 100', more = '') => `<svg viewBox="${box}" aria-hidden="true" ${more}>${inner}</svg>`;
    // Рисунок одного слова: для кольца, карточки и экрана
    function word(kind, i) {
        const K = window.Kids, id = { animal: K.ANIMALS, thing: K.THINGS, color: K.COLORS, number: K.NUMBERS, action: K.ACTIONS, food: K.FOODS }[kind][i].id;
        return { animal: () => animal(id), thing: () => THINGS[id](({ apple: HUES.red, ball: HUES.blue, car: HUES.green, flower: HUES.yellow, balloon: HUES.red, house: HUES.yellow })[id]), color: () => color(id), number: () => number(i), action: () => KID[id](), food: () => FOODS[id]() }[kind]();
    }
    // Ряды зверей: от одного до шести
    const ROWS = [[1], [2], [3], [2, 2], [3, 2], [3, 3]];
    function herd(n, draw) {
        const rows = ROWS[n], most = Math.max(...rows), size = 100, w = most * size, h = rows.length * 98;
        let k = 0;
        return svg(rows.map((c, r) => Array.from({ length: c }, (_, x) => g(g(draw(), `class="pop" style="animation-delay:${k++ * 90}ms"`), `transform="translate(${(w - c * size) / 2 + x * size} ${r * 98})"`)).join('')).join(''), `-4 -4 ${w + 8} ${h + 4}`);
    }
    // Картинка всей фразы для экрана
    function picture(world, at) {
        const K = window.Kids, [a, b, c] = at;
        if (world === 'colors') return svg(g(THINGS[K.THINGS[a].id](HUES[K.COLORS[b].id]), 'class="pop"'));
        if (world === 'numbers') return herd(b, () => animal(K.ANIMALS[a].id));
        if (world === 'actions') return svg(acting(K.ANIMALS[a].id, K.ACTIONS[b].id), '-10 -14 120 116');
        if (world === 'feed') return svg(g(animal(K.ANIMALS[a].id), 'class="do do-chew"') + g(g(FOODS[K.FOODS[b].id](), 'transform="translate(108 38) scale(.56)"'), 'class="bring"') + g(p('M0 6q-9-7-5-12 4-3 5 2 1-5 5-2 4 5-5 12z', '#f0473a', 'transform="translate(104 20) scale(1.4)"'), 'class="love"'), '-4 -4 174 104');
        return herd(c, () => animal(K.ANIMALS[a].id, K.COLORS[b].id));
    }
    const trio = () => svg(['red', 'yellow', 'green'].map((c, i) => g(THINGS.balloon(HUES[c]), `transform="translate(${i * 56} ${i % 2 * -14}) rotate(${i * 8 - 8} 50 90)"`)).join(''), '8 -14 196 116');
    return { word, picture, trio, svg };
})();
