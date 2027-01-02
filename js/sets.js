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
        if (!window.currentUserId) { author = { status: 'none' }; return chatNote(); }
        try { author = await askAuthor(); } catch (e) { console.warn('Статус автора не загружен:', e.message); }
        chatNote();
        // Вход мог завершиться, когда окно уже открыто. Набранное имя не стираем
        const box = document.getElementById('authorBox');
        if (box?.open && !box.querySelector('input')?.value) drawAuthor();
    }
    // Общий запас ИИ на всех: настоящий остаток (api/fuel.mjs). Нет ответа, нет и шкалы
    const FULL = 5000;
    let fuel = null, asked = 0, today = null;
    const fuelBar = () => fuel === null ? '' : `<span class="fuel"><i role="img" aria-label="Общий запас ИИ"><u style="width:${Math.max(2, Math.min(100, fuel / FULL * 100))}%"></u></i>Общий запас на всех: примерно ${fuel.toLocaleString('ru-RU')} сообщений</span>`;
    async function loadFuel() {
        if (Date.now() - asked < 600000) return;
        asked = Date.now();
        try { const { left } = await (await fetch('/api/fuel')).json(); fuel = typeof left === 'number' ? left : null; } catch (e) { fuel = null; }
        chatNote();
        const box = document.getElementById('supFuel');
        if (box) box.innerHTML = fuelBar();
    }
    // Ответ ИИ сообщает, сколько осталось лично у человека
    const spent = (left, limit) => { today = [left, limit]; chatNote(); };
    // Над полем чата: сколько сообщений в день и почему
    function chatNote() {
        const line = document.getElementById('chatNote');
        const mine = today ? `Вам сегодня осталось ${today[0]} из ${today[1]}` : author.gave ? 'Вам до 20 сообщений в день' : 'Вам 5 сообщений в день';
        if (line) line.innerHTML = fuelBar() + (author.gave ? `${mine}. Спасибо, что поддерживаете сайт!`
            : `${mine}: сайт живёт на поддержке спонсоров и донатах.${window.Support.on ? ' <button type="button" data-support>Увеличить лимит</button>' : ''}`);
    }
    let drawAuthor = null;
    // sent: человек уже перевёл и нажал «Поддержка отправлена»
    async function showAuthor(sent = false) {
        let box = document.getElementById('authorBox');
        if (!box) {
            document.body.append(box = Object.assign(document.createElement('dialog'), { id: 'authorBox' }));
            box.addEventListener('click', e => {
                if (e.target.closest('.ln-login')) localStorage.setItem('tn_back', JSON.stringify([Date.now(), `/?author=${box.dataset.sent ? 'sent' : '1'}`]));
                if (e.target === box || e.target.closest('[data-do=close]')) box.close();
            });
            box.addEventListener('submit', async e => {
                e.preventDefault();
                const buttons = box.querySelectorAll('[type=submit]'), error = box.querySelector('[role=alert]');
                buttons.forEach(b => { b.disabled = true; });
                error.textContent = '';
                try { author = { ...author, ...await askAuthor({ action: 'request', payer: box.querySelector('input').value, gave: e.submitter?.value !== 'free' }) }; drawAuthor(); window.Learn.refresh(); }
                catch (x) { error.textContent = x.message; buttons.forEach(b => { b.disabled = false; }); }
            });
        }
        if (sent) box.dataset.sent = 1; else delete box.dataset.sent;
        const close = '<button type="button" class="ln-btn ghost wide" data-do="close">Закрыть</button>', pay = window.Support.on, title = sent ? 'Спасибо за поддержку!' : 'Стать автором';
        const gifts = 'до 20 сообщений ИИ в день и игры для класса по своим урокам';
        box.setAttribute('aria-label', title);
        drawAuthor = () => {
            box.innerHTML = !window.currentUserId ? `<h2>${title}</h2><p>${sent ? `Войдите, чтобы мы открыли вам ${gifts}.` : 'Сначала войдите, чтобы ваши уроки сохранились за вами.'}</p><button type="button" class="ln-btn wide ln-login">Войти через Google</button>${close}`
                : author.waits ? `<h2>Заявка отправлена</h2><p>Как только её подтвердят, вам откроются функции. Загляните сюда позже.</p>${close}`
                : author.status === 'approved' && (author.gave || !sent) ? `<h2>${author.gave ? 'Функции открыты' : 'Вы автор'}</h2><p>${author.gave ? `У вас есть ${gifts}.` : 'Создайте набор диалогов и нажмите «Дать классу игру».'}</p>${close}`
                : `<h2 tabindex="-1" autofocus>${title}</h2>${author.status === 'rejected' ? '<p class="aut-no">Заявку не подтвердили. Проверьте имя и отправьте ещё раз.</p>' : ''}
                <p>${sent ? `Напишите имя, чтобы мы нашли ваш перевод. После проверки откроются ${gifts}.` : `${pay ? 'Поддержите проект любой суммой, и вы сможете давать классу игру по своим урокам.' : 'Автор даёт классу игру по своим урокам. Отправьте заявку, и мы откроем доступ.'} По готовым темам она бесплатна для всех.`}</p>${pay && !sent ? window.Support.pay() : ''}
                <form><label>${pay ? 'Ваше имя, как в Kaspi' : 'Ваше имя'}<input class="ln-search" required minlength="2" maxlength="60" autocomplete="name" placeholder="Например, Айгүл С."></label><p role="alert"></p>
                ${pay ? `<button type="submit" class="ln-btn wide" value="gave">${sent ? 'Отправить' : 'Поддержка отправлена'}</button>` : ''}${sent ? '' : `<button type="submit" class="ln-btn ${pay ? 'ghost ' : ''}wide" value="free">Попросить доступ${pay ? ' без взноса' : ''}</button>`}</form>${close}`;
        };
        drawAuthor();
        if (!box.open) box.showModal();
        if (window.currentUserId && !author.gave) await loadAuthor();
    }
    // Заявки видит только хозяин сайта
    const people = () => admin ? `<h2>Новые авторы</h2>${(author.waiting || []).map(a => `<section class="ln-set check" data-id="${esc(a.user_id)}"><h3>${esc(a.payer)}</h3><p>${new Date(a.created_at).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}. ${a.gave ? 'Проверьте перевод в Kaspi.' : 'Просит доступ без взноса.'}</p>
            <button type="button" class="ln-btn" data-set="author-yes">Подтвердить</button> <button type="button" class="ln-btn ghost" data-set="author-no">Отклонить</button></section>`).join('') || '<p class="ln-note">Новых заявок нет.</p>'}
        ${author.bot === 'on' ? '<p class="ln-note">Заявки приходят и в ваш Telegram.</p>' : author.bot === 'ready' ? `<section class="ln-set" data-id="bot">${author.link ? `<a class="ln-btn" href="${esc(author.link)}" target="_blank" rel="noopener">Открыть бота и нажать Start</a>` : '<button type="button" class="ln-chip" data-set="bot">Получать заявки в Telegram</button>'}</section>` : ''}` : '';
    // Игра по готовой теме бесплатна, поэтому учителя сразу ведём к ней
    const authorCard = () => '<a class="sup-card aut-card" href="/uchitel"><span><b>Вы учитель?</b><small>Дайте классу игру на 7 минут. Баллы соберутся в таблицу.</small></span><em>Открыть</em></a>';
    document.addEventListener('click', e => { if (e.target.closest('[data-author]')) showAuthor(); });
    if (new URLSearchParams(location.search).has('author')) document.addEventListener('DOMContentLoaded', () => { const sent = /author=sent/.test(location.search); history.replaceState(null, '', '/'); showAuthor(sent); });
    document.addEventListener('DOMContentLoaded', chatNote);

    // Игра для класса по своему набору; если чего-то не хватает, возвращает текст с причиной
    function toClass(id) {
        if (!SetsCore.complete(window.Learn.sets[id])) return 'Заполните все шесть диалогов, потом можно дать игру классу.';
        if (author.status === 'approved' || admin) location.href = `/uchitel?set=${encodeURIComponent(id)}`;
        else showAuthor();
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
            <button type="button" class="ln-btn wide" data-set="class">Дать классу игру</button>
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
            note = toClass(id);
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
    return { loadFuel, fuelBar, spent, ...SetsCore, load, placeClass, openClass, tools, toClass, showAuthor, authorCard, adminTools, review, get supporter() { return !!author.gave; }, get admin() { return admin; }, get waiting() { return waiting().length + (admin ? author.waiting?.length || 0 : 0); } };
})();
