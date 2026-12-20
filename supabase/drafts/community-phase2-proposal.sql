-- Smart Chat Community Phase 2 proposal
-- STATUS: DESIGN DRAFT ONLY. Do not apply to the connected Supabase project.
-- Target project: sbgppsuvajxvphuuzgbh
-- This draft links existing group conversations to Communities and extends
-- Community channel messaging/events without duplicating the existing chat system.
-- Generate a timestamped migration with `supabase migration new ...` only after review.

begin;

-- 1) Link existing group conversations to a Community (and optionally a channel).
create table if not exists public.community_conversations (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.community_groups(id) on delete cascade,
  conversation_id uuid not null unique references public.conversations(id) on delete cascade,
  channel_id uuid null references public.community_channels(id) on delete set null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  constraint community_conversations_unique_community_link unique (community_id, conversation_id)
);
create index if not exists community_conversations_community_idx
  on public.community_conversations(community_id, created_at desc);
create index if not exists community_conversations_channel_idx
  on public.community_conversations(channel_id) where channel_id is not null;

alter table public.community_conversations enable row level security;
revoke all on public.community_conversations from public, anon;
grant select on public.community_conversations to authenticated;

drop policy if exists community_conversations_read_members on public.community_conversations;
create policy community_conversations_read_members
  on public.community_conversations for select to authenticated
  using ((select private.is_community_member(community_id)));

-- No client INSERT/UPDATE/DELETE policies: links are created through the guarded RPC.

-- Guard against linking a direct conversation or a channel from another Community.
create or replace function private.guard_community_conversation_link()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type text;
  v_channel_community uuid;
  v_channel_type text;
begin
  select c.type into v_type
  from public.conversations c
  where c.id = new.conversation_id;

  if v_type is distinct from 'group' then
    raise exception 'Only group conversations can be linked to a Community';
  end if;

  if new.channel_id is not null then
    select ch.community_id, ch.channel_type into v_channel_community, v_channel_type
    from public.community_channels ch
    where ch.id = new.channel_id;

    if v_channel_community is distinct from new.community_id
       or v_channel_type is distinct from 'chat' then
      raise exception 'The selected channel must be a chat channel in this Community';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists community_conversation_link_guard on public.community_conversations;
create trigger community_conversation_link_guard
before insert or update of community_id, conversation_id, channel_id
on public.community_conversations
for each row execute function private.guard_community_conversation_link();

-- 2) Create a linked group through one transaction. Community owners/admins/
-- moderators only; conversation membership remains separately controlled by
-- the existing conversation_members RLS model.
create or replace function private.create_smartchat_community_group(
  p_community_id uuid,
  p_name text,
  p_channel_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_conversation_id uuid;
begin
  if v_user is null then
    raise exception 'Authentication required';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 2 and 70 then
    raise exception 'Group name must be between 2 and 70 characters';
  end if;
  if not private.has_community_role(
    p_community_id, array['owner','admin','moderator']::text[]
  ) then
    raise exception 'You do not have permission to create a Community group';
  end if;
  if p_channel_id is not null and not exists (
    select 1 from public.community_channels ch
    where ch.id = p_channel_id and ch.community_id = p_community_id
      and ch.channel_type = 'chat'
  ) then
    raise exception 'Channel does not belong to this Community';
  end if;

  insert into public.conversations(type, title, created_by)
  values ('group', btrim(p_name), v_user)
  returning id into v_conversation_id;

  insert into public.conversation_members(conversation_id, user_id, role, added_by)
  values (v_conversation_id, v_user, 'owner', v_user);

  insert into public.community_conversations(
    community_id, conversation_id, channel_id, created_by
  ) values (p_community_id, v_conversation_id, p_channel_id, v_user);

  insert into public.community_audit_logs(
    community_id, actor_id, action, target_type, target_id, details
  ) values (
    p_community_id, v_user, 'group_created', 'conversation',
    v_conversation_id,
    jsonb_build_object('name', btrim(p_name), 'channel_id', p_channel_id)
  );

  return v_conversation_id;
end;
$$;

create or replace function public.create_smartchat_community_group(
  p_community_id uuid,
  p_name text,
  p_channel_id uuid default null
)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select private.create_smartchat_community_group(p_community_id, p_name, p_channel_id);
$$;

revoke all on function public.create_smartchat_community_group(uuid,text,uuid) from public, anon;
grant execute on function public.create_smartchat_community_group(uuid,text,uuid) to authenticated;
revoke all on function private.create_smartchat_community_group(uuid,text,uuid) from public, anon, authenticated;
revoke all on function private.guard_community_conversation_link() from public, anon, authenticated;

-- 3) Richer channel messages: text, image, video, audio, file, location, system.
alter table public.channel_messages
  add column if not exists message_type text not null default 'text',
  add column if not exists media_path text,
  add column if not exists media_name text,
  add column if not exists media_mime_type text,
  add column if not exists media_size_bytes bigint,
  add column if not exists reply_to_id uuid,
  add column if not exists forwarded_from_id uuid;

