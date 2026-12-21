-- Distributed fixed-window rate limiting for linked-device pairing actions.
create table if not exists public.linked_device_pairing_rate_limits (
  bucket_key text primary key,
  window_started_at timestamptz not null,
  attempts integer not null check (attempts >= 0),
  updated_at timestamptz not null default pg_catalog.now()
);

alter table public.linked_device_pairing_rate_limits enable row level security;
revoke all on public.linked_device_pairing_rate_limits from public, anon, authenticated;
grant all on public.linked_device_pairing_rate_limits to service_role;

create or replace function public.consume_linked_device_pairing_rate_limit(
  p_bucket_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.now();
  v_allowed boolean;
begin
  if p_bucket_key is null or p_bucket_key !~ '^[a-f0-9]{64}$'
     or p_limit < 1 or p_limit > 1000
     or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'invalid_rate_limit_parameters';
  end if;

  insert into public.linked_device_pairing_rate_limits(bucket_key, window_started_at, attempts, updated_at)
  values (p_bucket_key, v_now, 1, v_now)
  on conflict (bucket_key) do update
    set window_started_at = case
          when public.linked_device_pairing_rate_limits.window_started_at
               + pg_catalog.make_interval(secs => p_window_seconds) <= v_now
          then v_now else public.linked_device_pairing_rate_limits.window_started_at end,
        attempts = case
          when public.linked_device_pairing_rate_limits.window_started_at
               + pg_catalog.make_interval(secs => p_window_seconds) <= v_now
          then 1 else public.linked_device_pairing_rate_limits.attempts + 1 end,
        updated_at = v_now
  returning attempts <= p_limit into v_allowed;

  return coalesce(v_allowed, false);
end;
$$;

revoke all on function public.consume_linked_device_pairing_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_linked_device_pairing_rate_limit(text, integer, integer) to service_role;
