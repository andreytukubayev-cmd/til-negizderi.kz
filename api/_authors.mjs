// Заявки авторов и бот в Telegram, через которого хозяин сайта их подтверждает
import { SUPPORT_LIMIT, db, sha } from './_lib.mjs';

const token = () => process.env.TELEGRAM_BOT_TOKEN?.trim();
export const hasBot = () => !!token();
// Telegram присылает это слово с каждым сообщением: так сервер узнаёт, что пишет именно он
export const botSecret = () => sha(`webhook|${token()}`).slice(0, 48);

export async function bot(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${token()}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(6000)
  });
  const data = await r.json().catch(() => ({}));
  if (!data.ok) throw new Error(`Telegram ${method}: ${data.description || r.status}`);
  return data.result;
}

export const setting = async key => (await db(`/rest/v1/site_settings?key=eq.${key}&select=value`))?.[0]?.value || null;
export const keep = (key, value) => db('/rest/v1/site_settings', {
  method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ key, value })
});

export const isAdmin = async id => !!(await db(`/rest/v1/site_admins?user_id=eq.${id}&select=user_id`))?.length;
export const authorOf = async id => (await db(`/rest/v1/authors?user_id=eq.${id}&select=status,payer,gave,decided_at`))?.[0] || null;
// Автор без взноса может позже поддержать проект. Пока вторая заявка ждёт, доступ к урокам остаётся: у неё уже есть decided_at
export const teaches = me => me?.status === 'approved' || me?.status === 'pending' && !!me.decided_at;
export const mayTeach = async id => teaches(await authorOf(id)) || await isAdmin(id);
export async function supports(id) {
  const me = await authorOf(id);
  return me?.status === 'approved' && me.gave === true || await isAdmin(id);
}

// Решение принимается один раз: вторая кнопка или второе нажатие ничего не меняют
export async function decide(id, ok) {
  const was = ok ? null : await authorOf(id);
  const rows = await db(`/rest/v1/authors?user_id=eq.${id}&status=eq.pending`, {
    method: 'PATCH', headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ ...(was?.decided_at ? { status: 'approved', gave: false } : { status: ok ? 'approved' : 'rejected' }), decided_at: new Date().toISOString() })
  });
  return rows?.[0] || null;
}

export async function announce(id, payer, gave) {
  const chat = hasBot() && await setting('bot_chat');
  if (!chat) return false;
  await bot('sendMessage', {
    chat_id: chat,
    text: gave ? `Поддержка проекта\n\nИмя в Kaspi: ${payer}\n\nПроверьте перевод в Kaspi. После подтверждения откроются ${SUPPORT_LIMIT} сообщений ИИ в день и свои уроки для класса.`
      : `Просьба о доступе без взноса\n\nИмя: ${payer}\n\nЧеловек хочет создавать уроки для класса.`,
    reply_markup: { inline_keyboard: [[{ text: 'Подтвердить', callback_data: `a:${id}:1` }, { text: 'Отклонить', callback_data: `a:${id}:0` }]] }
  });
  return true;
}
