-- Serialize approvals per account so simultaneous pairing attempts cannot exceed four active devices.
create or replace function public.approve_linked_device_pairing(
  p_code_hash text,
  p_user_id uuid
)
returns table (pairing_id uuid, device_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pairing public.device_pairing_requests%rowtype;
  v_device_count integer;
begin
  if p_code_hash is null or p_code_hash !~ '^[a-f0-9]{64}$' or p_user_id is null then
    raise exception 'invalid_pairing_request';
  end if;

  -- Lock the account row: all approvals for one account serialize here.
  perform 1 from auth.users where id = p_user_id for update;
  if not found then
    raise exception 'account_not_found';
  end if;

  select *
    into v_pairing
    from public.device_pairing_requests
   where code_hash = p_code_hash
     and status = 'pending'
     and expires_at > pg_catalog.now()
   for update;

  if not found then
    return;
  end if;

  select count(*)::integer
    into v_device_count
    from public.linked_devices
   where user_id = p_user_id
     and revoked_at is null;

  if v_device_count >= 4 then
    raise exception 'linked_device_limit_reached';
  end if;

  update public.device_pairing_requests
     set status = 'approved',
         approved_by = p_user_id,
         approved_at = pg_catalog.now()
   where id = v_pairing.id
     and status = 'pending';

  return query select v_pairing.id, v_pairing.device_name;
end;
$$;

revoke all on function public.approve_linked_device_pairing(text, uuid) from public, anon, authenticated;
grant execute on function public.approve_linked_device_pairing(text, uuid) to service_role;
