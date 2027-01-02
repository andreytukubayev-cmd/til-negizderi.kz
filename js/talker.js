// Говорящий персонаж: подбирает кадры ролика под голос.
// Для каждой фразы известна громкость 24 раза в секунду (audio/levels.json), для каждого кадра ролика
// известно, насколько открыт рот (scene/<имя>/clip.json). Движок ищет самую плавную дорогу по кадрам,
// на которой рот открыт там, где звучит слово, и закрыт там, где пауза: где надо, ролик идёт быстрее,
// медленнее, назад или переходит на похожее место. Новый персонаж готовится программой tools/talker/clip.py.
const TalkerCore = (() => {
    const FPS = 24;

    // Насколько должен быть открыт рот в каждый момент: сглаженная громкость, в паузах ноль
    function mouth(levels) {
        const v = [...levels].map(c => c / 9), quiet = new Uint8Array(v.length);
        for (let i = 0; i < v.length;) {
            let j = i;
            while (j < v.length && v[j] < 0.15) j++;
            if (j - i >= 3) quiet.fill(1, i, j);
            i = Math.max(j, i + 1);
        }
        return v.map((x, i) => quiet[i] ? 0 : ((v[i - 1] ?? 0) + 2 * x + (v[i + 1] ?? 0)) / 4);
    }

    // Если записи голоса нет, ритм берём из букв: гласные открывают рот, губные закрывают
    function guess(text, seconds) {
        const marks = [...String(text).toLowerCase()].map(c => /[аәоөұүуыіеэяюёи]/.test(c) ? 8 : /[мпб]/.test(c) ? 1 : /[.,!?;:–—]/.test(c) ? 0 : /\s/.test(c) ? 2 : 3);
        const count = Math.max(2, Math.round(seconds * FPS));
        return Array.from({ length: count }, (_, i) => marks[Math.floor(i / count * marks.length)] ?? 0).join('');
    }

    const cache = new WeakMap();
    function steps(clip) {
        if (cache.has(clip)) return cache.get(clip);
        const { count, next, apart } = clip, part = [0];
        for (let i = 1; i < count; i++) part[i] = i > 1 && next[i - 1] === i ? part[i - 1] : i;
        // Цена перехода с кадра на кадр: дешевле всего обычный ход ролика
        const cost = Array.from({ length: count }, (_, a) => Float32Array.from({ length: count }, (_, b) => {
            const jump = 0.1 + apart[a][b] / 400;
            if (part[a] !== part[b]) return jump;
            return Math.min(jump, { 1: 0, 2: 0.015, 0: 0.03, '-1': 0.03, '-2': 0.05, 3: 0.05 }[b - a] ?? 9);
        }));
        cache.set(clip, cost);
        return cost;
    }

    // Номер кадра на каждую 1/24 секунды. Фраза начинается и кончается кадром молчания
    function plan(levels, clip) {
        const want = mouth(levels), cost = steps(clip), n = clip.count, back = [];
        let sum = new Float32Array(n).fill(1e6);
        sum[0] = 0;
        want.forEach((w, t) => {
            const now = new Float32Array(n), from = new Uint8Array(n);
            for (let b = 0; b < n; b++) {
                let best = Infinity;
                for (let a = 0; a < n; a++) if (sum[a] + cost[a][b] < best) { best = sum[a] + cost[a][b]; from[b] = a; }
                const miss = clip.open[b] - w;
                now[b] = best + miss * miss * (w === 0 ? 3 : 1);
            }
            sum = now;
            back[t] = from;
        });
        const path = [];
        for (let t = want.length - 1, at = 0; t >= 0; t--) { path[t] = at; at = back[t][at]; }
        return path;
    }
    // Громкость записи так же, как её меряет tools/talker/levels.py
    function measure(samples, rate) {
        const step = Math.floor(rate / FPS), rms = [];
        for (let i = 0; i < samples.length; i += step) {
            let sum = 0;
            for (let j = i; j < Math.min(i + step, samples.length); j++) sum += samples[j] ** 2;
            rms.push(Math.sqrt(sum / step));
        }
        const top = [...rms].sort((a, b) => a - b)[Math.floor(rms.length * 0.92)] || 1e-5;
        return rms.map(v => v / top < 0.05 ? 0 : Math.min(9, Math.max(1, Math.round(9 * (v / top) ** 0.7)))).join('');
    }
    return { FPS, mouth, guess, plan, measure };
})();

