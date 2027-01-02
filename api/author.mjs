// api/author.mjs — статус автора: заявка после поддержки проекта или просьба о доступе, подтверждение хозяином сайта, подключение бота
import { randomBytes } from 'node:crypto';
import { db, identify, sameSite, serviceKey, take } from './_lib.mjs';
import { announce, authorOf, bot, botSecret, decide, hasBot, isAdmin, keep, setting, teaches } from './_authors.mjs';

const UUID = /^[0-9a-f-]{36}$/i;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const fail = (status, error) => res.status(status).json({ error });
  if (!sameSite(req) || (req.method === 'POST' && !req.headers.origin)) return fail(403, 'Запрос с другого сайта');
  if (!serviceKey()) return fail(503, 'Раздел авторов пока не настроен');
  try {
    const who = await identify(req);
    if (who.guest) return fail(401, 'Войдите через Google, чтобы стать автором');
    const id = who.key.slice(5), admin = await isAdmin(id);
    if (req.method === 'GET') {
      const me = await authorOf(id);
      return res.status(200).json({
        status: admin || teaches(me) ? 'approved' : me?.status || 'none',
        gave: admin || me?.status === 'approved' && me.gave === true, waits: !admin && me?.status === 'pending',
        ...(admin && {
          waiting: await db('/rest/v1/authors?status=eq.pending&select=user_id,payer,gave,created_at&order=created_at&limit=100') || [],
          bot: !hasBot() ? 'none' : await setting('bot_chat') ? 'on' : 'ready'
        })
      });
    }
    if (req.method !== 'POST') return fail(405, 'Method not allowed');
    const { action, payer, gave, user, ok } = req.body || {};
    if (action === 'request') {
      const name = String(payer ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (!/^[\p{L}][\p{L} .'-]+$/u.test(name)) return fail(400, 'Напишите имя буквами, например: Айгүл С.');
      const me = await authorOf(id);
      if (admin || me?.status === 'approved' && (me.gave || gave !== true)) return res.status(200).json({ status: 'approved' });
      const state = { status: teaches(me) ? 'approved' : 'pending', waits: true };
      if (me?.status === 'pending') return res.status(200).json(state);
      if (!await take(`author:${who.key}`, 5)) return fail(429, 'Слишком много заявок за день. Попробуйте завтра');
      await db('/rest/v1/authors', {
        method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ user_id: id, payer: name, gave: gave === true, status: 'pending', created_at: new Date().toISOString(), decided_at: teaches(me) ? me.decided_at || new Date().toISOString() : null })
      });
      // Заявка уже записана и видна на сайте, даже если Telegram не ответил
      await announce(id, name, gave === true).catch(e => console.error('Бот:', e.message));
      return res.status(200).json(state);
    }
    if (!admin) return fail(403, 'Это может только хозяин сайта');
    if (action === 'decide') {
      if (!UUID.test(String(user))) return fail(400, 'Нет такой заявки');
      await decide(user, ok === true);
      return res.status(200).json({ done: true });
    }
    if (action === 'bot') {
      if (!hasBot()) return fail(400, 'Сначала добавьте в Vercel ключ TELEGRAM_BOT_TOKEN');
      const code = randomBytes(12).toString('hex');
      let username;
      try { ({ username } = await bot('getMe')); } catch (e) {
        console.error('Бот:', e.message);
        return fail(400, /Unauthorized|Not Found/.test(e.message) ? 'Telegram не принял токен. Проверьте его в Vercel' : 'Telegram не ответил. Попробуйте ещё раз');
      }
      await bot('setWebhook', { url: `https://${req.headers.host}/api/bot`, secret_token: botSecret(), allowed_updates: ['message', 'callback_query'] });
      await keep('bot_code', code);
      return res.status(200).json({ link: `https://t.me/${username}?start=${code}` });
    }
    return fail(400, 'Обновите страницу');
  } catch (e) {
    console.error('Авторы:', e.message);
    return fail(502, 'Не получилось. Попробуйте позже');
  }
}
