-- Smart Chat Groups Phase 2: safe public-group join requests.
-- Additive migration. Merge does not apply this migration to Supabase production.

do $guard$
begin
  if to_regclass('public.group_settings') is null
     or to_regprocedure('private.is_conversation_member(uuid)') is null
     or to_regprocedure('private.is_conversation_admin(uuid)') is null then
    raise exception 'Groups Phase 1 must be installed before join requests';
  end if;
end;
$guard$;

create table if not exists public.group_join_requests (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  requester_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','approved','rejected','cancelled')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  review_note text,
  updated_at timestamptz not null default now()
);

create unique index if not exists group_join_requests_one_pending_idx
  on public.group_join_requests (conversation_id, requester_id)
  where status = 'pending';

create index if not exists group_join_requests_admin_queue_idx
  on public.group_join_requests (conversation_id, requested_at desc)
  where status = 'pending';

create index if not exists group_join_requests_user_recent_idx
  on public.group_join_requests (requester_id, requested_at desc);

alter table public.group_join_requests enable row level security;
revoke all on table public.group_join_requests from public, anon, authenticated;
grant select on table public.group_join_requests to authenticated;

drop policy if exists "Requesters and group admins read join requests" on public.group_join_requests;
create policy "Requesters and group admins read join requests"
on public.group_join_requests for select to authenticated
using (
  requester_id = (select auth.uid())
  or private.is_conversation_admin(conversation_id)
);

create or replace function public.request_smartchat_group_join(p_conversation_id uuid)
returns table(request_status text, request_id uuid)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_visibility text;
  v_join_policy text;
  v_request_id uuid;
  v_status text;
  v_recent_count integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_conversation_id is null then
    raise exception 'Group is required' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text, 0));

  select gs.visibility, gs.join_policy
    into v_visibility, v_join_policy
  from public.group_settings gs
  join public.conversations c on c.id = gs.conversation_id
  where gs.conversation_id = p_conversation_id
    and c.type = 'group';

  if not found or v_visibility <> 'public' then
    raise exception 'This group is not open for public join requests' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = v_user_id
  ) then
    return query select 'already_member'::text, null::uuid;
    return;
  end if;

  select gjr.id, gjr.status into v_request_id, v_status
  from public.group_join_requests gjr
  where gjr.conversation_id = p_conversation_id
    and gjr.requester_id = v_user_id
    and gjr.status = 'pending'
  limit 1;

  if v_request_id is not null then
    return query select v_status, v_request_id;
    return;
  end if;

  if exists (
    select 1 from public.group_join_requests gjr
    where gjr.conversation_id = p_conversation_id
      and gjr.requester_id = v_user_id
      and gjr.status = 'rejected'
      and gjr.reviewed_at > now() - interval '24 hours'
  ) then
    raise exception 'Please wait 24 hours before requesting this group again' using errcode = '42501';
  end if;

  select count(*) into v_recent_count
  from public.group_join_requests gjr
  where gjr.requester_id = v_user_id
    and gjr.requested_at > now() - interval '1 hour';

  if v_recent_count >= 10 then
    raise exception 'Join request rate limit reached; try again later' using errcode = '42900';
  end if;

  if v_join_policy = 'instant' then
    insert into public.conversation_members (conversation_id, user_id, role, added_by)
    values (p_conversation_id, v_user_id, 'member', v_user_id)
    on conflict (conversation_id, user_id) do nothing;
    return query select 'joined'::text, null::uuid;
    return;
  end if;

  insert into public.group_join_requests (conversation_id, requester_id)
  values (p_conversation_id, v_user_id)
  returning id into v_request_id;

  return query select 'pending'::text, v_request_id;
end;
$function$;

create or replace function public.review_smartchat_group_join_request(
  p_request_id uuid,
  p_decision text,
  p_review_note text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_conversation_id uuid;
  v_requester_id uuid;
  v_status text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_request_id is null or p_decision is null
     or p_decision not in ('approved','rejected') then
    raise exception 'Invalid join request decision' using errcode = '22023';
  end if;

  select gjr.conversation_id, gjr.requester_id, gjr.status
    into v_conversation_id, v_requester_id, v_status
  from public.group_join_requests gjr
  where gjr.id = p_request_id
  for update;

  if not found or not private.is_conversation_admin(v_conversation_id) then
    raise exception 'Group administrator permission required' using errcode = '42501';
  end if;
  if v_status <> 'pending' then
    raise exception 'Join request has already been reviewed' using errcode = '55000';
  end if;

  update public.group_join_requests
  set status = p_decision,
      reviewed_at = now(),
      reviewed_by = v_user_id,
      review_note = left(nullif(btrim(p_review_note), ''), 500),
      updated_at = now()
  where id = p_request_id;

  if p_decision = 'approved' then
    insert into public.conversation_members (conversation_id, user_id, role, added_by)
    values (v_conversation_id, v_requester_id, 'member', v_user_id)
    on conflict (conversation_id, user_id) do nothing;
  end if;

  return true;
end;
$function$;

create or replace function public.cancel_smartchat_group_join_request(p_request_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_rows integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_request_id is null then
    raise exception 'Join request is required' using errcode = '22023';
  end if;

  update public.group_join_requests
  set status = 'cancelled', updated_at = now()
  where id = p_request_id
    and requester_id = v_user_id
    and status = 'pending';

  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$function$;

revoke all on function public.request_smartchat_group_join(uuid) from public, anon;
revoke all on function public.review_smartchat_group_join_request(uuid,text,text) from public, anon;
revoke all on function public.cancel_smartchat_group_join_request(uuid) from public, anon;
grant execute on function public.request_smartchat_group_join(uuid) to authenticated;
grant execute on function public.review_smartchat_group_join_request(uuid,text,text) to authenticated;
grant execute on function public.cancel_smartchat_group_join_request(uuid) to authenticated;
