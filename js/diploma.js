// Грамота за пройденный день: рисуется в браузере, сохраняется картинкой и никуда не отправляется
window.Diploma = (() => {
    const COLORS = ['#ff6b5e', '#ffb52e', '#5ccf72', '#22c3d1', '#4f8df7', '#c184ff'], FONT = "'Segoe UI', system-ui, 'Noto Sans', sans-serif";
    // Колесо Луллия вместо печати
    function wheel(x, c, cy, r) {
        [1, .7, .42].forEach((k, n) => COLORS.forEach((_, i) => {
            x.beginPath(); x.moveTo(c, cy);
            x.arc(c, cy, r * k, (i + n * .5) * Math.PI / 3, (i + 1 + n * .5) * Math.PI / 3);
            x.closePath(); x.fillStyle = COLORS[(i + n * 2) % 6]; x.fill(); x.strokeStyle = '#14202a'; x.lineWidth = 3; x.stroke();
        }));
        x.beginPath(); x.arc(c, cy, r * .14, 0, 7); x.fillStyle = '#ffcf33'; x.fill(); x.stroke();
    }
    function draw(canvas, { name, places, right, date, sample }) {
        const W = canvas.width = 1600, H = canvas.height = 1130, x = canvas.getContext('2d');
        x.fillStyle = '#fffaf0'; x.fillRect(0, 0, W, H);
        x.strokeStyle = '#14202a'; x.lineWidth = 10; x.strokeRect(34, 34, W - 68, H - 68);
        x.strokeStyle = '#ffb52e'; x.lineWidth = 6; x.strokeRect(52, 52, W - 104, H - 104);
        wheel(x, W - 250, 250, 150);
        const text = (t, px, py, size, color = '#14202a', bold = true, max = W) => {
            do x.font = `${bold ? 700 : 400} ${size}px ${FONT}`; while (x.measureText(t).width > max && (size -= 2) > 16);
            x.fillStyle = color; x.fillText(t, px, py);
        };
        text('Тіл негіздері', 120, 160, 38, '#cb3b25');
        text('Грамота', 116, 272, 104);
        text(name || 'Ваше имя', 120, 440, 84, name ? '#0d7280' : '#a9b7bd', true, W - 240);
        x.fillStyle = '#14202a'; x.fillRect(120, 466, W - 240, 3);
        text('Пройден целый день в городе на казахском языке.', 120, 534, 38, '#14202a', false, W - 240);
        text(`Вечером, без перевода и подсказок: верных ответов с первого раза ${right} из 8.`, 120, 588, 34, '#40545d', false, W - 240);
        text('Пройденные ситуации', 120, 676, 32, '#cb3b25');
        places.forEach((p, i) => {
            const px = i < 4 ? 120 : 820, py = 734 + i % 4 * 56;
            x.beginPath(); x.arc(px + 13, py - 12, 13, 0, 7); x.fillStyle = COLORS[i % 6]; x.fill();
            text(p, px + 44, py, 34, '#14202a', false, 600);
        });
        text(date, 120, 1020, 32, '#40545d', false);
        x.textAlign = 'right'; text('til-negizderi-kz.vercel.app', W - 120, 1020, 32, '#40545d', false); x.textAlign = 'left';
        if (sample) { x.save(); x.translate(W / 2, H / 2); x.rotate(-.4); x.globalAlpha = .14; x.textAlign = 'center'; text('Образец', 0, 80, 300, '#cb3b25'); x.restore(); }
    }
    function save(canvas) {
        canvas.toBlob(async blob => {
            const file = new File([blob], 'gramota-kazakhskii.png', { type: 'image/png' });
            // На телефоне открывается обычное меню «Поделиться», на компьютере файл сохраняется
            if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; }
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob); a.download = file.name;
            document.body.append(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        }, 'image/png');
    }
    return { draw, save };
})();
