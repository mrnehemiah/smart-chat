-- SMART CHAT CHATS SETTINGS BACKEND
-- REVIEWED PROPOSAL ONLY: do not run against production until approved.
-- Existing schema verified: conversations, conversation_members.archived_at,
-- messages.expires_at, conversation_disappearing_settings, private.is_conversation_member,
-- and private chat-media bucket are already present.
begin;

create table if not exists public.user_chat_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint user_chat_settings_size check (pg_column_size(settings) <= 65536)
);
alter table public.user_chat_settings enable row level security;
drop policy if exists "Users read own chat settings" on public.user_chat_settings;
create policy "Users read own chat settings" on public.user_chat_settings for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users insert own chat settings" on public.user_chat_settings;
create policy "Users insert own chat settings" on public.user_chat_settings for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Users update own chat settings" on public.user_chat_settings;
create policy "Users update own chat settings" on public.user_chat_settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update on public.user_chat_settings to authenticated;

create table if not exists public.chat_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 32),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, name),
  unique (id, user_id)
);
alter table public.chat_folders enable row level security;
drop policy if exists "Users manage own chat folders" on public.chat_folders;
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
drop policy if exists "Users manage own conversation folders" on public.chat_folder_conversations;
create policy "Users manage own conversation folders" on public.chat_folder_conversations for all to authenticated using ((select auth.uid()) = user_id and private.is_conversation_member(conversation_id)) with check ((select auth.uid()) = user_id and private.is_conversation_member(conversation_id));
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
drop policy if exists "Users manage own conversation preferences" on public.chat_conversation_preferences;
create policy "Users manage own conversation preferences" on public.chat_conversation_preferences for all to authenticated using ((select auth.uid()) = user_id and private.is_conversation_member(conversation_id)) with check ((select auth.uid()) = user_id and private.is_conversation_member(conversation_id));
grant select, insert, update, delete on public.chat_conversation_preferences to authenticated;

-- Per-user hide/clear: message content remains intact for other participants.
create table if not exists public.user_hidden_messages (
  user_id uuid not null references auth.users(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  hidden_at timestamptz not null default now(),
  primary key (user_id, message_id)
);
alter table public.user_hidden_messages enable row level security;
drop policy if exists "Users manage hidden messages in their chats" on public.user_hidden_messages;
create policy "Users manage hidden messages in their chats" on public.user_hidden_messages for all to authenticated using ((select auth.uid()) = user_id and exists (select 1 from public.messages m where m.id = message_id and private.is_conversation_member(m.conversation_id))) with check ((select auth.uid()) = user_id and exists (select 1 from public.messages m where m.id = message_id and private.is_conversation_member(m.conversation_id)));
drop policy if exists "Users update hidden message markers" on public.user_hidden_messages;
create policy "Users update hidden message markers" on public.user_hidden_messages for update to authenticated using ((select auth.uid()) = user_id and exists (select 1 from public.messages m where m.id = message_id and private.is_conversation_member(m.conversation_id))) with check ((select auth.uid()) = user_id and exists (select 1 from public.messages m where m.id = message_id and private.is_conversation_member(m.conversation_id)));
grant select, insert, update, delete on public.user_hidden_messages to authenticated;

-- Soft-delete from this user's inbox only; preserves the conversation for other members
-- and allows Restore Deleted Chats without reconstructing other users' messages.
create table if not exists public.user_deleted_conversations (
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  deleted_at timestamptz not null default now(),
  primary key (user_id, conversation_id)
);
alter table public.user_deleted_conversations enable row level security;
drop policy if exists "Users manage deleted chats they belong to" on public.user_deleted_conversations;
create policy "Users manage deleted chats they belong to" on public.user_deleted_conversations for all to authenticated using ((select auth.uid()) = user_id and private.is_conversation_member(conversation_id)) with check ((select auth.uid()) = user_id and private.is_conversation_member(conversation_id));
drop policy if exists "Users update deleted chat markers" on public.user_deleted_conversations;
create policy "Users update deleted chat markers" on public.user_deleted_conversations for update to authenticated using ((select auth.uid()) = user_id and private.is_conversation_member(conversation_id)) with check ((select auth.uid()) = user_id and private.is_conversation_member(conversation_id));
grant select, insert, update, delete on public.user_deleted_conversations to authenticated;

create index if not exists chat_folder_conversations_folder_idx on public.chat_folder_conversations(user_id, folder_id);
create index if not exists user_hidden_messages_user_idx on public.user_hidden_messages(user_id, hidden_at desc);
create index if not exists user_deleted_conversations_user_idx on public.user_deleted_conversations(user_id, deleted_at desc);

-- Apply the conversation's shared disappearing-message timer to every new message.
create or replace function public.apply_conversation_message_expiry()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_duration integer;
begin
  select duration_seconds into v_duration
  from public.conversation_disappearing_settings
  where conversation_id = new.conversation_id;

  if coalesce(v_duration, 0) > 0 then
    new.expires_at := now() + make_interval(secs => v_duration);
  else
    new.expires_at := null;
  end if;
  return new;
end;
$$;
drop trigger if exists set_conversation_message_expiry on public.messages;
create trigger set_conversation_message_expiry
before insert on public.messages
for each row execute function public.apply_conversation_message_expiry();

commit;

-- Storage: chat-media is already private. Existing insert/select/update/delete
-- policies require the first object path segment to equal auth.uid().
-- Wallpaper object path: <user-uuid>/chat-wallpapers/<random-file-name>.
-- Do not make chat-media public and do not add a broad storage policy.
