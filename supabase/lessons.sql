-- Уроки учителей по ссылке. Выполнить один раз: Supabase → SQL Editor → вставить всё → Run.
-- Старые таблицы не меняются. Запускать повторно безопасно.
create table if not exists public.class_lessons (
  id text primary key check (id ~ '^[a-z0-9]{8}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  title_ru text not null check (char_length(title_ru) between 1 and 60),
  title_kk text not null default '' check (char_length(title_kk) <= 60),
  phrases jsonb not null check (jsonb_typeof(phrases) = 'array' and jsonb_array_length(phrases) = 18 and pg_column_size(phrases) < 16000),
  created_at timestamptz not null default now()
);
-- Таблицу читает и пополняет только сервер сайта, напрямую из браузера она закрыта
alter table public.class_lessons enable row level security;
revoke all on public.class_lessons from anon, authenticated;
grant select, insert, delete on public.class_lessons to service_role;

-- Авторы: человек поддержал проект или просит доступ без взноса, хозяин сайта подтверждает заявку на сайте или в Telegram
create table if not exists public.authors (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payer text not null check (char_length(payer) between 2 and 60),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
alter table public.authors add column if not exists gave boolean not null default true;   -- поддержал проект или просит доступ так
-- Настройки сервера: какой чат в Telegram принадлежит хозяину сайта
create table if not exists public.site_settings (key text primary key, value text not null);
alter table public.authors enable row level security;
alter table public.site_settings enable row level security;
revoke all on public.authors, public.site_settings from anon, authenticated;
grant select, insert, update, delete on public.authors, public.site_settings to service_role;
grant select on public.site_admins to service_role;

-- Игра для класса: по каждой ссылке собираются результаты учеников. Готовая тема хранится названием, без фраз
alter table public.class_lessons add column if not exists theme text check (theme ~ '^(stud|prof|spec)_[a-z_]{2,40}$');
alter table public.class_lessons add column if not exists grp text not null default '' check (char_length(grp) <= 30);
alter table public.class_lessons alter column phrases drop not null;
create table if not exists public.class_results (
  lesson text not null references public.class_lessons(id) on delete cascade,
  pupil text not null check (pupil ~ '^[a-z0-9]{12,24}$'),
  name text not null check (char_length(name) between 2 and 40),
  marks text not null check (marks ~ '^[-012]{18}$'),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  primary key (lesson, pupil)
);
create index if not exists class_results_age on public.class_results (started_at);
create index if not exists class_lessons_owner on public.class_lessons (user_id, created_at desc);
alter table public.class_results enable row level security;
revoke all on public.class_results from anon, authenticated;
grant select, insert, update, delete on public.class_results to service_role;

-- Отметку можно только добавить: уже полученную ученик не меняет, в журнал идёт первая попытка
create or replace function public.class_report(p_lesson text, p_pupil text, p_name text, p_marks text) returns json
language plpgsql security invoker set search_path = '' as $$
declare saved text;
begin
  perform 1 from public.class_lessons where id = p_lesson and created_at > now() - interval '30 days' for share;
  if not found then return json_build_object('state', 'closed'); end if;
  if not exists (select 1 from public.class_results where lesson = p_lesson and pupil = p_pupil)
     and (select count(*) from public.class_results where lesson = p_lesson) >= 80 then
    return json_build_object('state', 'full');
  end if;
  insert into public.class_results as r (lesson, pupil, name, marks, finished_at)
  values (p_lesson, p_pupil, p_name, p_marks, case when p_marks !~ '-' then now() end)
  on conflict (lesson, pupil) do update set
    marks = excluded.marks,
    finished_at = coalesce(r.finished_at, excluded.finished_at)
  where excluded.marks ~ ('^' || replace(r.marks, '-', '[-012]') || '$');
  select marks into saved from public.class_results where lesson = p_lesson and pupil = p_pupil;
  return json_build_object('state', 'ok', 'marks', saved);
end $$;
revoke all on function public.class_report(text, text, text, text) from public, anon, authenticated;
grant execute on function public.class_report(text, text, text, text) to service_role;
notify pgrst, 'reload schema';
