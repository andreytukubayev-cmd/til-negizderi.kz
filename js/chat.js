// js/chat.js — ИИ-помощник: сначала база фраз (бесплатно), потом ИИ

let userName = localStorage.getItem('userName') || null;
let busy = false;

if (typeof currentTheme === 'undefined' || !currentTheme) {
    window.currentTheme = 'general';
}

/* ---------- Статистика переводов ---------- */
async function updateStats() {
    const el = document.getElementById('totalTranslations');
    const user = await checkUser();
    if (user) {
        const profile = await getUserProfile();
        el.textContent = profile?.total_translations || 0;
    } else {
        el.textContent = userName ? getUserStat(userName) : 0;
    }
}

function getUserStat(name) {
    const all = JSON.parse(localStorage.getItem('kazakhStats') || '{}');
    return all[name] || 0;
}

async function countTranslation(russian, kazakh) {
    if (await checkUser()) {
        await saveTranslation(russian, kazakh, currentTheme);
        await incrementTranslations();
    } else if (userName) {
        const all = JSON.parse(localStorage.getItem('kazakhStats') || '{}');
        all[userName] = (all[userName] || 0) + 1;
        localStorage.setItem('kazakhStats', JSON.stringify(all));
    }
    updateStats();
}

/* ---------- Сообщения ---------- */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML.replace(/"/g, '&quot;');
}

// Текст всегда экранируется, из разметки понимаем только **жирный** и переносы строк
function formatMessage(text) {
    return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
}

function scrollToBottom() {
    const box = document.getElementById('messages');
    box.scrollTop = box.scrollHeight;
}

// Сколько фраз осталось: мелкой строкой под ответом ИИ. Ответы из памяти ничего не тратят
function addLeft(answer) {
    if (typeof answer.left !== 'number') return;
    const note = document.createElement('p');
    note.className = 'msg-left';
    note.textContent = answer.guest ? `Осталось без входа: ${answer.left} из ${answer.limit}` : `Осталось на сегодня: ${answer.left} из ${answer.limit}`;
    document.getElementById('messages').appendChild(note);
    if (answer.left === 0) offerSupport();
}
// Просим помочь там, где видно, за что платят
function offerSupport() {
    document.getElementById('messages').insertAdjacentHTML('beforeend', window.Support.card('ai'));
}

// Фразы без входа кончились: кнопка входа прямо здесь, а вопрос вернётся в поле после входа
const PENDING = 'tn_ask_after_login';
function addLogin(text, message) {
    addMessage(text, 'bot');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'msg-login';
    btn.textContent = 'Войти через Google';
    btn.addEventListener('click', () => {
        localStorage.setItem(PENDING, JSON.stringify({ message, at: Date.now() }));
        window.signInWithGoogle();
    });
    document.querySelector('#messages .message:last-child .message-content').append(document.createElement('br'), btn);
    document.getElementById('userInput').value = message;
    scrollToBottom();
}

// phrase = { ru, kk }: под сообщением появится кнопка «В мои фразы»
function addMessage(text, sender, phrase = null) {
    const message = document.createElement('div');
    message.className = `message ${sender}`;
    const content = document.createElement('div');
    content.className = 'message-content';
    content.innerHTML = formatMessage(text);
    if (phrase) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'msg-save';
        btn.textContent = '＋ В мои фразы';
        btn.addEventListener('click', () => {
            window.Learn.savePhrase(phrase.ru, phrase.kk);
            btn.textContent = '✓ Добавлено в повторение';
            btn.disabled = true;
        });
        content.append(document.createElement('br'), btn);
    }
    message.appendChild(content);
    document.getElementById('messages').appendChild(message);
    scrollToBottom();
}

// Шесть диалогов от ИИ: посмотреть любой с персонажами или поставить весь набор на колёса
function addDialogs(set) {
    const message = document.createElement('div');
    message.className = 'message bot';
    message.innerHTML = `<div class="message-content msg-dialogs"><strong>${escapeHtml(set.ru)}</strong>${[0, 1, 2, 3, 4, 5].map(i =>
        `<button type="button" data-play="${i}" aria-label="Посмотреть диалог ${i + 1}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg><span>${window.Sets.dialog(set, i).map(l =>
            `<b lang="kk">${escapeHtml(l.kk)}</b><small>${escapeHtml(l.ru)}</small>`).join('')}</span></button>`).join('')}
        <p>Диалоги составил ИИ, в них бывают ошибки.</p><div class="msg-acts"><button type="button" class="msg-save">＋ В мой набор</button><button type="button" class="msg-save" data-class>Дать классу ссылку</button></div></div>`;
    message.addEventListener('click', e => {
        const play = e.target.closest('[data-play]'), add = message.querySelector('.msg-save'), give = e.target.closest('[data-class]');
        const kept = () => add.dataset.id && window.Learn.sets[add.dataset.id.slice(4)];
        const put = () => { add.dataset.id = window.Learn.saveSet(set); add.textContent = '✓ В моих наборах. Открыть на колёсах'; };
        if (play) {
            window.Learn.stageInChat();
            window.Scene.play(set.ru, window.Sets.dialog(set, Number(play.dataset.play)));
        } else if (give) {
            if (!kept()) put();
            window.Sets.toClass(add.dataset.id.slice(4)).then(why => { give.textContent = why || 'Дать классу ссылку'; });
        } else if (e.target.closest('.msg-save')) {
            if (!kept()) put(); else window.Learn.openSet(add.dataset.id);
        }
    });
    document.getElementById('messages').appendChild(message);
    message.scrollIntoView({ block: 'start' });
}

