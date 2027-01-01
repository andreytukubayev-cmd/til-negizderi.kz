// Наборы диалогов: свои, из ИИ-чата или конструктора, и общие, которые прошли проверку.
// Набор = 18 пар [казахский, русский]: шесть вопросов, шесть ответов, шесть реакций. Он встаёт на колёса как обычная тема.
const SetsCore = (() => {
    const RINGS = ['outer', 'middle', 'inner'];
    const clean = (s, max) => String(s ?? '').replace(/[*_`«»"]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

    // Ответ ИИ: строка «Тема: рус = каз» и шесть троек «В: / О: / Р: каз = рус»
    function parse(text) {
        const rows = { 'В': [], 'О': [], 'Р': [] };
        let title = null;
        for (const line of String(text || '').split('\n')) {
            const m = line.replace(/\*\*/g, '').match(/^\s*(?:\d+[.)]?\s*)?(Тема|[ВОР])\s*\d*\s*:\s*(.+?)\s*=\s*(.+?)\s*$/);
            if (!m) continue;
            const pair = [clean(m[2], 120), clean(m[3], 160)];
            if (!pair[0] || !pair[1]) continue;
            if (m[1] === 'Тема') title ||= pair; else rows[m[1]].push(pair);
        }
        if (!title || Object.values(rows).some(r => r.length < 6)) return null;
        return { ru: title[0].slice(0, 60), kk: title[1].slice(0, 60), p: [...rows['В'].slice(0, 6), ...rows['О'].slice(0, 6), ...rows['Р'].slice(0, 6)] };
    }
    const valid = s => !!s && typeof s.ru === 'string' && !!s.ru.trim() && Array.isArray(s.p) && s.p.length === 18
        && s.p.every(x => Array.isArray(x) && x.length === 2 && x.every(t => typeof t === 'string' && t.length <= 300));
    const dialog = (s, i) => [0, 1, 2].map(r => ({ kk: s.p[r * 6 + i][0], ru: s.p[r * 6 + i][1] }));
    // Вид, в котором темы лежат в WHEELS_LIBRARY
    function theme(s) {
        const ring = r => s.p.slice(r * 6, r * 6 + 6).map(([kk, ru]) => ({ kk, ru }));
        return { titleRu: s.ru, keywords: [s.ru.toLowerCase(), String(s.kk || '').toLowerCase()], pairs: true, ...Object.fromEntries(RINGS.map((n, r) => [n, ring(r)])) };
    }
    const fromRings = (ru, kk, rings) => ({ ru, kk, p: RINGS.flatMap(n => rings[n].map(x => [x.kk.trim(), x.ru.trim()])) });
    const complete = s => valid(s) && s.p.every(x => x[0] && x[1] && !/^Сектор \d$/.test(x[0]));
    return { parse, valid, complete, dialog, theme, fromRings };
})();

if (typeof module !== 'undefined') module.exports = SetsCore;
else window.Sets = (() => {
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
    let shared = new Map(), admin = false, asking = null, note = '';

    // Общие наборы видят все, на проверке только автор и хозяин сайта: это решает база
    async function load() {
        const db = window.supabaseClient;
        if (!db) return;
        const { data, error } = await db.from('shared_sets').select('id,title_ru,title_kk,phrases,status').order('created_at').limit(300);
        if (error) return console.warn('Общие наборы не загружены:', error.message);
        shared = new Map(data.map(d => [d.id, { ru: d.title_ru, kk: d.title_kk, p: d.phrases, status: d.status }]).filter(([, s]) => SetsCore.valid(s)));
        for (const key of Object.keys(window.WHEELS_LIBRARY)) if (key.startsWith('custom_pub-') && shared.get(key.slice(11))?.status !== 'approved') delete window.WHEELS_LIBRARY[key];
        const mine = new Set(Object.values(window.Learn.sets).map(s => s.pub));
        for (const [id, s] of shared) if (s.status === 'approved' && !mine.has(id)) window.WHEELS_LIBRARY[`custom_pub-${id}`] = SetsCore.theme(s);
        admin = window.currentUserId ? (await db.rpc('is_site_admin')).data === true : false;
        await loadAuthor();
        window.Learn.refresh();
    }
    const waiting = () => admin ? [...shared].filter(([, s]) => s.status === 'pending') : [];

    async function share(id) {
        const s = window.Learn.sets[id], pub = crypto.randomUUID();
        const { error } = await window.supabaseClient.from('shared_sets').insert({ id: pub, title_ru: s.ru, title_kk: s.kk, phrases: s.p });
        note = error ? 'Не получилось отправить. Попробуйте позже.' : '';
        if (error) console.warn('Набор не отправлен:', error.message);
        else { window.Learn.saveSet({ ...s, pub }, id); shared.set(pub, { ...s, status: 'pending' }); }
    }
    async function decide(pub, status) {
        const { error } = await window.supabaseClient.from('shared_sets').update({ status }).eq('id', pub);
        if (error) return console.warn('Решение не сохранено:', error.message);
        await load();
    }

    /* ---------- Урок по ссылке: учитель даёт классу адрес или QR ---------- */
    const KEPT = 'tn_class';
    const kept = () => { try { return JSON.parse(localStorage.getItem(KEPT) || '{}'); } catch { return {}; } };
    const linkOf = id => `${location.origin}/?lesson=${id}`;
    // Открытые уроки остаются в браузере ученика и работают дальше без ссылки
    function placeClass() {
        for (const [id, s] of Object.entries(kept())) if (SetsCore.valid(s)) window.WHEELS_LIBRARY[`class_${id}`] = SetsCore.theme(s);
    }
    async function openClass(id) {
        const r = await fetch(`/api/lesson?id=${encodeURIComponent(id)}`), s = await r.json().catch(() => ({}));
        if (!r.ok || !SetsCore.valid(s)) throw new Error(s.error || 'Урок не открылся. Проверьте интернет и попробуйте ещё раз');
        const all = Object.entries({ ...kept(), [s.id]: { ru: s.ru, kk: s.kk, p: s.p } }).slice(-20);
        try { localStorage.setItem(KEPT, JSON.stringify(Object.fromEntries(all))); } catch (e) { console.warn('Урок не сохранён:', e); }
        window.WHEELS_LIBRARY[`class_${s.id}`] = SetsCore.theme(s);
        return `class_${s.id}`;
    }
    async function giveLink(id) {
        const s = window.Learn.sets[id], { data } = await window.supabaseClient.auth.getSession();
        const r = await fetch('/api/lesson', {
            method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
            body: JSON.stringify({ ru: s.ru, kk: s.kk, p: s.p })
        });
        const answer = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(answer.error || 'Не получилось. Попробуйте позже');
        window.Learn.saveSet({ ...s, link: answer.id }, id);
        return answer.id;
    }
    /* ---------- Автор: поддержал проект любой суммой или попросил доступ так, хозяин сайта подтвердил ---------- */
    let author = { status: 'none' };
    async function askAuthor(body) {
        const { data } = await window.supabaseClient.auth.getSession();
        const r = await fetch('/api/author', {
            method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${data.session?.access_token || ''}`, ...(body && { 'Content-Type': 'application/json' }) },
            ...(body && { body: JSON.stringify(body) })
        });
        const answer = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(answer.error || 'Не получилось. Попробуйте позже');
        return answer;
    }
    async function loadAuthor() {
        author = { status: 'none' };
        if (!window.currentUserId) return;
        try { author = await askAuthor(); } catch (e) { console.warn('Статус автора не загружен:', e.message); }
    }
    async function showAuthor() {
        let box = document.getElementById('authorBox');
        if (!box) {
            document.body.append(box = Object.assign(document.createElement('dialog'), { id: 'authorBox' }));
            box.setAttribute('aria-label', 'Стать автором');
            box.addEventListener('click', e => { if (e.target === box || e.target.closest('[data-do=close]')) box.close(); });
            box.addEventListener('submit', async e => {
                e.preventDefault();
                const buttons = box.querySelectorAll('[type=submit]'), error = box.querySelector('[role=alert]');
                buttons.forEach(b => { b.disabled = true; });
                error.textContent = '';
                try { author = { ...author, ...await askAuthor({ action: 'request', payer: box.querySelector('input').value, gave: e.submitter?.value !== 'free' }) }; draw(); window.Learn.refresh(); }
                catch (x) { error.textContent = x.message; buttons.forEach(b => { b.disabled = false; }); }
            });
        }
        const close = '<button type="button" class="ln-btn ghost wide" data-do="close">Закрыть</button>';
        const draw = () => {
            box.innerHTML = !window.currentUserId ? `<h2>Стать автором</h2><p>Сначала войдите, чтобы ваши уроки сохранились за вами.</p><button type="button" class="ln-btn wide ln-login">Войти через Google</button>${close}`
                : author.status === 'approved' ? `<h2>Вы автор</h2><p>Создайте набор диалогов и нажмите «Дать классу ссылку».</p>${close}`
                : author.status === 'pending' ? `<h2>Заявка отправлена</h2><p>Как только её подтвердят, откроются функции автора. Загляните сюда позже.</p>${close}`
                : `<h2 tabindex="-1" autofocus>Стать автором</h2>${author.status === 'rejected' ? '<p class="aut-no">Заявку не подтвердили. Проверьте имя и отправьте ещё раз.</p>' : ''}
                <p>Поддержите проект любой суммой, и вы сможете давать классу свои уроки по ссылке или QR.</p>${window.Support.pay()}
                <form><label>Ваше имя, как в Kaspi<input class="ln-search" required minlength="2" maxlength="60" autocomplete="name" placeholder="Например, Айгүл С."></label><p role="alert"></p>
                <button type="submit" class="ln-btn wide" value="gave">Поддержка отправлена</button><button type="submit" class="ln-btn ghost wide" value="free">Попросить доступ без взноса</button></form>${close}`;
        };
        draw();
        box.showModal();
        if (window.currentUserId && author.status !== 'approved') { const was = author.status; await loadAuthor(); if (author.status !== was) { draw(); window.Learn.refresh(); } }
    }
    // Заявки видит только хозяин сайта
    const people = () => admin ? `<h2>Новые авторы</h2>${(author.waiting || []).map(a => `<section class="ln-set check" data-id="${esc(a.user_id)}"><h3>${esc(a.payer)}</h3><p>${new Date(a.created_at).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}. ${a.gave ? 'Проверьте перевод в Kaspi.' : 'Просит доступ без взноса.'}</p>
            <button type="button" class="ln-btn" data-set="author-yes">Подтвердить</button> <button type="button" class="ln-btn ghost" data-set="author-no">Отклонить</button></section>`).join('') || '<p class="ln-note">Новых заявок нет.</p>'}
        ${author.bot === 'on' ? '<p class="ln-note">Заявки приходят и в ваш Telegram.</p>' : author.bot === 'ready' ? `<section class="ln-set" data-id="bot">${author.link ? `<a class="ln-btn" href="${esc(author.link)}" target="_blank" rel="noopener">Открыть бота и нажать Start</a>` : '<button type="button" class="ln-chip" data-set="bot">Получать заявки в Telegram</button>'}</section>` : ''}` : '';
    const authorCard = () => author.status === 'approved' ? '' : `<button type="button" class="sup-card aut-card" data-author><span><b>Вы учитель?</b><small>${author.status === 'pending' ? 'Ваша заявка на проверке.' : 'Создавайте свои уроки и давайте классу ссылку.'}</small></span><em>${author.status === 'pending' ? 'Заявка' : 'Стать автором'}</em></button>`;
    document.addEventListener('click', e => { if (e.target.closest('[data-author]')) showAuthor(); });

    let qrReady = null;
    const loadQr = () => qrReady ||= new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src: 'js/qr.js', onload: ok, onerror: () => { qrReady = null; no(new Error('QR не загрузился')); } })));
    // Окно для экрана в классе: крупный QR, адрес и кнопки
    async function showLink(name, id) {
        let box = document.getElementById('classBox');
        if (!box) {
            document.body.append(box = Object.assign(document.createElement('dialog'), { id: 'classBox' }));
            box.addEventListener('click', async e => {
                const b = e.target.closest('button');
                if (e.target === box || b?.dataset.do === 'close') return box.close();
                if (b?.dataset.do === 'copy') {
                    try { await navigator.clipboard.writeText(box.dataset.link); b.textContent = 'Ссылка скопирована'; }
                    catch { getSelection().selectAllChildren(box.querySelector('.cls-link')); }
                }
                if (b?.dataset.do === 'send') navigator.share({ title: box.dataset.name, text: `Урок казахского: ${box.dataset.name}`, url: box.dataset.link }).catch(() => {});
            });
        }
        Object.assign(box.dataset, { link: linkOf(id), name });
        box.setAttribute('aria-label', 'Ссылка на урок для класса');
        box.innerHTML = `<div class="cls-qr" role="img" aria-label="QR-код со ссылкой на урок"></div><div><h2>${esc(name)}</h2><p>Ученики наводят камеру или открывают ссылку. Входить им не нужно.</p>
            <p class="cls-link">${esc(linkOf(id).replace(/^https?:\/\//, ''))}</p>
            ${navigator.share ? '<button type="button" class="ln-btn wide" data-do="send">Отправить ученикам</button>' : ''}<button type="button" class="ln-btn ${navigator.share ? 'ghost ' : ''}wide" data-do="copy">Скопировать ссылку</button><button type="button" class="ln-btn ghost wide" data-do="close">Закрыть</button></div>`;
        box.showModal();
        try {
            await loadQr();
            const code = window.qrcode(0, 'M');
            code.addData(linkOf(id));
            code.make();
            box.querySelector('.cls-qr').innerHTML = code.createSvgTag({ scalable: true, margin: 2 });
        } catch (e) { console.warn(e); box.querySelector('.cls-qr').hidden = true; }
    }

    // Ссылка на свой набор; если чего-то не хватает, возвращает текст с причиной
    async function toClass(id) {
        const s = window.Learn.sets[id];
        if (s.link) showLink(s.ru, s.link);
        else if (author.status !== 'approved') showAuthor();
        else if (!SetsCore.complete(s)) return 'Заполните все шесть диалогов, потом можно дать ссылку классу.';
        else try { showLink(s.ru, await giveLink(id)); } catch (error) { return error.message; }
        return '';
    }

    // Что можно сделать со своим набором
    function tools(id) {
        const s = window.Learn.sets[id];
        if (!s) return '';
        const state = s.pub && (shared.get(s.pub)?.status || 'pending');
        const text = { pending: 'Отправлен на проверку. Когда его одобрят, он появится в общих темах.', approved: 'Опубликован в общих темах. Спасибо!', rejected: 'Не опубликован. Можно исправить и отправить снова.' }[state] || '';
        const ask = asking === id && `<p>Набор попадёт в общие темы после проверки. Ваше имя не показывается. Проверьте, что в репликах нет личных данных.</p>
            <button type="button" class="ln-btn" data-set="send">Отправить на проверку</button> <button type="button" class="ln-btn ghost" data-set="cancel">Отмена</button>`;
        return `<section class="ln-set" data-id="${esc(id)}">${ask || `${text ? `<p>${text}</p>` : ''}${note ? `<p role="alert">${note}</p>` : ''}
            <button type="button" class="ln-btn wide" data-set="class">${s.link ? 'Показать ссылку для класса' : 'Дать классу ссылку'}</button>
            ${!state || state === 'rejected' ? '<button type="button" class="ln-chip" data-set="share">Поделиться с другими</button>' : ''}
            <button type="button" class="ln-chip" data-set="edit">Изменить</button>
            <button type="button" class="ln-chip" data-set="delete">${asking === `-${id}` ? 'Точно удалить?' : 'Удалить'}</button>`}</section>`;
    }
    // Хозяин сайта может убрать уже опубликованный набор
    const adminTools = id => admin && id.startsWith('custom_pub-') ? `<section class="ln-set" data-id="${esc(id.slice(11))}"><button type="button" class="ln-chip" data-set="hide">${asking === `-${id.slice(11)}` ? 'Точно убрать?' : 'Убрать из общих тем'}</button></section>` : '';
    function review() {
        return `${people()}<h2>Темы на проверке</h2>${waiting().map(([id, s]) => `<section class="ln-set check" data-id="${id}"><h3>${esc(s.ru)} <small lang="kk">${esc(s.kk)}</small></h3>
            <ol>${[0, 1, 2, 3, 4, 5].map(i => `<li>${SetsCore.dialog(s, i).map(l => `<b lang="kk">${esc(l.kk)}</b> <span>${esc(l.ru)}</span>`).join('<br>')}</li>`).join('')}</ol>
            <button type="button" class="ln-btn" data-set="approve">Опубликовать</button> <button type="button" class="ln-btn ghost" data-set="reject">Отклонить</button></section>`).join('') || '<p class="ln-note">Новых наборов нет.</p>'}`;
    }

    document.addEventListener('click', async e => {
        const b = e.target.closest('[data-set]');
        if (!b) return;
        const id = b.closest('[data-id]').dataset.id, act = b.dataset.set;
        note = '';
        if (act === 'share') {
            if (!window.currentUserId) note = 'Чтобы поделиться, войдите через Google: кнопка «Войти» справа вверху.';
            else if (!SetsCore.complete(window.Learn.sets[id])) note = 'Заполните все шесть диалогов, потом набор можно отправить.';
            else asking = id;
        } else if (act === 'class') {
            b.disabled = true;
            note = await toClass(id);
            b.disabled = false;
            if (!note) return window.Learn.refresh();
        } else if (act === 'cancel') asking = null;
        else if (act === 'author-yes' || act === 'author-no' || act === 'bot') {
            b.disabled = true;
            try {
                const answer = await askAuthor(act === 'bot' ? { action: 'bot' } : { action: 'decide', user: id, ok: act === 'author-yes' });
                if (act === 'bot') author.link = answer.link; else await loadAuthor();
            } catch (error) { console.warn(error.message); b.textContent = error.message; return; }
        } else if (act === 'send') { b.disabled = true; asking = null; await share(id); }
        else if (act === 'edit') { window.Learn.openDevice(); window.toggleInlineConstructor(`own_${id}`); return; }
        else if (act === 'delete') { if (asking !== `-${id}`) asking = `-${id}`; else { asking = null; window.Learn.removeSet(id); } }
        else if (act === 'hide') { if (asking !== `-${id}`) asking = `-${id}`; else { asking = null; await decide(id, 'rejected'); } }
        else if (act === 'approve' || act === 'reject') { b.disabled = true; await decide(id, act === 'approve' ? 'approved' : 'rejected'); }
        window.Learn.refresh();
    });
    return { ...SetsCore, load, placeClass, openClass, tools, toClass, authorCard, adminTools, review, get author() { return author.status === 'approved'; }, get admin() { return admin; }, get waiting() { return waiting().length + (admin ? author.waiting?.length || 0 : 0); } };
})();
