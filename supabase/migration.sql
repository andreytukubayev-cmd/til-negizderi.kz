-- Выполнить один раз: Supabase → SQL Editor → вставить всё → Run.
-- Добавляет новые таблицы. Старые данные остаются на месте. Запускать повторно безопасно.
-- После выполнения старая версия сайта работает как раньше, только новую тему в ней создать нельзя.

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

-- Общие наборы диалогов: человек предлагает свой набор, все видят его только после одобрения хозяином сайта
create table if not exists public.site_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.site_admins enable row level security;
revoke all on public.site_admins from anon, authenticated;

create or replace function public.is_site_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.site_admins where user_id = auth.uid())
$$;
revoke all on function public.is_site_admin() from public;
grant execute on function public.is_site_admin() to anon, authenticated;

create table if not exists public.shared_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title_ru text not null check (char_length(title_ru) between 1 and 60),
  title_kk text not null default '' check (char_length(title_kk) <= 60),
  phrases jsonb not null check (jsonb_typeof(phrases) = 'array' and jsonb_array_length(phrases) = 18 and pg_column_size(phrases) < 16000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);
create or replace function public.pending_sets()
returns bigint language sql volatile security definer set search_path = '' as $$
  select count(*) from public.shared_sets where user_id = auth.uid() and status = 'pending'
$$;
revoke all on function public.pending_sets() from public, anon;
grant execute on function public.pending_sets() to authenticated;

alter table public.shared_sets enable row level security;
revoke all on public.shared_sets from anon, authenticated;
-- Автора не показываем никому; автор и статус ставятся сами, подделать их нельзя
grant select (id, title_ru, title_kk, phrases, status, created_at) on public.shared_sets to anon, authenticated;
grant insert (id, title_ru, title_kk, phrases) on public.shared_sets to authenticated;
grant update (status) on public.shared_sets to authenticated;
drop policy if exists "read sets" on public.shared_sets;
create policy "read sets" on public.shared_sets for select to anon, authenticated
  using (status = 'approved' or (select auth.uid()) = user_id or (select public.is_site_admin()));
drop policy if exists "offer set" on public.shared_sets;
create policy "offer set" on public.shared_sets for insert to authenticated
  with check ((select auth.uid()) = user_id and status = 'pending' and public.pending_sets() < 10);
drop policy if exists "approve set" on public.shared_sets;
create policy "approve set" on public.shared_sets for update to authenticated
  using ((select public.is_site_admin())) with check ((select public.is_site_admin()));

-- Раньше любая новая тема сразу становилась видна всем. Теперь новые темы идут только через проверку
do $$ begin
  if to_regclass('public.themes') is not null then
    revoke insert on public.themes from anon, authenticated;
  end if;
end $$;

-- Вернуть старый порядок, если новую версию сайта откатили:
-- grant insert on public.themes to authenticated;

-- Назначить себя хозяином сайта: один раз войти на сайт через Google, потом подставить свою почту и выполнить
-- insert into public.site_admins select id from auth.users where email = 'ВАША_ПОЧТА' on conflict do nothing;