alter table public.channel_messages alter column body drop not null;
alter table public.channel_messages drop constraint if exists channel_messages_body_check;
alter table public.channel_messages
  add constraint channel_messages_body_check
  check (
    (body is null or char_length(btrim(body)) <= 4000)
    and (
      (message_type = 'text' and body is not null and char_length(btrim(body)) >= 1)
      or (message_type in ('image','video','audio','file') and media_path is not null)
      or (message_type in ('location','system') and body is not null)
    )
  );
alter table public.channel_messages
  add constraint channel_messages_type_check
  check (message_type in ('text','image','video','audio','file','location','system'));
alter table public.channel_messages
  add constraint channel_messages_media_size_check
  check (media_size_bytes is null or media_size_bytes >= 0);
alter table public.channel_messages
  add constraint channel_messages_channel_id_id_key unique (channel_id, id);
alter table public.channel_messages
  add constraint channel_messages_reply_same_channel_fkey
  foreign key (channel_id, reply_to_id)
  references public.channel_messages(channel_id, id) on delete set null (reply_to_id);
alter table public.channel_messages
  add constraint channel_messages_forward_same_channel_fkey
  foreign key (channel_id, forwarded_from_id)
  references public.channel_messages(channel_id, id) on delete set null (forwarded_from_id);

-- Validate channel media ownership and prevent forged system notices.
create or replace function private.guard_community_channel_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_community_id uuid;
begin
  if new.message_type in ('image','video','audio','file') then
    if new.media_path is null
       or (storage.foldername(new.media_path))[1] is distinct from new.sender_id::text then
      raise exception 'Channel media must be stored in the sender own folder';
    end if;
  elsif new.media_path is not null then
    raise exception 'Only media messages may reference a storage object';
  end if;

  if new.message_type = 'system' then
    select ch.community_id into v_community_id
    from public.community_channels ch
    where ch.id = new.channel_id;
    if not private.has_community_role(
      v_community_id, array['owner','admin','moderator']::text[]
    ) then
      raise exception 'Only Community moderators can create system messages';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.guard_community_channel_message() from public, anon, authenticated;
drop trigger if exists channel_messages_guard_system_type on public.channel_messages;
drop trigger if exists channel_messages_guard_media_owner on public.channel_messages;
create trigger channel_messages_guard_media_owner
before insert or update of message_type, media_path, sender_id, channel_id
on public.channel_messages
for each row execute function private.guard_community_channel_message();

-- Reuse the existing private chat-media bucket. Upload remains restricted by
-- the existing own-folder INSERT policy; this adds read access only for active
-- Community members when the object is attached to a live channel message.
drop policy if exists "community members read channel media" on storage.objects;
create policy "community members read channel media"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'chat-media'
    and exists (
      select 1
      from public.channel_messages m
      join public.community_channels ch on ch.id = m.channel_id
      where m.media_path = storage.objects.name
        and m.deleted_at is null
        and (select private.is_community_member(ch.community_id))
    )
  );

-- 4) Per-channel message reactions and delivery/read receipts.
create table if not exists public.channel_message_reactions (
  message_id uuid not null references public.channel_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);
create table if not exists public.channel_message_receipts (
  message_id uuid not null references public.channel_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  delivered_at timestamptz,
  read_at timestamptz,
  primary key (message_id, user_id),
  constraint channel_message_receipts_read_requires_delivery
    check (read_at is null or delivered_at is not null)
);
create index if not exists channel_message_reactions_user_idx
  on public.channel_message_reactions(user_id, created_at desc);
create index if not exists channel_message_receipts_user_idx
  on public.channel_message_receipts(user_id, read_at);

alter table public.channel_message_reactions enable row level security;
alter table public.channel_message_receipts enable row level security;
revoke all on public.channel_message_reactions from public, anon;
revoke all on public.channel_message_receipts from public, anon;

drop policy if exists channel_reactions_read_community_members on public.channel_message_reactions;
create policy channel_reactions_read_community_members
  on public.channel_message_reactions for select to authenticated
  using (exists (
    select 1 from public.channel_messages m
    join public.community_channels ch on ch.id = m.channel_id
    where m.id = message_id and (select private.is_community_member(ch.community_id))
  ));

drop policy if exists channel_reactions_insert_self on public.channel_message_reactions;
create policy channel_reactions_insert_self
  on public.channel_message_reactions for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.channel_messages m
      join public.community_channels ch on ch.id = m.channel_id
      where m.id = message_id
        and m.deleted_at is null
        and (select private.is_community_member(ch.community_id))
    )
  );

