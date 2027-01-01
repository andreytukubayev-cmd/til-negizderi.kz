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
