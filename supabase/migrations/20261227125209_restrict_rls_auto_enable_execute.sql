-- Supabase auto-RLS event trigger helper is only for DDL events, not public REST RPC.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
