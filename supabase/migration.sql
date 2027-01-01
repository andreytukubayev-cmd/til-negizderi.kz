-- Выполнить один раз: Supabase → SQL Editor → вставить всё → Run.
-- Только добавляет новые таблицы. Существующие таблицы и данные не меняются.

-- Прогресс обучения: каждый видит и меняет только свой
create table if not exists public.learning_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (pg_column_size(data) < 500000),
  updated_at timestamptz not null default now()
);
alter table public.learning_progress enable row level security;
revoke all on public.learning_progress from anon;
grant select, insert, update on public.learning_progress to authenticated;
drop policy if exists "own progress" on public.learning_progress;
create policy "own progress" on public.learning_progress for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Кэш ответов ИИ и дневные счётчики: доступны только серверу сайта
create table if not exists public.ai_cache (
  hash text primary key,
  reply text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.ai_usage (
  day date not null,
  key text not null,
  used integer not null default 0,
  primary key (day, key)
);
alter table public.ai_cache enable row level security;
alter table public.ai_usage enable row level security;
revoke all on public.ai_cache, public.ai_usage from anon, authenticated;
grant select, insert on public.ai_cache to service_role;
grant select, insert, update, delete on public.ai_usage to service_role;

-- Списывает один запрос; возвращает false, если лимит исчерпан
create or replace function public.ai_take(p_key text, p_limit integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare v_used integer;
begin
  delete from public.ai_usage where day < current_date - 30;
  insert into public.ai_usage as u (day, key, used) values (current_date, p_key, 1)
  on conflict (day, key) do update set used = u.used + 1 where u.used < p_limit
  returning u.used into v_used;
  return v_used is not null;
end $$;
revoke all on function public.ai_take(text, integer) from public, anon, authenticated;
grant execute on function public.ai_take(text, integer) to service_role;
