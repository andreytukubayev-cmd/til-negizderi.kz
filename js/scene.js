// «Сцена»: диалог, собранный на аппарате, разыгрывают два персонажа.
// Один ближе к камере, другой дальше; фокус переходит к тому, кто говорит.

window.Scene = (() => {
    const CAST = {
        // [ближний персонаж спрашивает и реагирует, дальний отвечает]
        stud: [{ hair: 'short', hairColor: '#3a2a24', skin: '#d9a279', wear: 'hoodie', color: '#2c6e7f' }, { hair: 'long', hairColor: '#6b3d24', skin: '#e3b08b', wear: 'blouse', color: '#b5533c' }],
        prof: [{ hair: 'short', hairColor: '#3a2f2a', skin: '#d8a47f', wear: 'suit', color: '#3b4a63', glasses: true }, { hair: 'bun', hairColor: '#5a3322', skin: '#e5b693', wear: 'suit', color: '#7a3550' }],
        spec: [{ hair: 'short', hairColor: '#4a4a4c', skin: '#d39c76', wear: 'hoodie', color: '#5b5f45' }, { hair: 'bun', hairColor: '#4a2c20', skin: '#e2ae89', wear: 'suit', color: '#1f3558', glasses: true }]
    };

    // Фон всегда вне фокуса, поэтому ему хватает крупных форм и огней
    const PLACES = {
        food: { sky: ['#3a2416', '#120b08'], shapes: '<rect x="0" y="560" width="1600" height="340" fill="#5b3820"/><rect x="0" y="540" width="1600" height="26" fill="#c98b4a"/><g fill="#ffcf87"><circle cx="220" cy="150" r="58"/><circle cx="640" cy="120" r="50"/><circle cx="1060" cy="150" r="58"/><circle cx="1440" cy="120" r="50"/></g><g fill="#a8572e"><rect x="120" y="400" width="210" height="140"/><rect x="560" y="430" width="160" height="110"/><rect x="1180" y="390" width="260" height="150"/></g>' },
        road: { sky: ['#15243f', '#070b14'], shapes: '<rect y="600" width="1600" height="300" fill="#161b25"/><g fill="#22324f"><rect x="60" y="180" width="260" height="430"/><rect x="380" y="90" width="210" height="520"/><rect x="980" y="140" width="280" height="470"/><rect x="1320" y="230" width="240" height="380"/></g><g fill="#ffd27a"><circle cx="160" cy="300" r="26"/><circle cx="460" cy="220" r="26"/><circle cx="1090" cy="290" r="30"/><circle cx="1450" cy="350" r="26"/></g><g fill="#ff6a55"><circle cx="720" cy="610" r="34"/><circle cx="830" cy="610" r="34"/></g><circle cx="1260" cy="620" r="44" fill="#d9f3ff"/>' },
        campus: { sky: ['#2c4a52', '#0e1a1f'], shapes: '<rect y="620" width="1600" height="280" fill="#2a2420"/><g fill="#9fd4d8"><rect x="90" y="110" width="300" height="400"/><rect x="470" y="110" width="300" height="400"/><rect x="850" y="110" width="300" height="400"/><rect x="1230" y="110" width="300" height="400"/></g><g fill="#c98f52"><rect x="60" y="560" width="520" height="70"/><rect x="1000" y="560" width="520" height="70"/></g><circle cx="690" cy="470" r="70" fill="#e4b95c"/>' },
        classroom: { sky: ['#3b4038', '#151813'], shapes: '<rect x="280" y="110" width="960" height="400" fill="#1f5a44" stroke="#a9783f" stroke-width="26"/><g stroke="#dff3e6" stroke-width="16" opacity=".7"><path d="M360 210H760M360 290H900M360 370H640"/></g><rect y="620" width="1600" height="280" fill="#5a3f26"/><g fill="#8a623a"><rect x="60" y="580" width="420" height="80"/><rect x="1080" y="580" width="460" height="80"/></g><circle cx="1420" cy="190" r="80" fill="#ffe6b0"/>' },
        office: { sky: ['#26313d', '#0c1116'], shapes: '<g fill="#7fb4d6"><rect x="120" y="90" width="330" height="420"/><rect x="500" y="90" width="330" height="420"/></g><g fill="#6b4b31"><rect x="980" y="90" width="520" height="480"/></g><g fill="#c7a25a"><rect x="1010" y="130" width="60" height="180"/><rect x="1090" y="130" width="44" height="180"/><rect x="1240" y="130" width="80" height="180"/></g><g fill="#a44a3f"><rect x="1150" y="130" width="60" height="180"/><rect x="1020" y="360" width="90" height="170"/></g><rect y="610" width="1600" height="290" fill="#3c2c20"/><circle cx="890" cy="540" r="66" fill="#ffd98c"/>' }
    };
    function placeOf(theme) {
        if (/stolovaya/.test(theme)) return 'food';
        if (/transport|aeroport|vyhodnye|policia|subbotnik/.test(theme)) return 'road';
        return { prof: 'classroom', spec: 'office' }[theme.split('_')[0]] || 'campus';
    }

    // Персонаж нарисован в три четверти и смотрит вправо; дальнего отражаем
    function person(p, key) {
        const id = `p${key}`;
        const back = {
            long: '<path d="M196 208C178 60 430 40 440 214C446 330 470 420 452 520L190 520C166 420 200 320 196 208Z"/>',
            bun: '<circle cx="236" cy="92" r="56"/><path d="M198 220C186 90 410 70 428 210L420 270L206 300Z"/>',
            short: '<path d="M198 236C176 84 424 62 434 214L424 250L214 290Z"/>'
        }[p.hair];
        const front = {
            long: '<path d="M206 300C180 130 270 60 356 74C436 88 452 170 440 262C432 200 408 170 366 148C320 186 262 200 240 250C232 300 234 360 226 420C206 390 208 340 206 300Z"/>',
            bun: '<path d="M208 276C182 126 284 62 360 78C432 94 446 168 434 236C420 176 372 152 320 158C274 164 240 196 232 280Z"/>',
            short: '<path d="M210 276C186 120 300 66 384 96C436 112 444 170 432 222C424 186 408 172 392 168C350 184 290 166 258 176C240 190 238 226 236 276Z"/>'
        }[p.hair];
        const wear = {
            hoodie: '<path d="M222 470C250 540 390 540 412 468L436 500C400 590 236 590 196 502Z" fill="#0004"/><path d="M282 560V690M362 556V680" stroke="#fff9" stroke-width="7" stroke-linecap="round"/>',
            blouse: '<path d="M244 462L322 600L398 462L420 482L326 660L222 486Z" fill="#fff3"/>',
            suit: '<path d="M250 458L326 640L396 458Z" fill="#eef1f5"/><path d="M312 520h28l12 100-26 34-26-34z" fill="#00000073"/><path d="M240 462L204 520L270 560L322 740L214 900H150Z M402 462L444 520L384 560L330 740L440 900H520Z" fill="#0003"/>'
        }[p.wear];
        return `<svg viewBox="0 0 640 900" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
            <defs>
                <linearGradient id="${id}s" x1="0" x2="1"><stop offset="0" stop-color="#0007"/><stop offset=".5" stop-color="#0000"/><stop offset="1" stop-color="#ffe2b82e"/></linearGradient>
                <clipPath id="${id}c"><path d="M226 210C226 120 420 104 428 214C434 262 436 300 426 340C414 396 372 440 334 440C282 440 232 380 226 300Z"/></clipPath>
            </defs>
            <g fill="${p.hairColor}">${back}</g>
            <path d="M262 380H388V480C388 520 262 520 262 480Z" fill="${p.skin}"/><path d="M262 400C290 450 350 462 388 420V450C350 500 290 490 262 450Z" fill="#0003"/>
            <path d="M40 900C40 620 130 520 250 462C290 530 370 530 400 462C520 520 600 620 600 900Z" fill="${p.color}"/>
            ${wear}
            <path d="M40 900C40 620 130 520 250 462C290 530 370 530 400 462C520 520 600 620 600 900Z" fill="url(#${id}s)"/>
            <path d="M232 258C208 244 200 276 212 306C220 328 236 330 240 318Z" fill="${p.skin}"/><path d="M226 274C216 276 218 298 230 306" stroke="#0004" stroke-width="5" fill="none"/>
            <path d="M226 210C226 120 420 104 428 214C434 262 436 300 426 340C414 396 372 440 334 440C282 440 232 380 226 300Z" fill="${p.skin}"/>
            <g clip-path="url(#${id}c)"><rect x="200" y="90" width="250" height="360" fill="url(#${id}s)"/><ellipse cx="300" cy="338" rx="30" ry="18" fill="#c0392b" opacity=".16"/><ellipse cx="410" cy="334" rx="20" ry="16" fill="#c0392b" opacity=".16"/></g>
            <g class="eyes"><ellipse cx="316" cy="268" rx="19" ry="11" fill="#fff"/><ellipse cx="396" cy="266" rx="15" ry="11" fill="#fff"/><circle cx="322" cy="268" r="9" fill="#20130d"/><circle cx="400" cy="266" r="9" fill="#20130d"/><circle cx="325" cy="264" r="3" fill="#fff"/><circle cx="403" cy="262" r="3" fill="#fff"/><path d="M295 264C304 252 328 252 337 264M380 262C388 251 406 252 412 262" stroke="#20130d" stroke-width="5" fill="none" stroke-linecap="round"/></g>
            <g class="brows" stroke="${p.hairColor}" stroke-width="9" stroke-linecap="round" fill="none"><path d="M290 240C304 230 326 230 340 238"/><path d="M378 236C390 228 406 229 416 237"/></g>
            <path d="M366 270C372 296 382 312 376 320C370 328 356 326 350 322" stroke="#0005" stroke-width="5" fill="none" stroke-linecap="round"/>
            <g class="mouth"><path class="lips" d="M328 372C348 380 376 380 392 370" stroke="#7c2f27" stroke-width="7" fill="none" stroke-linecap="round"/><ellipse class="open" cx="361" cy="377" rx="25" ry="15" fill="#4a1512"/></g>
            ${p.glasses ? '<g fill="#cfe8ff22" stroke="#15181c" stroke-width="6"><rect x="284" y="244" width="66" height="48" rx="16"/><rect x="368" y="243" width="56" height="48" rx="16"/><path d="M350 262H368M284 260L232 254" fill="none"/></g>' : ''}
            <g fill="${p.hairColor}">${front}</g>
        </svg>`;
    }

    let root = null, lines = [], at = -1, timer = 0, subtitles = localStorage.getItem('tn_scene_ru') !== '0', lastFocus = null;
    const $ = s => root.querySelector(s);

    function build() {
        root = document.createElement('div');
        root.id = 'scene';
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-modal', 'true');
        root.setAttribute('aria-label', 'Сцена: диалог двух персонажей');
        root.innerHTML = `<div class="sc-frame" data-act="skip"><div class="sc-bg"></div><div class="sc-far"></div><div class="sc-near"></div><div class="sc-grain"></div></div>
            <div class="sc-sub" aria-live="polite"><b lang="kk"></b><span></span></div>
            <button type="button" class="sc-close" data-act="close" aria-label="Закрыть сцену">✕</button>
            <div class="sc-keys device-keys"><button type="button" class="lamp" data-act="ru"><span>Перевод</span></button><button type="button" data-act="again"><span>Ещё раз</span></button><button type="button" class="primary" data-act="next"><span>Другой диалог</span></button></div>`;
        document.body.appendChild(root);
        root.addEventListener('click', e => {
            const act = e.target.closest('[data-act]')?.dataset.act;
            if (act === 'close') close();
            if (act === 'skip') step(at + 1);
            if (act === 'again') step(0);
            if (act === 'next') { lines = window.nextDialog(); step(0); }
            if (act === 'ru') {
                subtitles = !subtitles;
                localStorage.setItem('tn_scene_ru', subtitles ? '1' : '0');
                showSubtitles();
            }
        });
        root.addEventListener('keydown', e => {
            if (e.key === 'Escape') return close();
            if (e.key !== 'Tab') return;
            // Фокус клавиатуры не уходит под сцену
            const b = [...root.querySelectorAll('button')], i = b.indexOf(document.activeElement);
            e.preventDefault();
            b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus();
        });
    }

    function showSubtitles() {
        $('[data-act=ru]').classList.toggle('lit', subtitles);
        $('[data-act=ru]').setAttribute('aria-pressed', subtitles);
        $('.sc-sub span').hidden = !subtitles;
    }

    function step(n) {
        clearTimeout(timer);
        window.Learn.hush();
        if (n >= lines.length) {
            root.dataset.talk = '';
            at = lines.length;
            return;
        }
        at = n;
        const { kk, ru } = lines[n], who = n === 1 ? 'far' : 'near';
        root.dataset.focus = who;
        root.dataset.talk = '';
        $('.sc-sub b').textContent = kk;
        $('.sc-sub span').textContent = ru;
        // Сначала камера переводит фокус, потом персонаж начинает говорить
        timer = setTimeout(() => {
            root.dataset.talk = who;
            const time = Math.max(1900, kk.length * 95);
            const done = () => {
                if (at !== n || root.hidden) return;
                root.dataset.talk = '';
                clearTimeout(timer);
                timer = setTimeout(() => step(n + 1), 900);
            };
            if (!window.Learn.say(kk, { voice: n === 1 ? 'f' : 'm', onEnd: done })) timer = setTimeout(done, time);
            else timer = setTimeout(done, time * 3);   // если голос не сообщит об окончании
        }, 750);
    }

    function open(theme, dialog) {
        if (!root) build();
        lastFocus = document.activeElement;
        const [near, far] = CAST[theme.split('_')[0]] || CAST.stud;
        const place = PLACES[placeOf(theme)];
        $('.sc-bg').innerHTML = `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="scSky" x2="0" y2="1"><stop stop-color="${place.sky[0]}"/><stop offset="1" stop-color="${place.sky[1]}"/></linearGradient></defs><rect width="1600" height="900" fill="url(#scSky)"/>${place.shapes}</svg>`;
        $('.sc-near').innerHTML = person(near, 'n');
        $('.sc-far').innerHTML = person(far, 'f');
        lines = dialog;
        root.hidden = false;
        showSubtitles();
        $('[data-act=next]').focus();
        step(0);
    }

    function close() {
        clearTimeout(timer);
        window.Learn.hush();
        root.hidden = true;
        lastFocus?.focus();
    }
    return { open };
})();
