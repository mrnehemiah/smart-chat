-- Prevent clients from changing the identity/scope of an existing call or invitation.
create or replace function public.prevent_call_identity_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'call_sessions' then
    if new.id is distinct from old.id
      or new.conversation_id is distinct from old.conversation_id
      or new.created_by is distinct from old.created_by
      or new.call_type is distinct from old.call_type
      or new.room_name is distinct from old.room_name
      or new.created_at is distinct from old.created_at then
      raise exception 'Call identity fields are immutable';
    end if;
  elsif tg_table_name = 'call_participants' then
    if new.session_id is distinct from old.session_id
      or new.user_id is distinct from old.user_id
      or new.invited_at is distinct from old.invited_at then
      raise exception 'Call invitation identity fields are immutable';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_call_identity_change() from public;

drop trigger if exists prevent_call_session_identity_change on public.call_sessions;
create trigger prevent_call_session_identity_change
before update on public.call_sessions
for each row execute function public.prevent_call_identity_change();

drop trigger if exists prevent_call_participant_identity_change on public.call_participants;
create trigger prevent_call_participant_identity_change
before update on public.call_participants
for each row execute function public.prevent_call_identity_change();