function showTypingIndicator() {
    const el = document.createElement('div');
    el.className = 'message bot';
    el.id = 'typingIndicator';
    el.innerHTML = '<div class="typing-indicator"><span></span><span></span><span></span></div>';
    document.getElementById('messages').appendChild(el);
    scrollToBottom();
}
function hideTypingIndicator() {
    document.getElementById('typingIndicator')?.remove();
}

/* ---------- Запрос к ИИ ---------- */
const AI_CACHE_KEY = 'tn_ai_cache';

function readAICache(key) {
    try { return JSON.parse(localStorage.getItem(AI_CACHE_KEY) || '{}')[key] || null; } catch { return null; }
}
function writeAICache(key, reply) {
    try {
        const entries = Object.entries(JSON.parse(localStorage.getItem(AI_CACHE_KEY) || '{}')).slice(-49);
        localStorage.setItem(AI_CACHE_KEY, JSON.stringify(Object.fromEntries([...entries, [key, reply]])));
    } catch (e) { console.warn('Кэш не записан:', e); }
}

async function askAI(mode, message) {
    const key = `${mode}|${message.toLowerCase()}`;
    const saved = readAICache(key);
    if (saved) return { reply: saved };
    try {
        const headers = { 'Content-Type': 'application/json' };
        const { data } = await window.supabaseClient.auth.getSession();
        if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
        const response = await fetch('/api/chat', {
            method: 'POST', headers,
            body: JSON.stringify({ mode, message }),
            signal: AbortSignal.timeout(mode === 'dialogs' ? 43000 : 25000)
        });
        const result = await response.json();
        if (result.success) {
            writeAICache(key, result.reply);
            return { reply: result.reply, left: result.left, limit: result.limit, guest: result.guest };
        }
        return { error: result.error, login: result.code === 'login', limit: result.code === 'limit' };
    } catch (e) {
        console.warn('ИИ недоступен:', e.message);
        return { error: 'Не удалось связаться с ИИ. Проверьте интернет и попробуйте ещё раз.' };
    }
}