drop policy if exists channel_reactions_delete_self on public.channel_message_reactions;
create policy channel_reactions_delete_self
  on public.channel_message_reactions for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists channel_receipts_read_self on public.channel_message_receipts;
create policy channel_receipts_read_self
  on public.channel_message_receipts for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.channel_messages m
      join public.community_channels ch on ch.id = m.channel_id
      where m.id = message_id and m.sender_id = (select auth.uid())
        and (select private.is_community_member(ch.community_id))
    )
  );

drop policy if exists channel_receipts_insert_self on public.channel_message_receipts;
create policy channel_receipts_insert_self
  on public.channel_message_receipts for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.channel_messages m
      join public.community_channels ch on ch.id = m.channel_id
      where m.id = message_id
        and m.sender_id <> (select auth.uid())
        and m.deleted_at is null
        and (select private.is_community_member(ch.community_id))
    )
  );

drop policy if exists channel_receipts_update_self on public.channel_message_receipts;
create policy channel_receipts_update_self
  on public.channel_message_receipts for update to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.channel_messages m
      join public.community_channels ch on ch.id = m.channel_id
      where m.id = message_id and m.sender_id <> (select auth.uid())
        and m.deleted_at is null
        and (select private.is_community_member(ch.community_id))
    )
  )
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.channel_messages m
      join public.community_channels ch on ch.id = m.channel_id
      where m.id = message_id and m.sender_id <> (select auth.uid())
        and (select private.is_community_member(ch.community_id))
    )
  );

-- 5) Community events / meetups.
create table if not exists public.community_events (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.community_groups(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 100),
  description text not null default '' check (char_length(description) <= 2000),
  location text check (location is null or char_length(location) <= 240),
  starts_at timestamptz not null,
  ends_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint community_events_valid_range check (ends_at is null or ends_at > starts_at)
);
create index if not exists community_events_upcoming_idx
  on public.community_events(community_id, starts_at);

-- Keep event ownership/community stable and maintain updated_at server-side.
create or replace function private.guard_community_event_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.community_id is distinct from old.community_id
     or new.created_by is distinct from old.created_by
     or new.created_at is distinct from old.created_at then
    raise exception 'Community event ownership and creation fields are immutable';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function private.guard_community_event_update() from public, anon, authenticated;
drop trigger if exists community_events_guard_update on public.community_events;
create trigger community_events_guard_update
before update on public.community_events
for each row execute function private.guard_community_event_update();

alter table public.community_events enable row level security;
revoke all on public.community_events from public, anon;

drop policy if exists community_events_read_members on public.community_events;
create policy community_events_read_members
  on public.community_events for select to authenticated
  using ((select private.is_community_member(community_id)));

drop policy if exists community_events_insert_moderators on public.community_events;
create policy community_events_insert_moderators
  on public.community_events for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (select private.has_community_role(
      community_id, array['owner','admin','moderator']::text[]
    ))
  );

drop policy if exists community_events_update_moderators on public.community_events;
create policy community_events_update_moderators
  on public.community_events for update to authenticated
  using ((select private.has_community_role(
    community_id, array['owner','admin','moderator']::text[]
  )))
  with check ((select private.has_community_role(
    community_id, array['owner','admin','moderator']::text[]
  )));

drop policy if exists community_events_delete_moderators on public.community_events;
create policy community_events_delete_moderators
  on public.community_events for delete to authenticated
  using ((select private.has_community_role(
    community_id, array['owner','admin','moderator']::text[]
  )));

-- Realtime subscriptions for the new Community surfaces. All tables have
-- primary keys and RLS policies; clients must still subscribe as authenticated.
alter publication supabase_realtime
  add table public.community_conversations,
             public.channel_message_reactions,
             public.channel_message_receipts,
             public.community_events;

-- Explicit Data API grants; RLS remains the row-level boundary.
grant select on public.community_conversations to authenticated;
grant select, insert, update, delete on public.community_events to authenticated;
grant select, insert, delete on public.channel_message_reactions to authenticated;
grant select, insert, update on public.channel_message_receipts to authenticated;

commit;

-- Follow-up review required before applying:
-- * Validate existing Data API default grants and storage bucket policies.
-- * Decide whether regular Community members may create linked groups (current draft: moderators+).
-- * Decide whether channel media needs a dedicated private bucket or reuses existing chat-media.
-- * Test cross-Community IDs, banned users, removed members, role changes, and concurrent group creation.
-- * Configure Realtime publication for the two new receipt/reaction tables and events only if needed.
-- * Run Supabase security/performance advisors and authenticated/anonymous integration tests.
