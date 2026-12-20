-- Linked Devices: secure one-time pairing registry and device inventory.
-- Additive migration. Do not apply to production until the user explicitly approves.

create table if not exists public.user_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_name text not null check (char_length(btrim(device_name)) between 1 and 100),
  device_type text not null default 'Desktop' check (device_type in ('Desktop','Web browser','Tablet')),
  browser text not null default '',
  platform text not null default '',
  device_fingerprint_hash text not null check (char_length(device_fingerprint_hash) between 32 and 128),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (user_id, device_fingerprint_hash)
);
alter table public.user_devices add column if not exists device_type text not null default 'Desktop';
alter table public.user_devices add column if not exists browser text not null default '';
alter table public.user_devices add column if not exists platform text not null default '';
alter table public.user_devices add column if not exists device_fingerprint_hash text;
create index if not exists user_devices_user_active_idx
  on public.user_devices(user_id, last_seen_at desc) where revoked_at is null;
alter table public.user_devices enable row level security;
revoke all on table public.user_devices from anon, authenticated;
grant select on table public.user_devices to authenticated;
drop policy if exists "Users view their registered devices" on public.user_devices;
create policy "Users view their registered devices"
on public.user_devices for select to authenticated
using (user_id = (select auth.uid()));

create table if not exists public.linked_device_pairings (
  id uuid primary key,
  code_hash text not null unique,
  device_name text not null,
  device_type text not null check (device_type in ('Desktop','Web browser','Tablet')),
  browser text not null default '',
  platform text not null default '',
  device_fingerprint_hash text not null check (char_length(device_fingerprint_hash) between 32 and 128),
  user_id uuid references auth.users(id) on delete cascade,
  device_id uuid references public.user_devices(id) on delete set null,
  token_hash text,
  status text not null default 'pending' check (status in ('pending','approved','completed','cancelled','expired')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists linked_device_pairings_expiry_idx
  on public.linked_device_pairings(expires_at);
alter table public.linked_device_pairings enable row level security;
revoke all on table public.linked_device_pairings from public, anon, authenticated;

create or replace function public.approve_linked_device_pairing(
  p_pair_id uuid,
  p_code_hash text,
  p_user_id uuid,
  p_token_hash text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pair public.linked_device_pairings%rowtype;
  v_device_id uuid;
  v_active_count integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_user_id::text, 0));
  select * into v_pair
  from public.linked_device_pairings
  where id = p_pair_id and code_hash = p_code_hash
  for update;

  if v_pair.id is null or v_pair.status <> 'pending' or v_pair.expires_at <= pg_catalog.now() then
    raise exception 'Linking code is invalid or expired' using errcode = '22023';
  end if;

  update public.user_devices
  set revoked_at = pg_catalog.now()
  where user_id = p_user_id
    and revoked_at is null
    and last_seen_at < pg_catalog.now() - interval '14 days';

  select count(*) into v_active_count
  from public.user_devices
  where user_id = p_user_id and revoked_at is null;

  if v_active_count >= 4 and not exists (
    select 1 from public.user_devices
    where user_id = p_user_id
      and device_fingerprint_hash = v_pair.device_fingerprint_hash
      and revoked_at is null
  ) then
    raise exception 'You can link up to four additional devices' using errcode = '54000';
  end if;

  insert into public.user_devices (
    user_id, device_name, device_type, browser, platform,
    device_fingerprint_hash, last_seen_at, created_at, revoked_at
  ) values (
    p_user_id, v_pair.device_name, v_pair.device_type, v_pair.browser, v_pair.platform,
    v_pair.device_fingerprint_hash, pg_catalog.now(), pg_catalog.now(), null
  )
  on conflict (user_id, device_fingerprint_hash) do update
    set device_name = excluded.device_name,
        device_type = excluded.device_type,
        browser = excluded.browser,
        platform = excluded.platform,
        last_seen_at = pg_catalog.now(),
        revoked_at = null
  returning id into v_device_id;

  update public.linked_device_pairings
  set user_id = p_user_id,
      device_id = v_device_id,
      token_hash = p_token_hash,
      status = 'approved',
      expires_at = pg_catalog.now() + interval '2 minutes'
  where id = p_pair_id;

  return v_device_id;
end;
$$;

create or replace function public.consume_linked_device_pairing(
  p_pair_id uuid,
  p_code_hash text
) returns table(token_hash text, user_id uuid, device_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with candidate as (
    select p.id, p.token_hash as saved_token_hash, p.user_id as saved_user_id, p.device_id as saved_device_id
    from public.linked_device_pairings p
    where p.id = p_pair_id
      and p.code_hash = p_code_hash
      and p.status = 'approved'
      and p.expires_at > pg_catalog.now()
      and p.token_hash is not null
    for update
  ), consumed as (
    update public.linked_device_pairings p
    set status = 'completed', token_hash = null, completed_at = pg_catalog.now()
    from candidate c
    where p.id = c.id
    returning c.saved_token_hash, c.saved_user_id, c.saved_device_id
  )
  select consumed.saved_token_hash, consumed.saved_user_id, consumed.saved_device_id from consumed;
end;
$$;

create or replace function public.cleanup_linked_device_pairings()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.linked_device_pairings
  where expires_at < pg_catalog.now() - interval '10 minutes'
     or status in ('completed','cancelled','expired')
        and created_at < pg_catalog.now() - interval '1 day';

  update public.user_devices
  set revoked_at = pg_catalog.now()
  where revoked_at is null
    and last_seen_at < pg_catalog.now() - interval '14 days';
end;
$$;

revoke all on function public.approve_linked_device_pairing(uuid,text,uuid,text) from public, anon, authenticated;
revoke all on function public.consume_linked_device_pairing(uuid,text) from public, anon, authenticated;
revoke all on function public.cleanup_linked_device_pairings() from public, anon, authenticated;
grant execute on function public.approve_linked_device_pairing(uuid,text,uuid,text) to service_role;
grant execute on function public.consume_linked_device_pairing(uuid,text) to service_role;
grant execute on function public.cleanup_linked_device_pairings() to service_role;
