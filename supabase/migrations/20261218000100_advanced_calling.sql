-- SmartChat advanced calling: durable call sessions and participant invitations.
-- Apply only after the migration has been reviewed and explicitly approved.
create table if not exists public.call_sessions (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete restrict,
  call_type text not null check (call_type in ('voice','video')),
  status text not null default 'ringing' check (status in ('ringing','active','ended','missed','declined','cancelled')),
  room_name text not null unique,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ended_at timestamptz,
  constraint call_sessions_time_order check (ended_at is null or started_at is null or ended_at >= started_at)
);

create table if not exists public.call_participants (
  session_id uuid not null references public.call_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'invited' check (status in ('invited','ringing','accepted','declined','missed','left')),
  invited_at timestamptz not null default now(),
  joined_at timestamptz,
  left_at timestamptz,
  primary key (session_id, user_id),
  constraint call_participants_time_order check (left_at is null or joined_at is null or left_at >= joined_at)
);

create index if not exists call_sessions_conversation_created_idx
  on public.call_sessions (conversation_id, created_at desc);
create index if not exists call_participants_user_invited_idx
  on public.call_participants (user_id, invited_at desc);

alter table public.call_sessions enable row level security;
alter table public.call_participants enable row level security;

grant select, insert, update on public.call_sessions to authenticated;
grant select, insert, update on public.call_participants to authenticated;

drop policy if exists "Members can read conversation calls" on public.call_sessions;
create policy "Members can read conversation calls"
on public.call_sessions for select to authenticated
using (
  exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = call_sessions.conversation_id
      and cm.user_id = (select auth.uid())
  )
);

drop policy if exists "Conversation members can start calls" on public.call_sessions;
create policy "Conversation members can start calls"
on public.call_sessions for insert to authenticated
with check (
  created_by = (select auth.uid())
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = call_sessions.conversation_id
      and cm.user_id = (select auth.uid())
  )
);

drop policy if exists "Call creator can update call session" on public.call_sessions;
create policy "Call creator can update call session"
on public.call_sessions for update to authenticated
using (created_by = (select auth.uid()))
with check (created_by = (select auth.uid()));

drop policy if exists "Conversation members can read call participants" on public.call_participants;
create policy "Conversation members can read call participants"
on public.call_participants for select to authenticated
using (
  exists (
    select 1
    from public.call_sessions cs
    join public.conversation_members cm on cm.conversation_id = cs.conversation_id
    where cs.id = call_participants.session_id
      and cm.user_id = (select auth.uid())
  )
);

drop policy if exists "Call creator can invite conversation members" on public.call_participants;
create policy "Call creator can invite conversation members"
on public.call_participants for insert to authenticated
with check (
  exists (
    select 1
    from public.call_sessions cs
    join public.conversation_members cm on cm.conversation_id = cs.conversation_id
    where cs.id = call_participants.session_id
      and cs.created_by = (select auth.uid())
      and cm.user_id = call_participants.user_id
  )
);

drop policy if exists "Participants can update their own call status" on public.call_participants;
create policy "Participants can update their own call status"
on public.call_participants for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));


-- Atomic call creation: creator is a participant and every current conversation
-- member receives an invitation in the same transaction.
create or replace function public.start_call(p_conversation_id uuid, p_call_type text)
returns table (session_id uuid, room_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_session_id uuid := gen_random_uuid();
  v_room_name text := 'sc-' || replace(gen_random_uuid()::text, '-', '');
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_call_type not in ('voice','video') then
    raise exception 'Invalid call type';
  end if;
  if not exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = v_user_id
  ) then
    raise exception 'Conversation membership required';
  end if;

  insert into public.call_sessions (id, conversation_id, created_by, call_type, status, room_name)
  values (v_session_id, p_conversation_id, v_user_id, p_call_type, 'ringing', v_room_name);

  insert into public.call_participants (session_id, user_id, status, joined_at)
  select v_session_id, cm.user_id,
         case when cm.user_id = v_user_id then 'accepted' else 'ringing' end,
         case when cm.user_id = v_user_id then now() else null end
  from public.conversation_members cm
  where cm.conversation_id = p_conversation_id;

  return query select v_session_id, v_room_name;
end;
$$;

revoke all on function public.start_call(uuid, text) from public;
grant execute on function public.start_call(uuid, text) to authenticated;

-- Participants may accept/decline/miss/leave only their own invitation.
create or replace function public.respond_to_call(p_session_id uuid, p_response text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_response not in ('accepted','declined','missed','left') then
    raise exception 'Invalid response';
  end if;

  update public.call_participants cp
  set status = p_response
  where cp.session_id = p_session_id
    and cp.user_id = v_user_id;

  if not found then
    raise exception 'Call invitation not found';
  end if;

  if p_response = 'accepted' then
    update public.call_sessions cs
    set status = 'active'
    where cs.id = p_session_id and cs.status = 'ringing';
  end if;
end;
$$;

revoke all on function public.respond_to_call(uuid, text) from public;
grant execute on function public.respond_to_call(uuid, text) to authenticated;

create or replace function public.end_call(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;
  update public.call_sessions cs
  set status = 'ended'
  where cs.id = p_session_id
    and cs.created_by = auth.uid()
    and cs.status in ('ringing','active');
  if not found then
    raise exception 'Call not found or caller permission denied';
  end if;
end;
$$;

revoke all on function public.end_call(uuid) from public;
grant execute on function public.end_call(uuid) to authenticated;
