-- Smart Chat: backend foundation for Broadcast Lists, Starred Messages,
-- Conversation Events, and a safe mark-all-read action. Additive only.

create table if not exists public.broadcast_lists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists broadcast_lists_owner_created_idx on public.broadcast_lists(owner_id, created_at desc);
create table if not exists public.broadcast_list_members (
  list_id uuid not null references public.broadcast_lists(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key(list_id, member_id),
  constraint broadcast_list_member_not_owner check (member_id is not null)
);
create index if not exists broadcast_list_members_member_idx on public.broadcast_list_members(member_id);
alter table public.broadcast_lists enable row level security;
alter table public.broadcast_list_members enable row level security;
revoke all on public.broadcast_lists, public.broadcast_list_members from anon, public;
grant select, insert, update, delete on public.broadcast_lists, public.broadcast_list_members to authenticated;
drop policy if exists "Owners manage broadcast lists" on public.broadcast_lists;
create policy "Owners manage broadcast lists" on public.broadcast_lists for all to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
drop policy if exists "Owners manage broadcast recipients" on public.broadcast_list_members;
create policy "Owners manage broadcast recipients" on public.broadcast_list_members for all to authenticated using (exists (select 1 from public.broadcast_lists bl where bl.id = broadcast_list_members.list_id and bl.owner_id = (select auth.uid()))) with check (exists (select 1 from public.broadcast_lists bl where bl.id = broadcast_list_members.list_id and bl.owner_id = (select auth.uid())));

create table if not exists public.starred_messages (
  user_id uuid not null references auth.users(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id, message_id)
);
create index if not exists starred_messages_user_created_idx on public.starred_messages(user_id, created_at desc);
alter table public.starred_messages enable row level security;
revoke all on public.starred_messages from anon, public;
grant select, insert, delete on public.starred_messages to authenticated;
drop policy if exists "Users manage their own starred messages" on public.starred_messages;
create policy "Users manage their own starred messages" on public.starred_messages for all to authenticated using (user_id = (select auth.uid()) and exists (select 1 from public.messages m where m.id = starred_messages.message_id and private.is_conversation_member(m.conversation_id))) with check (user_id = (select auth.uid()) and exists (select 1 from public.messages m where m.id = starred_messages.message_id and private.is_conversation_member(m.conversation_id)));

create table if not exists public.chat_events (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  description text not null default '' check (char_length(description) <= 1000),
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text not null default '' check (char_length(location) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);
create index if not exists chat_events_conversation_start_idx on public.chat_events(conversation_id, starts_at);
create index if not exists chat_events_creator_start_idx on public.chat_events(created_by, starts_at desc);
alter table public.chat_events enable row level security;
revoke all on public.chat_events from anon, public;
grant select, insert, update, delete on public.chat_events to authenticated;
drop policy if exists "Conversation members read events" on public.chat_events;
create policy "Conversation members read events" on public.chat_events for select to authenticated using (private.is_conversation_member(conversation_id));
drop policy if exists "Members create their own events" on public.chat_events;
create policy "Members create their own events" on public.chat_events for insert to authenticated with check (created_by = (select auth.uid()) and private.is_conversation_member(conversation_id));
drop policy if exists "Creators update their events" on public.chat_events;
create policy "Creators update their events" on public.chat_events for update to authenticated using (created_by = (select auth.uid())) with check (created_by = (select auth.uid()) and private.is_conversation_member(conversation_id));
drop policy if exists "Creators delete their events" on public.chat_events;
create policy "Creators delete their events" on public.chat_events for delete to authenticated using (created_by = (select auth.uid()));

create or replace function public.mark_all_messages_read()
returns integer language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_count integer := 0;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  insert into public.message_receipts(message_id, user_id, delivered_at, read_at)
  select m.id, v_uid, now(), now()
  from public.messages m
  join public.conversation_members cm on cm.conversation_id = m.conversation_id and cm.user_id = v_uid
  where m.sender_id <> v_uid and m.deleted_at is null
  on conflict (message_id, user_id) do update set
    delivered_at = coalesce(public.message_receipts.delivered_at, excluded.delivered_at),
    read_at = coalesce(public.message_receipts.read_at, excluded.read_at);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.mark_all_messages_read() from public, anon;
grant execute on function public.mark_all_messages_read() to authenticated;
