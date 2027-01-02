// api/lesson.mjs — урок и игра для класса по ссылке. Учитель выбирает готовую тему или отправляет свой набор и получает короткий адрес,
// ученики открывают его без входа. В общие темы такой урок не попадает, найти его можно только по ссылке.
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { db, identify, sameSite, serviceKey, take } from './_lib.mjs';
import { mayTeach } from './_authors.mjs';
import { forget } from './class.mjs';

const need = createRequire(import.meta.url);
const { complete } = need('../js/sets.js'), { ALSO } = need('../js/answers.js');   // ALSO: список готовых тем
const DAILY = 20;            // новых уроков в сутки на учителя
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';   // без похожих друг на друга знаков: адрес могут переписывать с доски
const newId = () => [...randomBytes(8)].map(b => LETTERS[b % LETTERS.length]).join('');
const fail = (res, status, error) => { res.setHeader('Cache-Control', 'no-store'); return res.status(status).json({ error }); };
const short = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export default async function handler(req, res) {
  if (!sameSite(req)) return fail(res, 403, 'Запрос с другого сайта');
  if (!serviceKey()) return fail(res, 503, 'Уроки по ссылке пока не настроены');
  try {
    if (req.method === 'GET') {
      const id = String(req.query?.id || '').toLowerCase();
      if (!/^[a-z0-9]{8}$/.test(id)) return fail(res, 404, 'Урок не найден. Проверьте ссылку');
      const row = (await db(`/rest/v1/class_lessons?id=eq.${id}&select=title_ru,title_kk,phrases,theme`))?.[0];
      if (!row) return fail(res, 404, 'Урок не найден. Проверьте ссылку');
      // Урок не меняется, поэтому целый класс обходится одним запросом к базе
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
      return res.status(200).json({ id, ru: row.title_ru, kk: row.title_kk, p: row.phrases, theme: row.theme });
    }
    if (req.method !== 'POST') return fail(res, 405, 'Method not allowed');
    if (!req.headers.origin) return fail(res, 403, 'Запрос с другого сайта');
    const who = await identify(req);
    if (who.guest) return fail(res, 401, 'Войдите через Google, чтобы получить ссылку для класса');
    const given = req.body || {}, theme = String(given.theme || ''), grp = short(given.grp, 30);
    // Игра по готовой теме бесплатна для всех, свои уроки открываются авторам
    if (theme) { if (!Object.hasOwn(ALSO, theme)) return fail(res, 400, 'Такой темы нет'); }
    else if (!await mayTeach(who.key.slice(5))) return fail(res, 402, 'Ссылку для класса получают авторы');
    else if (!Array.isArray(given.p) || !complete({ ru: String(given.ru ?? ''), p: given.p })) return fail(res, 400, 'Заполните все шесть диалогов');
    const set = { ru: short(given.ru, 60) || theme, kk: short(given.kk, 60), p: theme ? null : given.p.map(pair => pair.map(t => short(t, 160))) };
    if (!await take(`lesson:${who.key}`, DAILY)) return fail(res, 429, `В сутки можно создать не больше ${DAILY} уроков`);
    const id = newId();
    await db('/rest/v1/class_lessons', {
      method: 'POST', headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ id, user_id: who.key.slice(5), title_ru: set.ru, title_kk: set.kk, phrases: set.p, theme: theme || null, grp })
    });
    await forget();
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ id });
  } catch (e) {
    console.error('Урок по ссылке:', e.message);
    return fail(res, 502, 'Не получилось. Попробуйте позже');
  }
}
