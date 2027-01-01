-- Проверка защиты базы. Ничего не меняет, только читает настройки.
-- Supabase → SQL Editor → вставить всё → Run. Строки с «ПРОВЕРИТЬ» покажите Claude.
with t as (
  select c.oid, c.relname, c.relrowsecurity from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
), p as (
  select tablename, cmd, coalesce(qual, with_check) as rule, with_check from pg_policies
  where schemaname = 'public' and roles && array['public', 'anon', 'authenticated']::name[] and permissive = 'PERMISSIVE'
), a as (
  select t.relname, t.relrowsecurity as protected,
    has_any_column_privilege('anon', t.oid, 'select') or has_any_column_privilege('authenticated', t.oid, 'select') as can_read,
    has_table_privilege('anon', t.oid, 'insert') or has_table_privilege('authenticated', t.oid, 'insert')
      or has_any_column_privilege('anon', t.oid, 'update') or has_any_column_privilege('authenticated', t.oid, 'update')
      or has_table_privilege('anon', t.oid, 'delete') or has_table_privilege('authenticated', t.oid, 'delete') as can_write,
    exists (select 1 from p where tablename = t.relname and cmd in ('SELECT', 'ALL') and p.rule !~ 'auth\.(uid|jwt)') as open_read,
    exists (select 1 from p where tablename = t.relname and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')
      and (p.rule !~ '(auth\.(uid|jwt)|is_site_admin)' or coalesce(p.with_check, 'auth.uid') !~ '(auth\.(uid|jwt)|is_site_admin)')) as open_write
  from t
)
select relname as "таблица", case
    when relname = 'bms_logs' then 'не относится к сайту: показания для страницы /bms/'
    when not can_read and not can_write then 'в порядке: закрыта для посетителей'
    when not protected then 'ПРОВЕРИТЬ: защита строк выключена, данные может менять или читать любой'
    when can_write and open_write then 'ПРОВЕРИТЬ: менять может не только автор'
    when can_read and open_read and relname in ('themes', 'wheel_items') then 'в порядке: общие темы видны всем'
    when can_read and open_read then 'ПРОВЕРИТЬ: читать может не только владелец'
    else 'в порядке: каждому доступно только своё'
  end as "состояние"
from a order by 2 desc, 1;
