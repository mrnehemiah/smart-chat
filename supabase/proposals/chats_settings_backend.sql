-- PROPOSAL ONLY. Review this SQL and create a numbered migration with Supabase CLI before applying.
-- This file does not modify the connected production database.
create table if not exists public.user_chat_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint user_chat_settings_size check (pg_column_size(settings) <= 65536)
);
alter table public.user_chat_settings enable row level security;
create policy "Users read own chat settings" on public.user_chat_settings for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users insert own chat settings" on public.user_chat_settings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update own chat settings" on public.user_chat_settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update on public.user_chat_settings to authenticated;

create table if not exists public.chat_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 32),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, name),
  unique (id, user_id)
);
alter table public.chat_folders enable row level security;
create policy "Users manage own chat folders" on public.chat_folders for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.chat_folders to authenticated;

create table if not exists public.chat_folder_conversations (
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  folder_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, conversation_id),
  foreign key (folder_id, user_id) references public.chat_folders(id, user_id) on delete cascade
);
alter table public.chat_folder_conversations enable row level security;
create policy "Users manage folders for conversations they belong to" on public.chat_folder_conversations for all to authenticated using ((select auth.uid()) = user_id and private.is_conversation_member(conversation_id)) with check ((select auth.uid()) = user_id and private.is_conversation_member(conversation_id));
grant select, insert, update, delete on public.chat_folder_conversations to authenticated;

create table if not exists public.chat_conversation_preferences (
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, conversation_id),
  constraint chat_conversation_preferences_size check (pg_column_size(settings) <= 32768)
);
alter table public.chat_conversation_preferences enable row level security;
create policy "Users manage preferences for conversations they belong to" on public.chat_conversation_preferences for all to authenticated using ((select auth.uid()) = user_id and private.is_conversation_member(conversation_id)) with check ((select auth.uid()) = user_id and private.is_conversation_member(conversation_id));
grant select, insert, update, delete on public.chat_conversation_preferences to authenticated;
