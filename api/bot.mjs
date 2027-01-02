// api/bot.mjs — сюда Telegram присылает сообщения бота и нажатия кнопок
import { serviceKey } from './_lib.mjs';
import { bot, botSecret, decide, hasBot, keep, setting } from './_authors.mjs';

export default async function handler(req, res) {
  if (req.method !== 'POST' || !hasBot() || !serviceKey() || req.headers['x-telegram-bot-api-secret-token'] !== botSecret()) return res.status(403).json({});
  const { message, callback_query: tap } = req.body || {};
  try {
    const start = /^\/start ([0-9a-f]{24})$/.exec(message?.text || '');
    if (start && message.chat.type === 'private' && start[1] === await setting('bot_code')) {
      await keep('bot_chat', String(message.chat.id));
      await keep('bot_code', '-');   // ссылка срабатывает один раз
      await bot('sendMessage', { chat_id: message.chat.id, text: 'Готово. Сюда будут приходить заявки новых авторов, подтверждать их можно кнопкой.' });
    } else if (tap) {
      const [, id, ok] = /^a:([0-9a-f-]{36}):([01])$/i.exec(tap.data || '') || [];
      // Кнопки работают только в чате хозяина
      if (id && String(tap.message?.chat?.id) === await setting('bot_chat')) {
        const row = await decide(id, ok === '1');
        const text = !row ? 'Эта заявка уже решена.' : ok === '1' ? `Подтверждено: ${row.payer}. Функции открыты.` : `Отклонено: ${row.payer}.`;
        await bot('answerCallbackQuery', { callback_query_id: tap.id, text });
        await bot('editMessageText', { chat_id: tap.message.chat.id, message_id: tap.message.message_id, text }).catch(() => {});
      }
    }
  } catch (e) {
    console.error('Бот:', e.message);
  }
  return res.status(200).json({});   // иначе Telegram будет повторять одно и то же
}