// Приводит «слово = перевод» к списку, жирные метки понимает в любом виде
function formatAIReply(text) {
    return text.split('\n').map(line => {
        const clean = line.trim().replace(/^[•*-]\s+/, '');
        const pair = clean.replace(/\*\*/g, '').match(/^([^=—:]{1,60}?)\s*=\s*(.+)$/);
        if (pair) return `  • **${pair[1]}** — ${pair[2]}`;
        const label = clean.match(/^(?:✅\s*)?(Перевод|Разбор слов|Разговорный вариант):\s*(.*)$/);
        if (!label) return line.trim();
        if (label[1] === 'Перевод') return `✅ **${label[2].replace(/\*\*/g, '')}**\n`;
        return `\n${label[1] === 'Разбор слов' ? '📖' : '💬'} **${label[1]}:** ${label[2]}`;
    }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function translationOf(text) {
    const line = text.split('\n').map(l => l.trim().replace(/\*\*/g, '')).find(l => /^(✅\s*)?Перевод:/.test(l));
    return line ? line.replace(/^(✅\s*)?Перевод:\s*/, '').trim() : '';
}

const similarText = message => {
    const list = window.Learn.similar(message);
    return list.length ? `\n\nПохожие фразы из уроков:\n${list.map(p => `  • **${p.kk}** — ${p.ru}`).join('\n')}` : '';
};

async function respond(mode, message) {
    if (busy) return;
    busy = true;
    addMessage(message, 'user');
    let reply, phrase = null, left = null;

    const known = mode === 'translate' ? window.Learn.find(message) : null;
    if (known) {
        reply = `✅ **${known.kk}**\n${known.ru}\n\nЭта фраза есть в наших уроках${known.title ? `: ${known.title}` : ''}.`;
        phrase = { ru: known.ru, kk: known.kk };
    } else {
        showTypingIndicator();
        const answer = await askAI(mode, message);
        hideTypingIndicator();
        if (answer.login) {
            addLogin(`${answer.error}${similarText(message)}`, message);
            busy = false;
            return;
        }
        if (answer.error) {
            addMessage(`⚠️ ${answer.error}${similarText(message)}`, 'bot');
            if (answer.limit) { offerSupport(); scrollToBottom(); }
            busy = false;
            return;
        }
        if (mode === 'dialogs') {
            const set = window.Sets.parse(answer.reply);
            if (set) { addDialogs(set); addLeft(answer); }
            else addMessage(/отказ/i.test(answer.reply) ? 'На эту тему диалоги не составляю. Опишите другую ситуацию.' : '⚠️ Не получилось собрать диалоги. Опишите ситуацию чуть подробнее.', 'bot');
            busy = false;
            await saveMessage('user', message);
            if (set) await saveMessage('bot', `🎭 Диалоги: ${set.ru}\n${[0, 1, 2, 3, 4, 5].map(i => window.Sets.dialog(set, i).map(l => `— ${l.kk} (${l.ru})`).join('\n')).join('\n\n')}`);
            return;
        }
        reply = formatAIReply(answer.reply);
        const kk = mode === 'translate' ? translationOf(answer.reply) : '';
        if (kk) phrase = { ru: message, kk };
        left = answer;
    }
    addMessage(reply, 'bot', phrase);
    if (left) { addLeft(left); scrollToBottom(); }
    busy = false;

    await saveMessage('user', message);
    await saveMessage('bot', reply);
    if (phrase) await countTranslation(message, phrase.kk);
}

/* ---------- Имя и история ---------- */
const HINT = 'Напишите, что хотите сказать, и нажмите «Спросить». Я переведу фразу, составлю диалоги или обсужу с вами ситуацию.';
const FREE = 'Без входа можно спросить 5 раз, после входа до 15 раз в сутки.';

async function startChat() {
    document.getElementById('messages').innerHTML = '';
    const user = await checkUser();
    if (user) {
        const profile = await getUserProfile();
        userName = profile?.name || user.user_metadata?.full_name || userName || 'друг';
        localStorage.setItem('userName', userName);
        updateStatsTitle();
        for (const m of await loadChatHistory()) addMessage(m.content, m.role === 'user' ? 'user' : 'bot');
        addMessage(`**С возвращением, ${userName}!** ${HINT}`, 'bot');
    } else if (userName) {
        addMessage(`**Здравствуйте, ${userName}!** ${HINT} ${FREE}`, 'bot');
    } else {
        addMessage(`**Здравствуйте!** ${HINT} ${FREE}`, 'bot');
    }
    updateStats();
    // Вернулись после входа: вопрос ждёт в поле
    if (user) {
        try {
            const kept = JSON.parse(localStorage.getItem(PENDING) || 'null');
            localStorage.removeItem(PENDING);
            if (kept?.message && Date.now() - kept.at < 600000) {
                window.Learn.show('chat');
                document.getElementById('userInput').value = kept.message;
                addMessage('Вы вошли. Теперь у вас до 15 фраз в сутки. Ваш вопрос остался в поле, нажмите «Спросить».', 'bot');
            }
        } catch (e) { console.warn('Вопрос не восстановлен:', e); }
    }
    // С чего начать, если в голову ничего не приходит: готовые ситуации сразу дают диалоги
    const ideas = document.createElement('div');
    ideas.className = 'msg-ideas';
    ideas.innerHTML = '<span>Готовые ситуации для диалогов:</span>' + ['Покупаю лекарство в аптеке', 'Знакомлюсь с соседями', 'Еду в такси', 'Опаздываю на встречу']
        .map(t => `<button type="button" class="ln-chip">${t}</button>`).join('');
    ideas.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (b && !busy) { ideas.remove(); respond('dialogs', b.textContent); }
    });
    document.getElementById('messages').appendChild(ideas);
}

// Вызывается из right-panel.js
function updateCurrentTheme(theme) {
    currentTheme = theme;
}

document.addEventListener('DOMContentLoaded', () => {
    startChat();

    const input = document.getElementById('userInput');
    const menu = document.getElementById('actionMenu');
    const showMenu = on => [menu, document.getElementById('actionMenuOverlay')].forEach(el => el.classList.toggle('active', on));
    const closeMenu = () => showMenu(false);

    // Кнопка «Отправить» и Enter приходят сюда одним событием формы
    document.getElementById('chatForm').addEventListener('submit', e => {
        e.preventDefault();
        const message = input.value.trim();
        if (!message || busy) return;
        showMenu(true);
        document.getElementById('actionTranslate').focus();
    });

    const choose = mode => () => {
        closeMenu();
        const message = input.value.trim();
        if (!message) return;
        input.value = '';
        respond(mode, message);
    };
    document.getElementById('actionTranslate').addEventListener('click', choose('translate'));
    document.getElementById('actionDialogs').addEventListener('click', choose('dialogs'));
    document.getElementById('actionDiscuss').addEventListener('click', choose('discuss'));
    document.getElementById('actionMenuOverlay').addEventListener('click', closeMenu);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
});
