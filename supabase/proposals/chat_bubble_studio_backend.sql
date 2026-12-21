-- SMART CHAT CHAT BUBBLE PREFERENCES
-- PROPOSAL ONLY. Review and approve before creating a numbered migration or applying to Supabase.
-- This reuses the per-user JSON settings table already proposed for Chats Settings.
begin;
create table if not exists public.user_chat_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint user_chat_settings_size check (pg_column_size(settings) <= 65536)
);
alter table public.user_chat_settings enable row level security;
drop policy if exists "Users read own chat settings" on public.user_chat_settings;
drop policy if exists "Users insert own chat settings" on public.user_chat_settings;
drop policy if exists "Users update own chat settings" on public.user_chat_settings;
create policy "Users read own chat settings" on public.user_chat_settings for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users insert own chat settings" on public.user_chat_settings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update own chat settings" on public.user_chat_settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update on public.user_chat_settings to authenticated;
commit;
-- Chat bubble preferences are stored under settings.chatBubble in the existing JSON document.
-- No message rows, media objects, keys, or existing chat settings are modified by this proposal.