if (typeof module !== 'undefined') module.exports = TalkerCore;
else window.Talker = (() => {
    const { FPS, guess, plan } = TalkerCore;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    let levels = {};
    fetch(window.LEVELS || 'audio/levels.json', { priority: 'low' }).then(r => r.json()).then(l => { levels = l; }).catch(e => console.warn('Громкость фраз не загружена:', e));

    const VERTEX = 'attribute vec2 p; varying vec2 v; void main() { v = vec2(p.x + 1., 1. - p.y) / 2.; gl_Position = vec4(p, 0, 1); }';
    // Сдвигает и наклоняет голову, плечи остаются на месте; два кадра на стыке смешиваются
    const FRAGMENT = `precision highp float; varying vec2 v; uniform sampler2D a, b; uniform float fade; uniform vec3 moveA, moveB; uniform vec2 midA, midB, neck;
        vec2 from(vec2 p, vec3 m, vec2 c) {
            vec2 q = p - c - m.xy; float s = sin(m.z), k = cos(m.z);
            return mix(p, c + vec2(k * q.x + s * q.y, k * q.y - s * q.x), 1. - smoothstep(neck.x, neck.y, p.y));
        }
        void main() { gl_FragColor = mix(texture2D(a, from(v, moveA, midA)), texture2D(b, from(v, moveB, midB)), fade); }`;

    // Кадры общие для всех экранов с этим персонажем. Первый отдельно, остальные двумя пачками, и уступают дорогу голосу.
    // Пачки делает tools/talker/pack.py; при новых кадрах поднимите номер
    const PACK = 1;
    const pictures = new Map(), queue = [];
    let active = 0;
    function pump() {
        if (window.Sound?.loading > 0) return setTimeout(pump, 120);
        while (active < 1 && queue.length) {
            active++;
            queue.shift()().finally(() => { active--; pump(); });
        }
    }
    async function decode(url) {
        const img = new Image();
        img.src = url;
        await img.decode();
        return img;
    }
    // Пачка: число кадров, затем номер и длина каждого, затем сами картинки подряд
    async function unpack(url) {
        const r = await fetch(url, { priority: 'low' });
        if (!r.ok) throw new Error(`${url}: ${r.status}`);
        const data = await r.arrayBuffer(), view = new DataView(data), count = view.getUint16(0, true), frames = new Map();
        for (let k = 0, at = 2 + count * 6; k < count; k++) {
            const i = view.getUint16(2 + k * 6, true), size = view.getUint32(4 + k * 6, true);
            const link = URL.createObjectURL(new Blob([new Uint8Array(data, at, size)], { type: 'image/webp' }));
            try { frames.set(i, await decode(link)); } finally { URL.revokeObjectURL(link); }
            at += size;
        }
        return frames;
    }
    function fetchPicture(url, urgent) {
        if (!pictures.has(url)) pictures.set(url, new Promise((ok, no) => {
            const job = async () => {
                try { ok(await (urgent ? decode(url) : unpack(url))); } catch (e) { pictures.delete(url); no(e); }
            };
            if (urgent) job(); else { queue.push(job); if (queue.length === 1) pump(); }
        }));
        return pictures.get(url);
    }

    const small = () => Math.min(window.innerWidth, window.innerHeight) < 720;
    function create(name) {
        const canvas = Object.assign(document.createElement('canvas'), { className: 'face on', ...(small() ? { width: 400, height: 400 } : { width: 640, height: 640 }) });
        let clip = null, gl = null, set = null, images = [], slots = [], use = 0, loading = null, first = null;
        let path = null, clock = null, alive = false, raf = 0, before = 0;
        let now = 0, old = 0, fade = 1, energy = 0, seen = [0, 0, 0];

        function start() {
            gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
            if (!gl) throw new Error('нет WebGL');
            const program = gl.createProgram();
            for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
                const shader = gl.createShader(type);
                gl.shaderSource(shader, text);
                gl.compileShader(shader);
                gl.attachShader(program, shader);
            }
            gl.linkProgram(program);
            gl.useProgram(program);
            gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
            const spot = gl.getAttribLocation(program, 'p');
            gl.enableVertexAttribArray(spot);
            gl.vertexAttribPointer(spot, 2, gl.FLOAT, false, 0, 0);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
            set = key => gl.getUniformLocation(program, key);
            gl.uniform1i(set('b'), 1);
            gl.uniform2f(set('neck'), clip.neck[0] / clip.size, clip.neck[1] / clip.size);
        }
        // На телефоне окно маленькое: берём уменьшенные кадры, они легче для связи и памяти
        const folder = () => `scene/${name}/${small() ? 's/' : ''}`;
        // В видеопамяти только последние кадры: все сразу занимают десятки мегабайт, и слабый телефон рисует вместо страницы цветной шум
        const SLOTS = 8;
        function texture(i) {
            let slot = slots.find(s => s.frame === i);
            if (!slot) {
                if (slots.length < SLOTS) slots.push(slot = { texture: gl.createTexture() });
                else slot = slots.reduce((a, b) => a.used < b.used ? a : b);
                slot.frame = i;
                upload(slot.texture, images[i]);
            }
            slot.used = ++use;
            return slot.texture;
        }
        function upload(texture, img) {
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
        }
        function load() {
            return loading ||= (async () => {
                await (first = (async () => {
                    clip ||= await fetch(`scene/${name}/clip.json`).then(r => r.json());
                    start();
                    images[0] = await fetchPicture(`${folder()}00.webp`, true);
                    draw();
                })());
                // Сначала редкие кадры по всему ролику: с ними рот уже двигается, пока грузятся остальные
                await Promise.all(['a', 'b'].map(async part => {
                    for (const [i, img] of await fetchPicture(`${folder()}${part}.bin?${PACK}`)) images[i] = img;
                }));
            })().catch(e => { loading = null; console.warn('Персонаж не загружен:', e); });
        }
        canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); images = []; slots = []; now = old = 0; });
        canvas.addEventListener('webglcontextrestored', () => { loading = null; load(); });

        function draw() {
            if (!images[now]) return;
            const side = clip.size, shown = [images[old] ? old : now, now], ready = shown.map(texture);
            for (const [unit, n, move, mid] of [[gl.TEXTURE0, 0, 'moveA', 'midA'], [gl.TEXTURE1, 1, 'moveB', 'midB']]) {
                const [x, y, turn] = clip.head[shown[n]];
                gl.activeTexture(unit);
                gl.bindTexture(gl.TEXTURE_2D, ready[n]);
                gl.uniform3f(set(move), (seen[0] - x) / side, (seen[1] - y) / side, seen[2] - turn);
                gl.uniform2f(set(mid), 0.5 + x / side, (clip.face + y) / side);
            }
            gl.uniform1f(set('fade'), fade);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        // Если кадр ещё не загружен, берём загруженный с похоже открытым ртом
        function have(i) {
            if (images[i]) return i;
            let best = 0;
            for (let k = 0; k < clip.count; k++) if (images[k] && Math.abs(clip.open[k] - clip.open[i]) < Math.abs(clip.open[best] - clip.open[i])) best = k;
            return best;
        }
        function tick(time) {
            raf = 0;
            if (!clip || !images[0]) { if (alive) wake(); return; }
            const passed = Math.min(0.1, (time - before) / 1000);
            before = time;
            // Губы чуть опережают звук, как у живого человека
            const at = path && clock ? Math.floor((clock() + 0.04) * FPS) : 0;
            const next = have(path && clock ? path[Math.min(Math.max(at, 0), path.length - 1)] : 0);
            if (next !== now && images[next]) {
                const near = Math.abs(next - now) <= 3 && now && next;
                old = near ? next : now;
                fade = near ? 1 : 0;
                now = next;
                canvas.dataset.frame = now;
            }
            fade = Math.min(1, fade + passed / 0.09);
            energy += ((path ? 1 : 0.3) - energy) * Math.min(1, passed * 4);
            // Голова плавно догоняет своё место в ролике и слегка покачивается
            const s = time / 1000, sway = alive ? energy : 0;
            const goal = [Math.sin(s * 1.3) * 4 + Math.sin(s * 2.9) * 2, Math.sin(s * 1.9 + 1) * 3, Math.sin(s * 1.1 + 2) * 0.014].map((v, i) => v * sway + clip.head[now][i]);
            seen = seen.map((v, i) => v + (goal[i] - v) * Math.min(1, passed * 9));
            draw();
            if (alive || fade < 1) wake();
        }
        function wake() { raf = raf || requestAnimationFrame(tick); }

        return {
            canvas, load,
            // Первого кадра достаточно, чтобы начать говорить
            ready() { load(); return first || loading; },
            // Пока идёт диалог, персонаж слегка движется, даже когда слушает
            live(on) { alive = on && !calm.matches; if (!alive) path = null; wake(); },
            // sound: имя записи голоса и проигрыватель; без записи ритм берётся из текста
            async speak(text, seconds, sound) {
                if (calm.matches) return;
                if (!images[0]) { load(); await (first || loading); }
                if (!clip) return;
                const began = performance.now();
                let base = null;
                path = plan((sound && (sound.levels || levels[sound.name])) || guess(text, sound?.player.duration || seconds), clip);
                clock = !sound ? () => (performance.now() - began) / 1000 : () => {
                    // Проигрыватель сообщает время рывками, между ними считаем сами
                    const { currentTime: t, paused, playbackRate } = sound.player, here = performance.now() / 1000;
                    if (paused || !t) { base = null; return t; }
                    const count = base === null ? t : (here - base) * playbackRate;
                    if (base === null || Math.abs(count - t) > 0.07) base = here - t / playbackRate;
                    return (here - base) * playbackRate;
                };
                wake();
            },
            hush() { path = clock = null; wake(); },
        };
    }
    async function measure(blob) {
        try {
            const sound = await new OfflineAudioContext(1, 1, 12000).decodeAudioData(await blob.arrayBuffer());
            return TalkerCore.measure(sound.getChannelData(0), sound.sampleRate);
        } catch (e) { return null; }
    }
    return { create, measure };
})();
