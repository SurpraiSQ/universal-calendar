-- Protect the free shared AI quota per authenticated user and UTC day.
create table if not exists public.ai_usage_daily (
 user_id uuid not null references auth.users(id) on delete cascade,
 usage_day date not null,
 request_count integer not null check (request_count between 0 and 20),
 primary key(user_id,usage_day)
);
alter table public.ai_usage_daily enable row level security;
-- No direct client policies: access only via restricted security definer function.
revoke all on public.ai_usage_daily from anon, authenticated;

create or replace function public.consume_ai_request()
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare used_count integer;
begin
 if auth.uid() is null then return false; end if;
 insert into public.ai_usage_daily(user_id,usage_day,request_count)
 values(auth.uid(), (now() at time zone 'UTC')::date, 1)
 on conflict (user_id,usage_day) do update
 set request_count = public.ai_usage_daily.request_count + 1
 where public.ai_usage_daily.request_count < 20
 returning request_count into used_count;
 return used_count is not null;
end;
$$;
revoke all on function public.consume_ai_request() from public, anon;
grant execute on function public.consume_ai_request() to authenticated;
