-- Match a user's explicitly selected phone contacts to Smart Chat accounts.
-- Raw contact numbers are never persisted. Only aggregate lookup throttling metadata is stored.

create table if not exists private.contact_lookup_limits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null default 0 check (request_count >= 0)
);

alter table private.contact_lookup_limits enable row level security;
revoke all on table private.contact_lookup_limits from public, anon, authenticated;

create or replace function public.match_smartchat_contacts(
  p_user_id uuid,
  p_phone_numbers text[]
)
returns table (
  matched_phone text,
  id uuid,
  display_name text,
  username text,
  avatar_url text,
  avatar_path text,
  is_online boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_requests integer;
  v_count integer;
begin
  if p_user_id is null then
    raise exception 'Authenticated user is required' using errcode = '28000';
  end if;

  v_count := coalesce(cardinality(p_phone_numbers), 0);
  if v_count < 1 or v_count > 100 then
    raise exception 'Choose between 1 and 100 contacts' using errcode = '22023';
  end if;

  if exists (
    select 1
    from unnest(p_phone_numbers) as item(phone)
    where item.phone is null
       or item.phone !~ '^\\+[1-9][0-9]{7,14}$'
  ) then
    raise exception 'Phone numbers must use international E.164 format' using errcode = '22023';
  end if;

  insert into private.contact_lookup_limits(user_id, window_started_at, request_count)
  values (p_user_id, date_trunc('hour', now()), 1)
  on conflict (user_id) do update
    set request_count = case
      when private.contact_lookup_limits.window_started_at < date_trunc('hour', now()) then 1
      else private.contact_lookup_limits.request_count + 1
    end,
    window_started_at = case
      when private.contact_lookup_limits.window_started_at < date_trunc('hour', now()) then date_trunc('hour', now())
      else private.contact_lookup_limits.window_started_at
    end
  returning request_count into v_requests;

  if v_requests > 12 then
    raise exception 'Contact lookup limit reached. Try again later.' using errcode = 'P0001';
  end if;

  return query
    select u.phone::text, p.id, p.display_name, p.username, p.avatar_url,
           p.avatar_path, p.is_online
    from auth.users as u
    join public.public_profiles as p on p.id = u.id
    where u.id <> p_user_id
      and u.phone = any (p_phone_numbers)
    limit 100;
end;
$$;

revoke all on function public.match_smartchat_contacts(uuid, text[]) from public, anon, authenticated;
grant execute on function public.match_smartchat_contacts(uuid, text[]) to service_role;
