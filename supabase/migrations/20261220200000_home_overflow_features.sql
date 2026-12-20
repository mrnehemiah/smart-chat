-- Smart Chat Home overflow features: broadcasts, starred messages, events and linked-device registry.
-- Additive migration only. Commit to feature branch; do not apply to production without approval.

do $guard$
begin
  if to_regprocedure('private.is_conversation_member(uuid)') is null
     or to_regprocedure('public.create_direct_conversation(uuid)') is null then
    raise exception 'Required Smart Chat conversation helpers are missing';
  end if;
end;
$guard$;

-- Broadcast lists: each recipient receives an individual direct-chat message.
create table if not exists public.broadcast_lists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists broadcast_lists_owner_recent_idx
  on public.broadcast_lists(owner_id, updated_at desc);

create table if not exists public.broadcast_list_members (
  list_id uuid not null references public.broadcast_lists(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (list_id, recipient_id),
  check (recipient_id is not null)
);
create index if not exists broadcast_list_members_recipient_idx
  on public.broadcast_list_members(recipient_id);

alter table public.broadcast_lists enable row level security;
alter table public.broadcast_list_members enable row level security;
revoke all on table public.broadcast_lists, public.broadcast_list_members from anon, authenticated;
grant select, insert, update, delete on public.broadcast_lists to authenticated;
grant select, insert, delete on public.broadcast_list_members to authenticated;

create policy "Owners manage their broadcast lists"
on public.broadcast_lists for all to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Owners manage broadcast recipients"
on public.broadcast_list_members for all to authenticated
using (exists (
  select 1 from public.broadcast_lists bl
  where bl.id = list_id and bl.owner_id = (select auth.uid())
))
with check (exists (
  select 1 from public.broadcast_lists bl
  where bl.id = list_id and bl.owner_id = (select auth.uid())
));

create or replace function public.send_smartchat_broadcast(p_list_id uuid, p_body text)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_recipient record;
  v_conversation_id uuid;
  v_sent integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_body is null or char_length(btrim(p_body)) = 0 or char_length(p_body) > 10000 then
    raise exception 'Message must contain 1 to 10000 characters' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.broadcast_lists bl
    where bl.id = p_list_id and bl.owner_id = v_user_id
  ) then
    raise exception 'Broadcast list not found' using errcode = '42501';
  end if;

  for v_recipient in
    select blm.recipient_id
    from public.broadcast_list_members blm
    where blm.list_id = p_list_id
      and blm.recipient_id <> v_user_id
    order by blm.added_at
  loop
    v_conversation_id := public.create_direct_conversation(v_recipient.recipient_id);
    insert into public.messages(conversation_id, sender_id, message_type, body)
    values (v_conversation_id, v_user_id, 'text', p_body);
    v_sent := v_sent + 1;
  end loop;
  return v_sent;
end;
$$;
revoke all on function public.send_smartchat_broadcast(uuid, text) from public, anon;
grant execute on function public.send_smartchat_broadcast(uuid, text) to authenticated;

-- Starred messages are private to the user who starred them.
create table if not exists public.starred_messages (
  user_id uuid not null references auth.users(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  primary key (user_id, message_id)
);
create index if not exists starred_messages_user_recent_idx
  on public.starred_messages(user_id, created_at desc);
alter table public.starred_messages enable row level security;
revoke all on table public.starred_messages from anon, authenticated;
grant select, insert, update, delete on public.starred_messages to authenticated;

create policy "Users read their starred messages"
on public.starred_messages for select to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.messages m
    where m.id = message_id
      and private.is_conversation_member(m.conversation_id)
  )
);
create policy "Users star messages in their conversations"
on public.starred_messages for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.messages m
    where m.id = message_id
      and private.is_conversation_member(m.conversation_id)
  )
);
create policy "Users update their own starred notes"
on public.starred_messages for update to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.messages m
    where m.id = message_id
      and private.is_conversation_member(m.conversation_id)
  )
);
create policy "Users unstar their own messages"
on public.starred_messages for delete to authenticated
using (user_id = (select auth.uid()));

-- Events are scoped to an existing direct or group conversation.
create table if not exists public.chat_events (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  location text not null default '' check (char_length(location) <= 300),
  starts_at timestamptz not null,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index if not exists chat_events_conversation_upcoming_idx
  on public.chat_events(conversation_id, starts_at);
create index if not exists chat_events_creator_recent_idx
  on public.chat_events(created_by, created_at desc);

create table if not exists public.chat_event_responses (
  event_id uuid not null references public.chat_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  response text not null default 'going'
    check (response in ('going','interested','not_going')),
  responded_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
alter table public.chat_events enable row level security;
alter table public.chat_event_responses enable row level security;
revoke all on table public.chat_events, public.chat_event_responses from anon, authenticated;
grant select, insert, update, delete on public.chat_events to authenticated;
grant select, insert, update, delete on public.chat_event_responses to authenticated;

create policy "Conversation members read events"
on public.chat_events for select to authenticated
using (private.is_conversation_member(conversation_id));
create policy "Conversation members create events"
on public.chat_events for insert to authenticated
with check (
  created_by = (select auth.uid())
  and private.is_conversation_member(conversation_id)
);
create policy "Creators or conversation admins update events"
on public.chat_events for update to authenticated
using (
  created_by = (select auth.uid())
  or exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = chat_events.conversation_id
      and cm.user_id = (select auth.uid())
      and cm.role in ('owner','admin')
  )
)
with check (private.is_conversation_member(conversation_id));
create policy "Creators or conversation admins delete events"
on public.chat_events for delete to authenticated
using (
  created_by = (select auth.uid())
  or exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = chat_events.conversation_id
      and cm.user_id = (select auth.uid())
      and cm.role in ('owner','admin')
  )
);

create policy "Conversation members read event responses"
on public.chat_event_responses for select to authenticated
using (exists (
  select 1 from public.chat_events e
  where e.id = event_id and private.is_conversation_member(e.conversation_id)
));
create policy "Members manage their own event response"
on public.chat_event_responses for all to authenticated
using (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.chat_events e
    where e.id = event_id and private.is_conversation_member(e.conversation_id)
  )
)
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.chat_events e
    where e.id = event_id and private.is_conversation_member(e.conversation_id)
  )
);

-- Device registry is scoped to the signed-in user. Pairing/QR handshakes are a
-- separate secure flow; this table does not grant another device account access.
create table if not exists public.user_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_name text not null check (char_length(btrim(device_name)) between 1 and 100),
  device_fingerprint_hash text not null check (char_length(device_fingerprint_hash) between 32 and 128),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (user_id, device_fingerprint_hash)
);
create index if not exists user_devices_user_active_idx
  on public.user_devices(user_id, last_seen_at desc)
  where revoked_at is null;
alter table public.user_devices enable row level security;
revoke all on table public.user_devices from anon, authenticated;
grant select, insert, update on public.user_devices to authenticated;

create policy "Users view their registered devices"
on public.user_devices for select to authenticated
using (user_id = (select auth.uid()));
create policy "Users register their own devices"
on public.user_devices for insert to authenticated
with check (user_id = (select auth.uid()));
create policy "Users update their own device records"
on public.user_devices for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));
