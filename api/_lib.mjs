// Общее для api/: доступ к базе, дневные лимиты и проверка, что запрос пришёл с нашего сайта
import { createHash } from 'node:crypto';

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://dozirkpilsfxthhzlfiv.supabase.co';
export const DAY_LIMIT = 5;       // запросов к ИИ в сутки на человека: сайт живёт на поддержке
export const SUPPORT_LIMIT = 20;  // столько у тех, кто поддержал проект
const GUEST_LIMIT = 100;  // запасная граница на адрес в сутки: на работе и в школе он общий на всех

export const sha = text => createHash('sha256').update(text).digest('hex');
const givenKey = () => process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
const isPublic = key => key?.startsWith('sb_publishable_');
// С открытым ключом база всё равно откажет, поэтому не тратим на неё время
export const serviceKey = () => isPublic(givenKey()) ? undefined : givenKey();

// Как сервер ладит с базой: видно в заголовке ответа X-Base, сам ключ туда не попадает
let trouble = '';
export function baseState() {
  if (!givenKey()) return 'no-key';
  if (isPublic(givenKey())) return 'public-key';
  return trouble || 'ok';
}

export async function db(path, options = {}) {
  const key = serviceKey();
  const headers = { apikey: key, 'Content-Type': 'application/json', ...options.headers };
  // Ключи старого формата (JWT) передаются ещё и в Authorization
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  let r;
  try {
    r = await fetch(`${SUPABASE_URL}${path}`, { ...options, headers, signal: AbortSignal.timeout(4000) });
  } catch (e) {
    trouble = 'no-answer';
    throw e;
  }
  trouble = r.ok ? '' : `error-${r.status}`;
  if (!r.ok) throw new Error(`Supabase ${r.status}`);
  const text = await r.text();
  return text ? JSON.parse(text) : null;
}

// Запасной счётчик на случай, если база не настроена или недоступна
const memory = new Map();
function takeInMemory(key, limit) {
  const day = new Date().toISOString().slice(0, 10);
  const full = `${day}:${key}`;
  if (memory.size > 5000) memory.clear();
  const used = memory.get(full) || 0;
  if (used >= limit) return false;
  memory.set(full, used + 1);
  return true;
}

export async function take(key, limit) {
  if (serviceKey()) {
    try {
      return await db('/rest/v1/rpc/ai_take', { method: 'POST', body: JSON.stringify({ p_key: key, p_limit: limit }) }) === true;
    } catch (e) {
      console.error('Лимиты в базе недоступны:', e.message);
    }
  }
  return takeInMemory(key, limit);
}

// Сколько уже потрачено сегодня. День считает база, по времени UTC
export async function used(key) {
  const day = new Date().toISOString().slice(0, 10);
  if (serviceKey()) {
    try {
      return (await db(`/rest/v1/ai_usage?day=eq.${day}&key=eq.${encodeURIComponent(key)}&select=used`))?.[0]?.used ?? null;
    } catch (e) {
      console.error('Остаток неизвестен:', e.message);
      return null;
    }
  }
  return memory.get(`${day}:${key}`) ?? null;
}

// Сколько потрачено за последние 30 дней: бесплатный тариф Vercel считает процессор за месяц
export async function usedInMonth(key) {
  if (!serviceKey()) return 0;
  try {
    return (await db(`/rest/v1/ai_usage?key=eq.${encodeURIComponent(key)}&select=used`) || []).reduce((n, row) => n + row.used, 0);
  } catch (e) {
    console.error('Расход за месяц неизвестен:', e.message);
    return 0;
  }
}

// Кто спрашивает: проверенный пользователь или гость по адресу
export async function identify(req) {
  const token = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
  if (token && serviceKey()) {
    try {
      const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: { apikey: serviceKey(), Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(4000)
      });
      const user = r.ok ? await r.json() : null;
      if (user?.id) return { key: `user:${user.id}`, limit: DAY_LIMIT, guest: false };
    } catch (e) {
      console.error('Пользователь не проверен:', e.message);
    }
  }
  const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  return { key: `ip:${sha(ip).slice(0, 24)}`, limit: GUEST_LIMIT, guest: true, unsure: !!token };
}

export function sameSite(req) {
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin') return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}
