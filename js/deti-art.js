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
    const at = (inner, x, y, k, more = '') => `<g ${more}><g transform="translate(${x} ${y}) scale(${k})">${inner}</g></g>`;
    const glass = ([c, d]) => p('M24 18h52l-6 68q-1 6-7 6H37q-6 0-7-6z', '#eef9fd') + p('M27 38q11-6 23 0t24 0l-4.4 48q-1 4-6 4H37q-5 0-6-4z', c) + p('M24 18h52l-6 68q-1 6-7 6H37q-6 0-7-6z', 'none', 'stroke="#8fb9ca" stroke-width="3"') + line('M36 48l2 30', '#fff', 4);
    const WATER = ['#56b9ec', '#2f8fc4'];
    const cup = ([c, d]) => `<path d="M74 42h8q12 0 12 13t-12 14h-9" fill="none" stroke="${d}" stroke-width="7"/>` + p('M16 32h60v34q0 24-24 24H40Q16 90 16 66z', c, `stroke="${d}" stroke-width="3"`) + oval(46, 33, 30, 8, d) + oval(46, 34, 26, 6, '#8ed3f2') + line('M27 50v18', '#ffffff99', 5);
    const hat = ([c, d]) => p('M20 62Q18 20 50 10q32 10 30 52z', c) + p('M50 12q-14 16-14 46h28q0-30-14-46z', d, 'opacity=".45"') + line('M50 28q-7 6 0 12 7-6 0-12M50 42v8', '#fff3c4', 3) + dot(50, 10, 5, '#ffcb2e') + [18, 31, 44, 57, 70, 82].map(x => dot(x, 68, 10, '#8a5a3b')).join('') + `<rect x="14" y="64" width="72" height="14" rx="7" fill="#8a5a3b"/>` + line('M22 70l4 5M38 69l3 6M54 69l3 6M70 69l3 6', '#b07a4f', 2.5);
    const book = ([c, d]) => p('M22 12h54q6 0 6 6v60H28q-8 0-8 7V16q0-4 2-4z', c) + p('M28 78h54v10H28q-8 0-8-5t8-5z', '#fffaf0', `stroke="${d}" stroke-width="2.5"`) + line('M30 13v64', d, 3) + p('M56 30l4 8 9 1-6.5 6 1.700 9-8.200-4.500-8.200 4.500 1.700-9-6.500-6 9-1z', '#fff6d8');
    const openBook = ([c, d]) => p('M4 30q24-10 46 2 22-12 46-2v50q-24-9-46 3-22-12-46-3z', c) + p('M9 27q22-8 41 4v46q-19-11-41-4zM91 27q-22-8-41 4v46q19-11 41-4z', '#fffaf0', `stroke="${d}" stroke-width="1.500"`) + line('M16 37q14-3 27 4M16 48q14-3 27 4M57 41q13-7 27-4M57 52q13-7 27-4', '#b9c6cc', 2.6) + dot(71, 64, 5, '#ffcb2e');
    // Вещь каждой темы: своим цветом или перекрашенная
    const HAT = HUES.red, BOOK = HUES.blue;
    const THING = { apple: h => THINGS.apple(h || HUES.red), ball: h => THINGS.ball(h || HUES.blue), water: h => h ? cup(h) : glass(WATER), cat: h => ANIMALS.cat(h || OWN.cat, !h), hat: h => hat(h || HAT), book: h => book(h || BOOK) };

    /* ---------- Люди: голова 100 на 100, плечи внизу ---------- */
    const SKIN = '#f2c49b', HAIR = '#2b2320', LIP = '#b5482f';
    const MOUTH = { smile: line('M42 62q8 7 16 0', LIP, 3.2), open: oval(50, 64, 7, 7, LIP) + oval(50, 67, 4, 3, '#f0857a'), sad: line('M43 66q7-6 14 0', LIP, 3.2), eat: oval(50, 63, 5, 5, LIP) };
    const face = (mood, { eyes = true } = {}) => dot(23, 50, 5, SKIN) + dot(77, 50, 5, SKIN) + oval(50, 46, 27, 28, SKIN) + (eyes ? eye(40, 48, 4) + eye(60, 48, 4) : '') + dot(33, 58, 4, '#f2a58a') + dot(67, 58, 4, '#f2a58a') + MOUTH[mood];
    const bust = c => p('M14 100q0-24 24-25h24q24 1 24 25z', c) + `<rect x="42" y="68" width="16" height="12" rx="5" fill="#e5b288"/>`;
    const boyHair = p('M22 44q-3-30 28-30t28 30q-6-14-16-15-14 8-40 15z', HAIR), girlHair = oval(17, 54, 8, 14, HAIR) + oval(83, 54, 8, 14, HAIR) + dot(20, 42, 4, '#f0473a') + dot(80, 42, 4, '#f0473a') + p('M21 46q-3-32 29-32t29 32q-10-18-29-18t-29 18z', HAIR);
    const kid = (mood = 'smile', { girl, over = '', eyes, shirt = '#ff9f1c' } = {}) => bust(girl ? '#a24fd0' : shirt) + (girl ? girlHair.slice(0, girlHair.indexOf('<path')) : '') + face(mood, { eyes }) + (girl ? girlHair.slice(girlHair.indexOf('<path')) : boyHair) + over;
    const PEOPLE = {
        mama: () => p('M16 92Q8 12 50 10t34 82z', HAIR) + bust('#f06a8a') + face('smile') + p('M22 46q0-32 30-32 27 2 26 32-14-3-24-20-8 16-32 20z', HAIR) + dot(22, 62, 3, '#ffcb2e') + dot(78, 62, 3, '#ffcb2e'),
        papa: () => bust('#3f86f2') + p('M42 78l8 10 8-10z', '#fff') + face('smile') + p('M24 50q2 26 26 26t26-26q-2 14-12 12-14-4-28 0-10 2-12-12z', HAIR, 'opacity=".28"') + line('M41 57q9-5 18 0', HAIR, 4) + p('M21 42q-2-29 29-29t29 29q-5-12-14-13H36q-10 1-15 13z', HAIR),
        granny: () => p('M12 100Q10 8 50 8t38 92z', '#fff', 'stroke="#d5dee2" stroke-width="2.500"') + oval(50, 48, 25, 27, SKIN) + eye(40, 48, 3.600) + eye(60, 48, 3.600) + `<g fill="none" stroke="#7a5a3a" stroke-width="2.200"><circle cx="40" cy="48" r="8"/><circle cx="60" cy="48" r="8"/><path d="M48 47h4"/></g>` + MOUTH.smile + p('M26 34q24-16 48 0l-2 7q-22-14-44 0z', '#e9c46a') + line('M30 90q20 8 40 0', '#e9c46a', 3),
        grandpa: () => bust('#5c8a5a') + face('smile') + p('M25 54q0 34 25 36 25-2 25-36-7 10-16 7-9-4-18 0-9 3-16-7z', '#eef1f2') + line('M42 66q8 5 16 0', LIP, 2.600) + line('M33 40q6-4 12 0M55 40q6-4 12 0', '#dfe4e6', 3.500) + p('M22 34q0-24 28-24t28 24z', '#1f6f8b') + `<rect x="20" y="31" width="60" height="7" rx="3" fill="#ffcb2e"/>` + line('M36 24q4-7 8 0M56 24q4-7 8 0', '#ffcb2e', 2.500),
        sister: () => kid('smile', { girl: true }),
        brother: () => kid('smile', { shirt: '#4cbf63' }) + p('M20 36q0-26 30-26t30 26z', '#f0473a') + p('M48 30h40q4 7-3 8H48z', '#b92b20')
    };

    /* ---------- Сценки: что происходит с вещью ---------- */
    const arrow = (d, tip, color = '#2fa84a') => line(d, color, 6) + p(tip, color, `stroke="${color}" stroke-width="4" stroke-linejoin="round"`);
    const heart = (x, y, k = 1) => p('M0 6q-9-7-5-12 4-3 5 2 1-5 5-2 4 5-5 12z', '#f0473a', `transform="translate(${x} ${y}) scale(${k})"`);
    const flake = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${[0, 60, 120].map(a => `<path d="M0 -8V8M-3 -6l3 3 3-3M-3 6l3-3 3 3" transform="rotate(${a})" fill="none" stroke="#4aa8dd" stroke-width="2.200" stroke-linecap="round"/>`).join('')}</g>`;
    const ask = (x, y, size = 40) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="900" fill="#f0473a" font-family="system-ui, sans-serif">?</text>`;
    const dream = thing => at(kid('open'), -6, 34, .66) + dot(50, 46, 3.500, '#fff') + dot(56, 38, 5, '#fff') + p('M50 22q-2-16 14-17 6-7 16-2 16-1 16 14 6 12-6 18-6 8-17 3-14 4-18-6-8-3-5-10z', '#fff', 'stroke="#b9cdd6" stroke-width="2"') + at(thing, 58, 5, .32);
    // Ладошки просят: дай
    const please = thing => at(thing, 24, 0, .52, 'class="bob"') + p('M6 66q2-8 10-5l20 11h28l20-11q8-3 10 5-4 14-26 24H32Q10 80 6 66z', SKIN, 'stroke="#d79f70" stroke-width="2.500" stroke-linejoin="round"') + line('M36 73q14 8 28 0', '#d79f70', 2.500) + p('M30 88h40v12H30z', '#ff9f1c');
    const zzz = g(line('M78 30h11l-11 13h11', '#4f6bd6', 4) + line('M90 12h7l-7 8h7', '#4f6bd6', 3), 'class="zzz"'), cat = (more = '') => g(animal('cat'), more), bowl = (x, y, c) => p(`M${x} ${y}h30l-5 13H${x + 5}z`, '#3f86f2') + oval(x + 15, y, 15, 4, c);
    const SCENES = {
        apple: {
            want: () => dream(THING.apple()), give: () => please(THING.apple()),
            wash: () => p('M10 8h42q14 0 14 14v8H52v-5q0-4-4-4H10z', '#9fb2bc') + `<rect x="24" y="0" width="16" height="10" rx="4" fill="#7c929d"/>` + line('M59 32v16', '#56b9ec', 11) + at(THING.apple(), 32, 40, .56) + [[28, 58], [90, 56], [24, 78], [95, 80]].map(([x, y]) => p(`M${x} ${y}q-6 8 0 11 6-3 0-11z`, '#56b9ec')).join('') + [[40, 50, 4], [80, 48, 5], [74, 90, 5], [42, 90, 4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#9fd4ee" stroke-width="1.500"/>`).join(''),
            cut: () => p('M4 86h92v9H4z', '#c98d58') + [[28, 1], [72, -1]].map(([x, k]) => `<g transform="translate(${x} 60) scale(${k} 1)">${p('M14 -26Q-22 -30 -20 4q2 22 34 22z', '#f0473a')}${p('M14 -21Q-16 -24 -14 4q2 17 28 17z', '#fff3c9')}${oval(3, 0, 3, 5, '#7a4b26')}</g>`).join('') + g(p('M46 2h9v56q-9-4-9-16z', '#dfe7eb', 'stroke="#9fb2bc" stroke-width="1.500"') + `<rect x="45" y="-20" width="11" height="24" rx="4" fill="#7a4b26"/>`, 'transform="translate(0 16)"'),
            yummy: () => at(kid('smile'), -4, 12, .84) + at(THINGS.apple(HUES.red) + dot(20, 40, 16, '#fff3c9') + dot(8, 36, 9, '#fff3c9'), 58, 50, .42) + heart(84, 24, 1.500) + heart(68, 10, 1),
            over: () => p('M30 24q20 12 40 0-4 12-12 16-4 14 0 26 10 4 14 16-22 12-44 0 4-12 14-16 4-12 0-26-8-4-12-16z', '#fff3c9', 'stroke="#e5d39a" stroke-width="2"') + p('M28 22q22 14 44 0l-2 9q-20 10-40 0z', '#f0473a') + p('M29 82q21 12 42 0l2 7q-23 13-46 0z', '#f0473a') + line('M50 26V10', '#7a4b26', 5) + oval(46, 52, 2.500, 4.500, '#7a4b26') + oval(54, 52, 2.500, 4.500, '#7a4b26')
        },
        ball: {
            mine: () => at(kid('smile'), 4, -4, .92) + at(THING.ball(), 24, 50, .5) + dot(24, 78, 8, SKIN) + dot(76, 78, 8, SKIN) + heart(88, 18, 1.400), give: () => please(THING.ball()),
            throw: () => at(kid('open'), -8, 32, .7) + line('M42 88L62 62', SKIN, 9) + at(THING.ball(), 56, 2, .42) + line('M56 54l6-8M66 58l5-7M48 48l7-7', '#7c929d', 3.500),
            catch: () => at(kid('open'), 17, 36, .66) + line('M24 92L12 52M76 92L88 52', SKIN, 9) + dot(12, 48, 7, SKIN) + dot(88, 48, 7, SKIN) + at(THING.ball(), 31, 0, .38) + line('M22 4v14M78 4v14M14 12v12M86 12v12', '#7c929d', 3.500),
            play: () => at(kid('smile'), -8, 30, .56) + at(kid('smile', { girl: true }), 52, 30, .56) + at(THING.ball(), 34, 0, .32, 'class="bob"') + line('M26 30q6-10 10-12M74 30q-6-10-10-12', '#7c929d', 3),
            lost: () => at(THING.ball(), 44, 32, .48) + p('M2 92q-4-26 16-26 4-18 20-14 16-6 20 12 14 2 12 28z', '#3f9c52') + dot(20, 76, 3, '#8fd07a') + dot(40, 70, 3, '#8fd07a') + dot(54, 82, 3, '#8fd07a') + ask(28, 42, 48)
        },
        water: {
            want: () => dream(THING.water()), give: () => please(THING.water()),
            pour: () => `<g transform="rotate(62 62 26)">${p('M44 4h32l4 42H40z', '#dff3fb', 'stroke="#8fb9ca" stroke-width="3"')}${p('M43 20h34l3 26H40z', '#56b9ec')}<path d="M77 12h12v24H80" fill="none" stroke="#8fb9ca" stroke-width="5"/></g>` + line('M33 26q-3 20-3 40', '#56b9ec', 7) + at(glass(WATER), 2, 42, .58),
            cold: () => at(glass(['#9bdcf7', '#56b9ec']), 14, 14, .82) + [[46, 50, -12], [62, 54, 14], [52, 66, 30]].map(([x, y, a]) => `<rect x="${x - 7}" y="${y - 7}" width="14" height="14" rx="3" fill="#fff" stroke="#8fc9e4" stroke-width="2" transform="rotate(${a} ${x} ${y})"/>`).join('') + flake(14, 24, 1.400) + flake(90, 34, 1.500) + flake(88, 78, 1),
            hot: () => at(cup(HUES.red), 6, 26, .82) + [26, 44, 62].map(x => line(`M${x} 44q-8-9 0-18t0-18`, '#8fa3ac', 4)).join(''),
            spill: () => oval(46, 84, 44, 10, '#56b9ec') + oval(24, 82, 12, 4, '#9bdcf7') + `<g transform="rotate(-82 62 62)">${at(glass(['#9bdcf7', '#56b9ec']), 30, 34, .6)}</g>` + p('M10 62q-5 7 0 10 5-3 0-10zM88 48q-5 7 0 10 5-3 0-10z', '#56b9ec')
        },
        cat: {
            sleep: () => cat('class="sleeping"') + zzz,
            play: () => at(cat(), 24, 0, .78) + dot(20, 74, 17, '#f06a8a') + line('M8 68q12-10 24 0M6 78q14-8 28 0M14 60q10 12 4 30', '#b93c5d', 2.500) + line('M34 84q16 14 34 4', '#f06a8a', 3),
            hungry: () => at(cat(), 0, 26, .7) + bowl(66, 84, '#dfe7eb') + p('M58 18q-1-14 12-14 20-6 24 10 4 14-10 16-22 4-26-12z', '#fff', 'stroke="#b9cdd6" stroke-width="2"') + p('M66 17q8-9 18 0l6-5v10l-6-5q-10 9-18 0z', '#56b9ec') + dot(60, 36, 3.500, '#fff'),
            milk: () => at(cat(), -2, 14, .78) + bowl(66, 80, '#fff') + `<g transform="rotate(-38 84 30)">${p('M74 14l4-8h14l4 8v28H74z', '#fff', 'stroke="#9db6c8" stroke-width="2"')}${p('M74 24h22v9H74z', '#3f86f2')}</g>` + line('M76 50q3 14 4 26', '#fff', 5),
            pet: () => at(cat(), 0, 18, .8) + p('M100 2v20q-14 0-22 8-10 8-26 8-6-2-1-7l12-3q4-16 20-24z', SKIN, 'stroke="#d79f70" stroke-width="2.500" stroke-linejoin="round"') + heart(20, 20, 1.700) + heart(36, 8, 1.100),
            run: () => at(cat('transform="rotate(-10 50 60)"'), 22, 6, .76) + line('M2 40h18M-2 54h18M4 68h16', '#7c929d', 4) + dot(14, 88, 5, '#d5c9b6') + dot(26, 91, 4, '#d5c9b6')
        },
        hat: {
            give: () => please(THING.hat()),
            on: () => at(kid('smile'), 12, 34, .72) + at(THING.hat(), 27, -4, .44) + arrow('M90 12v26', 'M84 34l6 9 6-9z'),
            off: () => at(kid('smile'), 12, 32, .74) + at(THING.hat(), 30, -3, .44, 'transform="rotate(14 50 10)"') + arrow('M90 42V16', 'M84 20l6-9 6 9z', '#f08a1f'),
            warm: () => at(kid('smile'), 10, 18, .82) + at(THING.hat(), 19, -6, .62) + p('M26 78h50v10H26z', '#f0473a') + p('M62 84h11v16H62z', '#b92b20') + flake(10, 20, 1.200) + flake(92, 30, 1.400) + flake(6, 56, 1) + flake(94, 64, 1.100),
            small: () => at(kid('sad'), 8, 14, .86) + at(THING.hat(), 37, 0, .28),
            big: () => at(kid('open', { eyes: false }), 8, 14, .86) + at(THING.hat(), -2, -12, 1.040)
        },
        book: {
            give: () => please(THING.book()),
            read: () => at(PEOPLE.mama(), -4, 0, .6) + at(kid('smile'), 50, 10, .5) + at(openBook(BOOK), 14, 40, .72),
            open: () => at(openBook(BOOK), 10, 20, .8) + arrow('M42 20Q28 4 14 14', 'M19 7l-9 11 13 0z') + arrow('M58 20Q72 4 86 14', 'M81 7l9 11-13 0z'),
            close: () => at(THING.book(), 20, 24, .62) + arrow('M2 50h12', 'M12 43l9 7-9 7z', '#f08a1f') + arrow('M98 50H86', 'M88 43l-9 7 9 7z', '#f08a1f'),
            good: () => at(kid('open'), 14, -6, .72) + at(openBook(BOOK), 12, 40, .76) + [[10, 20], [90, 16], [94, 42]].map(([x, y]) => p('M0-8l2.400 5.300 5.800.600-4.300 3.900 1.200 5.700L0 4.600-5.100 7.500l1.200-5.700-4.300-3.900 5.800-.600z', '#ffb52e', `transform="translate(${x} ${y})"`)).join(''),
            torn: () => g(p('M4 30q20-9 38 0l-7 11 9 10-8 10 7 14q-18-8-39-2z', '#fffaf0', 'stroke="#3f86f2" stroke-width="4"') + line('M12 42h16M12 53h18', '#b9c6cc', 3), 'transform="rotate(-7 30 60)"') + g(p('M96 30q-20-9-38 0l7 11-9 10 8 10-7 14q18-8 39-2z', '#fffaf0', 'stroke="#3f86f2" stroke-width="4"') + line('M72 42h16M70 53h18', '#b9c6cc', 3), 'transform="rotate(9 70 60)"') + ask(50, 24, 0)
        }
    };
    const svg = (inner, box = '0 0 100 100', more = '') => `<svg viewBox="${box}" aria-hidden="true" ${more}>${inner}</svg>`;
    const theme = i => typeof i === 'string' ? i : window.Kids.THEMES[i].id;
    const sceneArt = (t, i) => SCENES[t.id][t.scenes[i].id]();
    const person = i => PEOPLE[window.Kids.FAMILY[i].id]();
    // На экране тот, кого просят, и то, о чём просят
    const talk = (t, i, who) => svg(g(g(person(who), 'transform="translate(0 22) scale(.78)"'), 'class="pop"') + g(at(sceneArt(t, i), 84, 0, 1), 'class="pop" style="animation-delay:120ms"'), '-2 -4 190 106');
    const SPOTS = [   // за чем прячутся
        p('M4 94q-6-30 18-30 2-24 24-20 20-10 28 12 24 0 20 38z', '#3f9c52') + dot(28, 70, 4, '#8fd07a') + dot(52, 58, 4, '#8fd07a') + dot(70, 74, 4, '#8fd07a') + dot(42, 82, 4, '#ffcb2e') + dot(80, 86, 3.500, '#ffcb2e'),
        p('M12 46h76v48H12z', '#d79a5b') + p('M6 30h88v18H6z', '#b97c40') + line('M50 30v64', '#8f5d2c', 4) + p('M40 58h20v10H40z', '#fff3d8'),
        p('M22 40h56l-6 54H28z', '#f08a4b') + p('M16 28h68v16H16z', '#d06c2e') + line('M34 60q8-8 16 0t16 0', '#fff3d8', 4)
    ];
    const spot = i => SPOTS[i % 3];
    return { svg, sceneArt, person, talk, spot, thing: (t, hue) => THING[t.id](hue && HUES[hue]), animal: id => animal(id), HUES, drop: id => p('M50 6q30 36 30 56a30 30 0 0 1-60 0q0-20 30-56z', HUES[id][0], `stroke="${HUES[id][1]}" stroke-width="4"`) + oval(38, 62, 6, 11, '#fff', 'opacity=".55"') };
})();
