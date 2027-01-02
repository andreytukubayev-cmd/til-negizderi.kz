// api/class.mjs — игра для класса. Ученик присылает только имя и отметки, учитель видит таблицу по своей ссылке.
import { db, identify, sameSite, serviceKey } from './_lib.mjs';

const fail = (res, status, error) => res.status(status).json({ error });
const clean = v => String(v ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
const DAYS = 90;   // дольше имена учеников не храним

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!sameSite(req)) return fail(res, 403, 'Запрос с другого сайта');
  if (!serviceKey()) return fail(res, 503, 'Игра для класса пока не настроена');
  const body = req.method === 'POST' ? req.body || {} : null;
  if (req.method !== 'GET' && !body) return fail(res, 405, 'Method not allowed');
  if (body && !req.headers.origin) return fail(res, 403, 'Запрос с другого сайта');
  const id = String((body ? body.id : req.query?.id) || '').toLowerCase();
  if ((body || id) && !/^[a-z0-9]{8}$/.test(id)) return fail(res, 404, 'Игра не найдена. Проверьте ссылку');
  try {
    // Ученик: без входа
    if (body && !body.action) {
      const pupil = String(body.pupil || ''), name = clean(body.name), marks = String(body.marks || '');
      if (!/^[a-z0-9]{12,24}$/.test(pupil) || !/^[-012]{18}$/.test(marks)) return fail(res, 400, 'Неверные данные');
      if (name.length < 2 || !/\p{L}/u.test(name)) return fail(res, 400, 'Напишите имя, чтобы учитель вас узнал');
      const r = await db('/rest/v1/rpc/class_report', { method: 'POST', body: JSON.stringify({ p_lesson: id, p_pupil: pupil, p_name: name, p_marks: marks }) });
      if (r?.state === 'closed') return fail(res, 410, 'Эта игра уже закрыта. Попросите у учителя новую ссылку');
      if (r?.state === 'full') return fail(res, 429, 'В этой игре уже 80 участников. Попросите у учителя новую ссылку');
      return res.status(200).json({ marks: r?.marks });
    }
    const who = await identify(req);
    if (who.guest) return who.unsure ? fail(res, 503, 'Не получилось проверить вход. Попробуйте ещё раз') : fail(res, 401, 'Войдите через Google');
    const user = who.key.slice(5), mine = `class_lessons?user_id=eq.${user}`;
    if (!body && !id) {
      const rows = await db(`/rest/v1/${mine}&select=id,title_ru,theme,grp,created_at,class_results(count)&order=created_at.desc&limit=30`);
      return res.status(200).json({ games: rows.map(({ class_results: c, ...g }) => ({ ...g, pupils: c?.[0]?.count || 0 })) });
    }
    const game = (await db(`/rest/v1/${mine}&id=eq.${id}&select=id,title_ru,theme,grp,phrases,created_at`))?.[0];
    if (!game) return fail(res, 404, 'Это не ваша игра. Войдите в тот аккаунт, в котором её создали');
    if (!body) return res.status(200).json({ game, pupils: await db(`/rest/v1/class_results?lesson=eq.${id}&select=pupil,name,marks,started_at,finished_at&order=name.asc`) });
    if (body.action === 'drop' && /^[a-z0-9]{12,24}$/.test(body.pupil || '')) await db(`/rest/v1/class_results?lesson=eq.${id}&pupil=eq.${body.pupil}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    else if (body.action === 'remove') await db(`/rest/v1/${mine}&id=eq.${id}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
    else return fail(res, 400, 'Неверные данные');
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('Игра для класса:', e.message);
    return fail(res, 502, 'Не получилось. Попробуйте позже');
  }
}

// Имена и результаты старше 90 дней удаляются, когда кто-то создаёт новую игру
export const forget = () => db(`/rest/v1/class_results?started_at=lt.${new Date(Date.now() - DAYS * 864e5).toISOString()}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } })
  .catch(e => console.error('Старые результаты не удалены:', e.message));
