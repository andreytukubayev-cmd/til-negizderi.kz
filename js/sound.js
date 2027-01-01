// Весь звук сайта идёт через один Web Audio: его достаточно открыть одним касанием.
// Обычному проигрывателю <audio> строгие браузеры (Brave на телефоне) требуют касание на каждую фразу.
window.Sound = (() => {
    let ctx = null, waiting = null;
    function context() {
        if (ctx) return ctx;
        // На iPhone голос слышен и с выключенным звонком
        try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* не важно */ }
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        ctx.addEventListener('statechange', () => {
            if (ctx.state !== 'running' || !waiting) return;
            const fn = waiting;
            waiting = null;
            fn();
        });
        return ctx;
    }
    // Слушаем касания всё время: после звонка или сна телефона звук закрывается снова
    function open() {
        try { if (context().state !== 'running') ctx.resume().catch(() => {}); } catch (e) { /* без звука */ }
    }
    for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(type, open, { capture: true, passive: true });

    // Ждёт открытия недолго: без касания браузер его не завершит
    async function ready() {
        if (context().state !== 'running') await Promise.race([ctx.resume().catch(() => {}), new Promise(r => setTimeout(r, 400))]);
        if (ctx.state !== 'running') throw new DOMException('Браузер ждёт касания', 'NotAllowedError');
    }
    const decode = async blob => {
        const data = await blob.arrayBuffer();
        return new Promise((ok, no) => context().decodeAudioData(data, ok, no));   // старый Safari не отдаёт Promise
    };

    // Медленная речь без понижения голоса: куски звука раздвигаются и склеиваются там, где волна совпадает
    function stretch(input, sampleRate, rate) {
        const size = Math.round(sampleRate * 0.04) & ~1, hop = size / 2, reach = Math.round(sampleRate * 0.008);
        const out = new Float32Array(Math.ceil(input.length / rate) + size), last = input.length - size - 1;
        let from = 0;
        for (let to = 0, n = 0; to + size < out.length; to += hop, n++) {
            const goal = Math.round(n * hop * rate);
            if (goal > last) break;
            let best = goal;
            if (n) {
                let top = -Infinity;
                for (let at = Math.max(0, goal - reach); at <= Math.min(last, goal + reach); at += 4) {
                    let sum = 0;
                    for (let i = 0; i < hop; i += 8) sum += input[at + i] * (input[from + hop + i] || 0);
                    if (sum > top) { top = sum; best = at; }
                }
            }
            for (let i = 0; i < size; i++) out[to + i] += input[best + i] * (n || i >= hop ? 0.5 - 0.5 * Math.cos(2 * Math.PI * i / size) : 1);
            from = best;
        }
        return out;
    }

    // Возвращает проигрыватель: время в нём считается по исходной записи, по нему движутся губы
    async function play(blob, { rate = 1, onEnd, alive = () => true } = {}) {
        await ready();
        let buffer = await decode(blob);
        if (!alive()) return null;
        const duration = buffer.duration;
        if (rate !== 1) {
            const slow = stretch(buffer.getChannelData(0), buffer.sampleRate, rate);
            buffer = ctx.createBuffer(1, slow.length, buffer.sampleRate);
            buffer.getChannelData(0).set(slow);
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        let paused = false;
        const began = ctx.currentTime + 0.02, late = ctx.outputLatency || ctx.baseLatency || 0;   // в наушниках Bluetooth звук запаздывает
        source.onended = () => { if (!paused) { paused = true; onEnd?.(); } };
        source.start(began);
        return {
            duration, playbackRate: rate,
            get paused() { return paused; },
            get currentTime() { return Math.min(duration, Math.max(0, (ctx.currentTime - began - late) * rate)); },
            stop() { if (!paused) { paused = true; source.stop(); } }
        };
    }

    // Щелчок колеса: короткий файл раскодирован один раз
    let click = null;
    function tick(volume) {
        if (!ctx || ctx.state !== 'running') return;
        click ||= fetch('short-click.mp3').then(r => r.blob()).then(decode).catch(() => { click = null; });
        click.then(buffer => {
            if (!buffer) return;
            const source = ctx.createBufferSource(), gain = ctx.createGain();
            source.buffer = buffer;
            gain.gain.value = volume;
            source.connect(gain).connect(ctx.destination);
            source.start();
        });
    }
    return { loading: 0, context, play, tick, stretch, onOpen(fn) { waiting = fn; } };
})();
