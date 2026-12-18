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
