// api/fuel.mjs: сколько сообщений ИИ осталось в общем запасе на всех.
// Берём настоящий баланс DeepSeek и переводим в сообщения. Сумма в деньгах и ключ наружу не уходят.
// Ответ десять минут хранит сеть Vercel, поэтому DeepSeek и сервер почти не тревожим.
const MESSAGE_USD = 0.001;   // с запасом: набор из шести диалогов в дорогие часы, декабрь 2026
const YUAN = 7.3;

// Округляем вниз до двух первых цифр: точного числа никто не знает
export function messagesLeft(data) {
  const info = data?.balance_infos;
  if (!Array.isArray(info) || !info.length) return null;
  const usd = info.reduce((sum, b) => sum + Number(b.total_balance) / (b.currency === 'CNY' ? YUAN : 1), 0);
  if (!Number.isFinite(usd)) return null;
  const n = Math.max(0, Math.floor(usd / MESSAGE_USD + 1e-6)), step = 10 ** Math.max(0, String(n).length - 2);
  return Math.floor(n / step) * step;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ left: null });
  let left = null;
  try {
    const r = await fetch('https://api.deepseek.com/user/balance', {
      headers: { Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}` }, signal: AbortSignal.timeout(5000)
    });
    if (r.ok) left = messagesLeft(await r.json()); else console.error('Баланс:', r.status);
  } catch (e) {
    console.error('Баланс:', e.message);
  }
  // Неудачу помним минуту, чтобы шкала вернулась сама
  res.setHeader('Cache-Control', `public, max-age=0, s-maxage=${left === null ? 60 : 600}`);
  return res.status(200).json({ left });
}
