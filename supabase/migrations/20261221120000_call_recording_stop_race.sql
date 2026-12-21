-- Make stop claims idempotent and distinguish a claimed stop from a concurrent stop.
-- A null Egress ID is not proof that Egress is stopped: StartEgress may still be in flight.
drop function if exists public.claim_call_recording_stop(uuid,text);

create function public.claim_call_recording_stop(p_recording_id uuid,p_reason text)
returns jsonb
language plpgsql
security definer
set search_path=''
as $$
declare
  v_egress text;
  v_status text;
begin
  update public.call_recordings
  set status='stopping',
      stop_reason=coalesce(p_reason,stop_reason),
      updated_at=now()
  where id=p_recording_id
    and status in ('recording','stop_requested','starting')
  returning egress_id into v_egress;

  if found then
    return jsonb_build_object(
      'claimed', true,
      'status', 'stopping',
      'egress_id', v_egress
    );
  end if;

  select status,egress_id into v_status,v_egress
  from public.call_recordings
  where id=p_recording_id;

  if not found then
    return jsonb_build_object('claimed', false, 'status', 'not_found');
  end if;

  return jsonb_build_object(
    'claimed', false,
    'status', v_status,
    'egress_id', v_egress
  );
end;
$$;

revoke all on function public.claim_call_recording_stop(uuid,text) from public,anon,authenticated;
grant execute on function public.claim_call_recording_stop(uuid,text) to service_role;
