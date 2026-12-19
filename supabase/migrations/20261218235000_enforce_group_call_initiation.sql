-- Enforce per-group call initiation permissions in the existing call RPC.
-- Direct conversations have no group_settings row and keep their current behavior.
do $guard$
begin
  if to_regclass('public.group_settings') is null
     or to_regprocedure('private.is_conversation_admin(uuid)') is null then
    raise exception 'Groups Phase 1 must be installed before call-initiation enforcement';
  end if;
end;
$guard$;

create or replace function public.start_call(
  p_conversation_id uuid,
  p_call_type text
)
returns table(session_id uuid, room_name text)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_session_id uuid := gen_random_uuid();
  v_room_name text := 'sc-' || replace(gen_random_uuid()::text, '-', '');
  v_is_group boolean := false;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_conversation_id is null or p_call_type is null
     or p_call_type not in ('voice','video') then
    raise exception 'Invalid conversation or call type' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = v_user_id
  ) then
    raise exception 'Conversation membership required' using errcode = '42501';
  end if;

  select exists (
    select 1 from public.group_settings gs
    where gs.conversation_id = p_conversation_id
  ) into v_is_group;

  if v_is_group and exists (
    select 1 from public.group_settings gs
    where gs.conversation_id = p_conversation_id
      and gs.call_initiation = 'admins_only'
  ) and not private.is_conversation_admin(p_conversation_id) then
    raise exception 'Only group admins can start calls in this group' using errcode = '42501';
  end if;

  insert into public.call_sessions (
    id, conversation_id, created_by, call_type, status, room_name
  )
  values (
    v_session_id, p_conversation_id, v_user_id, p_call_type, 'ringing', v_room_name
  );

  insert into public.call_participants (session_id, user_id, status, joined_at)
  select
    v_session_id,
    cm.user_id,
    case when cm.user_id = v_user_id then 'accepted' else 'ringing' end,
    case when cm.user_id = v_user_id then now() else null end
  from public.conversation_members cm
  where cm.conversation_id = p_conversation_id;

  return query select v_session_id, v_room_name;
end;
$function$;

revoke all on function public.start_call(uuid,text) from public, anon;
grant execute on function public.start_call(uuid,text) to authenticated;
