-- Prevent clients from changing call identity/scope and enforce server-timestamped state transitions.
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

    if new.status is distinct from old.status then
      if not (
        (old.status = 'ringing' and new.status in ('active','ended','missed','declined','cancelled'))
        or (old.status = 'active' and new.status = 'ended')
      ) then
        raise exception 'Invalid call status transition: % -> %', old.status, new.status;
      end if;

      if new.status = 'active' then
        new.started_at := coalesce(old.started_at, now());
        new.ended_at := null;
      elsif new.status in ('ended','missed','declined','cancelled') then
        new.started_at := old.started_at;
        new.ended_at := now();
      end if;
    elsif new.started_at is distinct from old.started_at
       or new.ended_at is distinct from old.ended_at then
      raise exception 'Call timestamps are managed by the database';
    end if;

  elsif tg_table_name = 'call_participants' then
    if new.session_id is distinct from old.session_id
      or new.user_id is distinct from old.user_id
      or new.invited_at is distinct from old.invited_at then
      raise exception 'Call invitation identity fields are immutable';
    end if;

    if new.status is distinct from old.status then
      if not (
        (old.status = 'invited' and new.status in ('ringing','accepted','declined','missed'))
        or (old.status = 'ringing' and new.status in ('accepted','declined','missed'))
        or (old.status = 'accepted' and new.status = 'left')
      ) then
        raise exception 'Invalid participant status transition: % -> %', old.status, new.status;
      end if;

      if new.status = 'accepted' then
        new.joined_at := coalesce(old.joined_at, now());
        new.left_at := null;
      elsif new.status in ('declined','missed','left') then
        new.joined_at := old.joined_at;
        new.left_at := now();
      else
        new.joined_at := old.joined_at;
        new.left_at := old.left_at;
      end if;
    elsif new.joined_at is distinct from old.joined_at
       or new.left_at is distinct from old.left_at then
      raise exception 'Participant timestamps are managed by the database';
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
