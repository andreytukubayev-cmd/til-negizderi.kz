// Картинки детского раздела: рисунки SVG из кода. Плоские цвета и один толстый контур, без теней и градиентов.
// Каждый рисунок занимает квадрат 100 на 100.
window.KidsArt = (() => {
    const INK = '#3d3029', SKIN = '#f7cfa6', HAIR = '#4a3327', W = 3.4;
    const HUES = { red: '#ef5b4c', yellow: '#ffc93c', blue: '#4a90e2', green: '#58b368', white: '#fffdf8', black: '#4a4a4a' };
    const at = (inner, x, y, k = 1, turn = 0) => `<g transform="translate(${x} ${y}) scale(${k})${turn ? ` rotate(${turn} 50 50)` : ''}">${inner}</g>`;
    // o: фигура с контуром, f: без контура, line: линия, limb: рука или нога с контуром
    const o = (d, fill, w = W) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
    const f = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
    const line = (d, color = INK, w = W) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const oval = (x, y, rx, ry, fill, w = W) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${w ? `stroke="${INK}" stroke-width="${w}"` : ''}/>`;
    const dot = (x, y, r, fill) => oval(x, y, r, r, fill, 0);
    const limb = (d, color, w = 8) => line(d, INK, w + W * 2) + line(d, color, w);
    const heart = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${o('M0 8C-12-1-9-9-4-9-1-9 0-6 0-5 0-6 1-9 4-9 9-9 12-1 0 8z', HUES.red, 2.6)}</g>`;
    const mark = (x, y, size = 30) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="900" fill="#f29a2e" stroke="${INK}" stroke-width="1.600" font-family="system-ui, sans-serif">?</text>`;

    /* ---------- Вещи ---------- */
    const stem = line('M50 31q-1-11 5-17', INK, 4.5) + o('M55 21q8-13 24-8-7 14-24 8z', HUES.green);
    const apple = (c = HUES.red) => o('M50 31C39 20 13 23 13 53 13 79 35 95 50 87 65 95 87 79 87 53 87 23 61 20 50 31z', c) + stem + line('M25 47q2-9 9-12', '#ffffffb0', 5);
    const bitten = () => o('M50 31C39 20 13 23 13 53 13 79 35 95 50 87 60 92 74 87 81 75 70 77 66 70 69 64 60 62 60 51 68 49 64 41 70 34 78 34 70 25 58 24 50 31z', HUES.red) + f('M78 36C72 36 67 41 70 49 62 52 63 60 71 63 68 70 72 75 79 74 72 70 74 64 76 61 68 58 68 53 75 49 72 42 75 38 78 36z', '#fff1c9') + stem + line('M25 47q2-9 9-12', '#ffffffb0', 5);
    const core = () => o('M34 32q16 8 32 0-2 12-10 17-3 12 0 24 9 4 11 14-17 9-34 0 2-10 11-14 3-12 0-24-8-5-10-17z', '#fff1c9') + o('M32 31q18 11 36 0l-2 8q-16 7-32 0z', HUES.red) + o('M33 84q17 9 34 0l1 5q-18 9-36 0z', HUES.red) + line('M50 34V18', INK, 4.5) + oval(50, 60, 2, 4, INK, 0);
    const ball = (c = HUES.blue) => oval(50, 50, 37, 37, c) + o('M50 13C30 33 30 67 50 87 70 67 70 33 50 13z', c === HUES.white ? '#fffdf8' : '#fff4dc') + line('M14 44q36 14 72 0');
    const GLASS = 'M24 16h52l-7 68q-1 6-7 6H38q-6 0-7-6z';
    const glass = (level = 40, c = '#7cc8ee') => { const k = (level - 16) / 74 * 7, l = 25.5 + k, r = 74.5 - k; return o(GLASS, '#f4fbfd') + f(`M${l} ${level}H${r}L${67.500} 84q-1 4-5 4H37.500q-4 0-5-4z`, c) + (level < 86 ? line(`M${l} ${level}H${r}`, '#4d9dc6', 2.4) : '') + o(GLASS, 'none') + line('M37 50l3 26', '#ffffffc0', 4); };
    const cup = (c = HUES.red) => line('M72 44h8q13 0 13 13T80 70h-9', INK, 11) + line('M72 44h8q13 0 13 13T80 70h-9', c, 4.5) + o('M14 32h62v34q0 24-24 24H38Q14 90 14 66z', c) + oval(45, 33, 31, 8, '#9bd4f0') + line('M25 52v16', '#ffffffb0', 5);
    const CAT = '#f4a54a', STRIPE = '#d27f27';
    const catFace = (x, y, c, mood, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${o('M-22-8L-21-32-6-22Q0-23 6-22L21-32 22-8Q27 4 20 13 12 22 0 22T-20 13Q-27 4-22-8z', c)
        }${c === CAT ? line('M0-20v8M-8-19l1 6M8-19l-1 6', STRIPE, 3) : ''}${mood === 'shut' ? line('M-14 0q4 5 8 0M6 0q4 5 8 0', INK, 2.800) : dot(-10, -1, 3.600, INK) + dot(10, -1, 3.600, INK) + dot(-9, -2.400, 1.200, '#fff') + dot(11, -2.400, 1.200, '#fff')
        }${f('M-3.500 6h7L0 10z', '#e2605a')}${line('M0 10q-1 5-6 4M0 10q1 5 6 4', INK, 2)}${line('M-17 7l-12-2M-17 11l-11 3M17 7l12-2M17 11l11 3', INK, 1.600)}</g>`;
    const cat = (c = CAT, mood) => limb('M66 84q24 2 20-18-2-9-8-7', c, 7) + o('M28 90q-3-40 22-40t22 40q-22 6-44 0z', c) + (c === CAT ? line('M34 68l7 2M33 76l7 1M66 68l-7 2M67 76l-7 1', STRIPE, 3) : '') + o('M38 92q-1-9 6-9t6 9zM50 92q-1-9 6-9t6 9z', c === CAT ? '#fff4dc' : c) + catFace(50, 38, c, mood);
    // Котёнок рядом с ведущей: не рыжий, чтобы не путать с кошкой на карточках. calm сидит, blink моргнул, joy лапы вверх
    const GREY = '#c3cbd6', kitten = mood => limb('M66 86q22 2 19-16-2-8-7-6', GREY, 7) + o('M28 92q-3-36 22-36t22 36q-22 6-44 0z', GREY) + o('M39 92q-2-22 11-22t11 22q-11 3-22 0z', '#fffdf8', 2.400) + o('M34 95q-1-8 7-8t7 8zM52 95q-1-8 7-8t7 8z', '#fffdf8', 2.800)
        + (mood === 'joy' ? limb('M34 66L17 50M66 66L83 50', GREY, 7) : '') + catFace(50, 36, GREY, mood === 'calm' ? '' : 'shut') + (mood === 'joy' ? o('M43 45h14q0 9-7 9t-7-9z', '#b5483d', 2.200) : '') + o('M31 55q19 9 38 0l1 8q-20 9-40 0z', '#2bb3a3', 2.800);
    const hat = (c = HUES.red) => o('M20 64Q18 22 50 12q32 10 30 52z', c) + line('M50 14v46', '#ffffff90', 3) + line('M34 44q6-12 0-18M66 44q-6-12 0-18', '#ffd56b', 3.500) + o('M14 64q-1-9 9-9h54q10 0 9 9v7q1 9-9 9H23q-10 0-9-9z', '#a3714b') + line('M27 63l3 8M40 62l2 9M54 62l2 9M68 62l2 9', '#7e5233', 2.600) + oval(50, 11, 6, 6, '#ffc93c');
    const book = (c = HUES.blue) => o('M22 12h54q6 0 6 6v60H28q-9 0-9 7V16q0-4 3-4z', c) + o('M28 78h54v11H28q-9 0-9-5t9-6z', '#fffaf0') + line('M31 13v64', INK, 2.400) + f('M57 28l5 10 11 1.500-8 7.500 2 11-10-5-10 5 2-11-8-7.500 11-1.500z', '#ffe08a');
    const openBook = () => o('M4 32q24-11 46 2 22-13 46-2v50q-24-10-46 3-22-13-46-3z', HUES.blue) + o('M10 27q22-8 40 5v46q-18-12-40-4zM90 27q-22-8-40 5v46q18-12 40-4z', '#fffaf0', 2.800) + line('M18 39q12-3 24 4M18 50q12-3 24 4M58 43q12-7 24-4', '#b9a998', 2.600) + dot(70, 59, 6, '#ffc93c');
    const THING = { apple, ball, cat, water: c => c ? cup(c) : glass(), hat, book };
    const thing = (t, hue) => THING[t.id](hue && HUES[hue]);

    /* ---------- Мальчик и семья ---------- */
    const SMILE = { smile: line('M43 41q7 7 14 0', INK, 2.800), open: o('M43 40h14q0 10-7 10t-7-10z', '#b5483d', 2.400), sad: line('M44 45q6-6 12 0', INK, 2.800), chew: oval(50, 43, 3.500, 3, '#b5483d', 2.200) };
    const features = (mood = 'smile', shut) => (shut ? line('M37 32q4 5 8 0M55 32q4 5 8 0', INK, 2.800) : dot(41, 31, 3.400, INK) + dot(59, 31, 3.400, INK) + dot(42.200, 29.800, 1.200, '#fff') + dot(60.200, 29.800, 1.200, '#fff')) + dot(33, 39, 4, '#f4a98a') + dot(67, 39, 4, '#f4a98a') + SMILE[mood];
    const ears = oval(26, 33, 5, 5, SKIN) + oval(74, 33, 5, 5, SKIN), skull = oval(50, 30, 25, 24, SKIN);
    const boyHair = o('M25 28Q22 4 50 4t25 24q-6-2-9-10-12 8-30 6-5 5-11 4z', HAIR);
    // Мальчик целиком. hands: куда тянутся руки. extra: что нарисовать поверх (вещь в руках)
    const boy = ({ mood, shut, hands = [[24, 72], [76, 72]], shirt = '#2bb3a3', extra = '', hair = boyHair, over = '', tall = 0 } = {}) => limb(`M43 ${82 + tall * .4}V${92 + tall}M57 ${82 + tall * .4}V${92 + tall}`, '#5b6b8c', 7) + at(o('M36 96q0-6 6-6h5v6zM64 96q0-6-6-6h-5v6z', '#f29a2e', 2.600), 0, tall)
        + o(`M33 62q1-9 11-9h12q10 0 11 9v${22 + tall * .4}H33z`, shirt) + ears + skull + hair + features(mood, shut) + over
        + limb(`M37 61L${hands[0].join(' ')}`, SKIN, 6) + limb(`M63 61L${hands[1].join(' ')}`, SKIN, 6) + extra;
    // Семья: голова и плечи
    const bust = (c, head) => o('M12 98q0-28 26-28h24q26 0 26 28z', c) + at(head, 2, 5, .96);
    const PEOPLE = {
        mama: () => o('M14 98Q8 8 50 8t36 90z', HAIR) + bust('#ef7d9c', skull + o('M25 30Q22 4 52 4q25 0 23 26-16-3-22-13-8 12-28 13z', HAIR) + features()),
        papa: () => bust('#4a90e2', ears + skull + o('M25 26Q23 4 50 4t25 22q-5-9-13-9H38q-8 0-13 9z', HAIR) + features() + o('M40 39q10-7 20 0-10 3-20 0z', HAIR, 2)),
        granny: () => o('M12 98Q6 4 50 4t38 94z', '#fffdf8') + at(skull + features() + `<g fill="none" stroke="${INK}" stroke-width="2.200"><circle cx="41" cy="31" r="8"/><circle cx="59" cy="31" r="8"/></g>` + o('M25 24Q50 6 75 24q-2 3-2 4-23-14-46 0 0-1-2-4z', '#f6d488', 2.600), 2, 8, .96) + line('M28 88q22 10 44 0', '#e0b04f', 3.500),
        grandpa: () => bust('#6b9a62', ears + skull + o('M25 34q0 34 25 36 25-2 25-36-6 8-14 4-11-5-22 0-8 4-14-4z', '#f3f1ec') + features() + o('M24 20Q25-2 50-2t26 22z', '#2b8c84') + o('M21 18h58v8H21z', '#ffc93c', 2.800)),
        sister: () => oval(16, 44, 9, 15, HAIR) + oval(84, 44, 9, 15, HAIR) + bust('#a678d6', ears + skull + o('M25 29Q22 4 50 4t25 25q-10-14-25-14T25 29z', HAIR) + features()) + dot(21, 32, 5, HUES.red) + dot(79, 32, 5, HUES.red),
        brother: () => bust('#58b368', ears + skull + features() + o('M24 23Q24 0 50 0t26 23z', HUES.red) + o('M48 19h36q4 7-2 7H48z', '#c9402f', 2.800))
    };

    /* ---------- Сценки. Первый кадр до нажатия, второй после. На карточках стоит второй ---------- */
    const box = o('M14 46h72v46H14z', '#e3b27a') + o('M8 34h84v14H8z', '#cf9758') + line('M50 48v44');
    const hold = (t, k) => ({ hands: [[30, 70], [70, 70]], extra: at(t, 50 - k * 50, 48, k) });
    const give = (t, k) => [at(boy({ mood: 'open', hands: [[24, 74], [84, 46]] }), -14, 14, .86) + at(t, 62, 2, .38), boy(hold(t, k))];
    const where = t => [box + mark(50, 28, 32), at(t, 21, -2, .58) + box];
    const big = (t, k) => [at(boy({ mood: 'open', hands: [[22, 74], [80, 52]] }), -14, 36, .62) + at(t, 36, 34 - (k - .6) * 60, k)];
    const ice = [[42, 46, -12], [58, 50, 14], [49, 62, 30]].map(([x, y, a]) => `<rect x="${x - 7}" y="${y - 7}" width="14" height="14" rx="3" fill="#fff" stroke="${INK}" stroke-width="2.200" transform="rotate(${a} ${x} ${y})"/>`).join('');
    const flake = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${[0, 60, 120].map(a => `<path d="M0-9V9" transform="rotate(${a})" stroke="#4d9dc6" stroke-width="3" stroke-linecap="round"/>`).join('')}</g>`;
    const yarn = oval(18, 78, 14, 14, '#ef7d9c') + line('M8 72q12-6 20 2M6 82q12-8 24 0', INK, 2.200);
    const sleeping = limb('M84 74q10 12-8 15H42', CAT, 8) + oval(54, 70, 34, 20, CAT) + line('M58 53l2 8M68 54l1 8M77 58l-1 7', STRIPE, 3) + catFace(30, 66, CAT, 'shut', .88) + line('M62 30h12L62 44h12', '#4a90e2', 4.500) + line('M82 12h9l-9 11h9', '#4a90e2', 3.800);
    const running = limb('M18 52Q2 46 4 30', CAT, 7) + limb('M28 64L12 80M36 66L24 86M62 64l14 16M68 58l18 12', CAT, 7) + oval(44, 56, 29, 15, CAT) + line('M34 43v9M44 42v9M54 43v9', STRIPE, 3) + catFace(74, 42, CAT, '', .74);
    const petting = at(cat(CAT, 'shut'), 0, 12, .86);
    const SCENES = {
        apple: {
            give: () => give(apple(), .44), eat: () => [boy({ mood: 'open', ...hold(apple(), .44) }), boy({ mood: 'chew', hands: [[24, 74], [70, 56]], extra: at(bitten(), 54, 30, .46) })],
            sweet: () => [at(bitten(), 6, 14, .84) + heart(14, 16, 1.600) + heart(90, 18, 1.300) + heart(92, 60, 1)], over: () => [core()],
            where: () => where(apple()), many: () => [at(apple(), 26, 2, .48) + at(apple(HUES.green), 2, 46, .48) + at(apple(HUES.yellow), 50, 46, .48) + at(apple(), 26, 50, .48)]
        },
        ball: {
            give: () => give(ball(), .46), throw: () => [boy({ hands: [[32, 44], [68, 44]], extra: at(ball(), 31, -12, .38) }).replace(/^/, '<g transform="translate(-6 16) scale(.86)">') + '</g>', at(boy({ mood: 'open', hands: [[22, 74], [84, 42]] }), -12, 24, .76) + at(ball(), 62, 0, .38) + line('M60 34l-5 6M70 42l-4 7', '#f29a2e', 4)],
            catch: () => [at(boy({ mood: 'open', hands: [[14, 32], [86, 32]] }), 11, 26, .74) + at(ball(), 33, -4, .34) , at(boy({ mood: 'open', hands: [[20, 10], [80, 10]], extra: at(ball(), 24, -32, .52) }), 11, 26, .74)],
            where: () => where(ball()), play: () => [at(boy(), -8, 42, .56) + at(boy({ shirt: '#f29a2e' }), 52, 42, .56) + at(ball(), 30, 0, .4)], big: () => big(ball(), .68)
        },
        cat: {
            sleep: () => [sleeping], play: () => [at(cat(), 20, 2, .84) + yarn + line('M30 86q16 8 26 2', '#ef7d9c', 3)],
            pet: () => [at(cat(), 0, 12, .86), petting + heart(14, 22, 1.500) + heart(84, 16, 1.200)], run: () => [running + line('M0 62h8M-2 72h8', '#c9b8a4', 4)],
            where: () => [box + mark(50, 28, 32), at(cat(), 21, -4, .6) + box], big: () => [at(cat(), -2, -2, 1.040)]
        },
        water: {
            give: () => give(glass(), .44), drink: () => [boy({ mood: 'open', ...hold(glass(), .44) }), boy({ mood: 'chew', shut: true, hands: [[24, 74], [72, 54]], extra: at(glass(50), 46, 26, .44, -40) })],
            cold: () => [glass(34, '#b9e5f7') + ice + flake(10, 24, 1.200) + flake(90, 30, 1.200) + flake(90, 72, .9)], hot: () => [at(cup(), 6, 22, .84) + line('M28 40q-7-8 0-15t0-15M46 40q-7-8 0-15t0-15M64 40q-7-8 0-15t0-15', '#a8988a', 4)],
            spill: () => [oval(40, 84, 38, 10, '#7cc8ee') + at(glass(88), 34, 32, .6, -84)], over: () => [glass(88)]
        },
        hat: {
            give: () => give(hat(), .46), on: () => [boy(hold(hat(), .46)), at(boy({ hands: [[22, 74], [78, 74]], over: at(hat(), 18, -25, .64) }), 9, 17, .82)],
            warm: () => [at(boy({ shut: true, over: at(hat(), 18, -25, .64) + o('M34 52h32v8H34zM56 58h9v16h-9z', HUES.red, 2.800) }), 9, 17, .82) + flake(8, 26, 1.200) + flake(94, 40, 1.200) + flake(6, 62)],
            small: () => [at(boy({ mood: 'sad', over: at(hat(), 37, -14, .26) }), 7, 14, .86)], big: () => [at(boy({ mood: 'open', over: at(hat(), 3, -32, .94) }), 11, 24, .76)], where: () => where(hat())
        },
        book: {
            give: () => give(book(), .44), open: () => [at(book(), 8, 6, .86), openBook()], read: () => [boy({ hands: [[34, 76], [66, 76]], extra: at(openBook(), 24, 48, .52) })],
            good: () => [boy({ mood: 'open', hands: [[34, 76], [66, 76]], extra: at(openBook(), 24, 50, .52) }) + [[12, 16], [90, 14], [92, 48]].map(([x, y]) => `<g transform="translate(${x} ${y})">${o('M0-9l2.700 6 6.500.700-4.800 4.400 1.300 6.400L0 5.200-5.700 8.500l1.300-6.400L-9.200-2.300l6.500-.700z', '#ffc93c', 2.400)}</g>`).join('')],
            close: () => [openBook(), at(book(), 8, 6, .86)], where: () => where(book())
        }
    };
    const svg = (inner, viewBox = '-4 -4 108 108') => `<svg viewBox="${viewBox}" aria-hidden="true">${inner}</svg>`;
    const scene = (t, i) => SCENES[t.id][t.scenes[i].id]();
    // На карточке: просьба и вопрос узнаются по первому кадру, остальное по последнему
    const sceneArt = (t, i) => scene(t, i).at(['give', 'where'].includes(t.scenes[i].id) ? 0 : -1);
    const person = i => PEOPLE[window.Kids.FAMILY[i].id]();
    // Кого просят и о чём
    const talk = (t, i, who) => svg(at(person(who), 0, 18, .8) + at(sceneArt(t, i), 92, 0), '-4 -4 200 108');
    // Три роста у линейки: у старших длиннее ноги и туловище, а голова почти та же
    const SHIRTS = ['#f29a2e', '#2bb3a3', '#4a90e2'];
    const TALL = [0, 28, 58], grown = (i, wave) => { const t = TALL[i]; return svg(boy({ shirt: SHIRTS[i], tall: t, mood: wave ? 'open' : 'smile', hands: [[24 + t * .05, 74 + t * .2], wave ? [84, 42] : [76 - t * .05, 74 + t * .2]] }), `14 2 72 ${96 + t}`); };
    const face = i => svg(boy({ shirt: SHIRTS[i] }), '16 0 68 66');
    return { svg, scene, sceneArt, person, talk, thing, grown, face, kitten: mood => svg(kitten(mood), '6 -2 88 102'), HUES };
})();
