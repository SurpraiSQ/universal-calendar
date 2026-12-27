-- Run in Supabase SQL Editor AFTER applying the migration.
-- Read-only schema checks; prints success or raises error. No customer data is queried.
do $$
declare t text; p_count integer;
begin
 foreach t in array array['clients','students','lessons','payments']
 loop
   if to_regclass('public.' || t) is null then
     raise exception 'Missing table public.%', t;
   end if;
   if not exists(
     select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
     where n.nspname='public' and c.relname=t and c.relrowsecurity
   ) then raise exception 'RLS missing for public.%', t; end if;
   select count(*) into p_count from pg_policies
   where schemaname='public' and tablename=t
     and roles @> array['authenticated']::name[];
   if p_count <> 4 then raise exception 'Expected 4 owner policies for %, got %',t,p_count;end if;
   if has_table_privilege('anon','public.'||t,'SELECT') then
     raise exception 'anon has SELECT on %',t;
   end if;
 end loop;
 if not exists(select 1 from information_schema.columns
   where table_schema='public' and table_name='lessons'
   and column_name='student_id' and is_nullable='YES') then
   raise exception 'lessons.student_id must be nullable';
 end if;
 if not exists(select 1 from information_schema.columns
   where table_schema='public' and table_name='lessons'
   and column_name='client_id' and is_nullable='NO') then
   raise exception 'lessons.client_id must be required';
 end if;
 raise notice 'All 4 tables, RLS policies and client/optional-student columns validated.';
end $$;
