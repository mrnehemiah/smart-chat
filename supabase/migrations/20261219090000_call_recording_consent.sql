-- Phase 3: consent-gated call recordings. Source migration only; not applied to production.
create table if not exists public.call_recordings (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.call_sessions(id) on delete cascade,
  requested_by uuid not null references auth.users(id) on delete restrict,
  status text not null default 'collecting_consent'
    check (status in ('collecting_consent','approved','starting','recording','stop_requested','stopping','stopped','declined','failed')),
  egress_id text unique,
  storage_bucket text not null default 'call-recordings',
  object_path text,
  stop_reason text,
  started_at timestamptz,
  stopped_at timestamptz,
  retention_until timestamptz not null default (now() + interval '30 days'),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint call_recordings_time_order check (stopped_at is null or started_at is null or stopped_at >= started_at)
);
create unique index if not exists call_recordings_one_open_per_session
  on public.call_recordings(session_id)
  where status in ('collecting_consent','approved','starting','recording','stop_requested','stopping');
create index if not exists call_recordings_session_created_idx
  on public.call_recordings(session_id, created_at desc);

create table if not exists public.call_recording_consents (
  recording_id uuid not null references public.call_recordings(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  decision text not null default 'pending'
    check (decision in ('pending','accepted','declined','withdrawn')),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  primary key(recording_id,user_id)
);
create index if not exists call_recording_consents_user_idx
  on public.call_recording_consents(user_id, recording_id);

create table if not exists public.call_recording_audit (
  id bigint generated always as identity primary key,
  recording_id uuid not null references public.call_recordings(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  event text not null check (event in ('requested','consent_accepted','consent_declined','consent_withdrawn','egress_started','egress_stopped','egress_failed','late_join_blocked','recording_deleted')),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists call_recording_audit_recording_idx
  on public.call_recording_audit(recording_id, created_at);

alter table public.call_recordings enable row level security;
alter table public.call_recording_consents enable row level security;
alter table public.call_recording_audit enable row level security;
revoke all on public.call_recordings, public.call_recording_consents, public.call_recording_audit from public, anon, authenticated;
grant select on public.call_recordings, public.call_recording_consents to authenticated;

drop policy if exists "Call participants can read recording metadata" on public.call_recordings;
create policy "Call participants can read recording metadata"
on public.call_recordings for select to authenticated
using (exists (
  select 1 from public.call_participants cp
  where cp.session_id = call_recordings.session_id and cp.user_id = (select auth.uid())
));
drop policy if exists "Call participants can read recording consent state" on public.call_recording_consents;
create policy "Call participants can read recording consent state"
on public.call_recording_consents for select to authenticated
using (exists (
  select 1 from public.call_recordings cr
  join public.call_participants cp on cp.session_id = cr.session_id
  where cr.id = call_recording_consents.recording_id and cp.user_id = (select auth.uid())
));
drop policy if exists "Call participants and admins can read recording audit" on public.call_recording_audit;
create policy "Call participants and admins can read recording audit"
on public.call_recording_audit for select to authenticated
using (
  (auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','super_admin')
  or exists (
    select 1 from public.call_recordings cr
    join public.call_participants cp on cp.session_id = cr.session_id
    where cr.id = call_recording_audit.recording_id and cp.user_id = (select auth.uid())
  )
);

create or replace function public.request_call_recording(p_session_id uuid)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_user uuid := auth.uid(); v_recording uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.call_sessions cs join public.call_participants cp on cp.session_id=cs.id
    where cs.id=p_session_id and cs.status='active' and cp.user_id=v_user and cp.status='accepted') then
    raise exception 'Active call participation required';
  end if;
  insert into public.call_recordings(session_id,requested_by)
  values(p_session_id,v_user) returning id into v_recording;
  insert into public.call_recording_consents(recording_id,user_id,decision)
  select v_recording,cp.user_id,'pending'
  from public.call_participants cp
  where cp.session_id=p_session_id and cp.status='accepted';
  insert into public.call_recording_audit(recording_id,actor_id,event)
  values(v_recording,v_user,'requested');
  return v_recording;
end;
$$;
revoke all on function public.request_call_recording(uuid) from public,anon;
grant execute on function public.request_call_recording(uuid) to authenticated;

create or replace function public.respond_to_call_recording(p_recording_id uuid,p_decision text)
returns text language plpgsql security definer set search_path=''
as $$
declare v_user uuid := auth.uid(); v_status text; v_session uuid; v_all_accepted boolean;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_decision not in ('accepted','declined') then raise exception 'Invalid consent decision'; end if;
  select cr.status,cr.session_id into v_status,v_session
  from public.call_recordings cr
  join public.call_participants cp on cp.session_id=cr.session_id and cp.user_id=v_user and cp.status='accepted'
  where cr.id=p_recording_id for update of cr;
  if not found then raise exception 'Recording consent is unavailable'; end if;
  if v_status <> 'collecting_consent' then raise exception 'Consent window is closed'; end if;
  update public.call_recording_consents
  set decision=p_decision,responded_at=now()
  where recording_id=p_recording_id and user_id=v_user and decision='pending';
  if not found then raise exception 'Consent already submitted'; end if;
  if p_decision='declined' then
    update public.call_recordings set status='declined',stop_reason='participant_declined',updated_at=now() where id=p_recording_id;
    insert into public.call_recording_audit(recording_id,actor_id,event)
    values(p_recording_id,v_user,'consent_declined');
    return 'declined';
  end if;
  insert into public.call_recording_audit(recording_id,actor_id,event)
  values(p_recording_id,v_user,'consent_accepted');
  select not exists(select 1 from public.call_recording_consents c where c.recording_id=p_recording_id and c.decision<>'accepted')
  into v_all_accepted;
  if v_all_accepted then
    update public.call_recordings set status='approved',updated_at=now() where id=p_recording_id;
    return 'approved';
  end if;
  return 'collecting_consent';
end;
$$;
revoke all on function public.respond_to_call_recording(uuid,text) from public,anon;
grant execute on function public.respond_to_call_recording(uuid,text) to authenticated;

create or replace function public.withdraw_call_recording_consent(p_recording_id uuid)
returns text language plpgsql security definer set search_path=''
as $$
declare v_user uuid := auth.uid(); v_status text;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select cr.status into v_status from public.call_recordings cr
  join public.call_participants cp on cp.session_id=cr.session_id and cp.user_id=v_user and cp.status='accepted'
  where cr.id=p_recording_id for update of cr;
  if not found then raise exception 'Recording is unavailable'; end if;
  update public.call_recording_consents set decision='withdrawn',responded_at=now()
  where recording_id=p_recording_id and user_id=v_user and decision='accepted';
  if not found then raise exception 'No active consent to withdraw'; end if;
  update public.call_recordings set
    status=case when status in ('recording','starting','approved') then 'stop_requested' else 'declined' end,
    stop_reason='consent_withdrawn',updated_at=now()
  where id=p_recording_id and status in ('collecting_consent','recording','starting','approved');
  insert into public.call_recording_audit(recording_id,actor_id,event)
  values(p_recording_id,v_user,'consent_withdrawn');
  return case when v_status in ('recording','starting','approved') then 'stop_requested' else 'declined' end;
end;
$$;
revoke all on function public.withdraw_call_recording_consent(uuid) from public,anon;
grant execute on function public.withdraw_call_recording_consent(uuid) to authenticated;

-- Service-role-only transition helpers. The Edge Function performs the external Egress calls.
create or replace function public.claim_call_recording_start(p_recording_id uuid)
returns boolean language plpgsql security definer set search_path=''
as $$
declare v_count integer;
begin
  select count(*) into v_count from public.call_recording_consents
  where recording_id=p_recording_id and decision='accepted';
  if v_count=0 or exists(select 1 from public.call_recording_consents where recording_id=p_recording_id and decision<>'accepted') then return false; end if;
  update public.call_recordings set status='starting',updated_at=now()
  where id=p_recording_id and status='approved';
  return found;
end;
$$;
revoke all on function public.claim_call_recording_start(uuid) from public,anon,authenticated;
grant execute on function public.claim_call_recording_start(uuid) to service_role;

create or replace function public.mark_call_recording_started(p_recording_id uuid,p_egress_id text,p_object_path text)
returns void language plpgsql security definer set search_path=''
as $$
begin
  update public.call_recordings set status='recording',egress_id=p_egress_id,object_path=p_object_path,started_at=now(),updated_at=now()
  where id=p_recording_id and status='starting';
  if not found then raise exception 'Recording start transition rejected'; end if;
  insert into public.call_recording_audit(recording_id,event,details)
  values(p_recording_id,'egress_started',jsonb_build_object('egress_id',p_egress_id));
end;
$$;
revoke all on function public.mark_call_recording_started(uuid,text,text) from public,anon,authenticated;
grant execute on function public.mark_call_recording_started(uuid,text,text) to service_role;

create or replace function public.claim_call_recording_stop(p_recording_id uuid,p_reason text)
returns text language plpgsql security definer set search_path=''
as $$
declare v_egress text;
begin
  update public.call_recordings set status='stopping',stop_reason=coalesce(p_reason,stop_reason),updated_at=now()
  where id=p_recording_id and status in ('recording','stop_requested','starting')
  returning egress_id into v_egress;
  return v_egress;
end;
$$;
revoke all on function public.claim_call_recording_stop(uuid,text) from public,anon,authenticated;
grant execute on function public.claim_call_recording_stop(uuid,text) to service_role;

create or replace function public.mark_call_recording_stopped(p_recording_id uuid,p_failed boolean,p_reason text)
returns void language plpgsql security definer set search_path=''
as $$
begin
  update public.call_recordings set status=case when p_failed then 'failed' else 'stopped' end,
    stop_reason=coalesce(p_reason,stop_reason),stopped_at=now(),updated_at=now()
  where id=p_recording_id and status in ('stopping','starting','stop_requested','recording');
  insert into public.call_recording_audit(recording_id,event,details)
  values(p_recording_id,case when p_failed then 'egress_failed' else 'egress_stopped' end,jsonb_build_object('reason',p_reason));
end;
$$;
revoke all on function public.mark_call_recording_stopped(uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.mark_call_recording_stopped(uuid,boolean,text) to service_role;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('call-recordings','call-recordings',false,2147483648,array['video/mp4'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Call participants can view consented recordings" on storage.objects;
create policy "Call participants can view consented recordings"
on storage.objects for select to authenticated
using (
  bucket_id='call-recordings'
  and (
    (auth.jwt() -> 'app_metadata' ->> 'role') in ('admin','super_admin')
    or exists (
      select 1 from public.call_recordings cr
      join public.call_participants cp on cp.session_id=cr.session_id
      join public.call_recording_consents cc on cc.recording_id=cr.id and cc.user_id=cp.user_id
      where cr.storage_bucket=bucket_id
        and cr.object_path=name
        and cp.user_id=(select auth.uid())
        and cc.decision='accepted'
        and cr.status in ('recording','stopped')
        and cr.retention_until > now()
        and cr.deleted_at is null
    )
  )
);
-- Clients never upload, overwrite, or delete recording objects directly. Egress uses private S3 credentials.

-- Publish recording metadata for the in-call consent/status UI.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='call_recordings'
  ) then
    alter publication supabase_realtime add table public.call_recordings;
  end if;
end;
$$;
