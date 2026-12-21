-- Server-backed disappearing messages for Smart Chat.
alter table public.messages add column if not exists expires_at timestamptz;
create table if not exists public.conversation_disappearing_settings (
 conversation_id uuid primary key references public.conversations(id) on delete cascade,
 duration_seconds integer not null default 0 check (duration_seconds in (0,300,3600,86400,604800,2592000,7776000)),
 updated_by uuid not null references auth.users(id),
 updated_at timestamptz not null default now()
);
alter table public.conversation_disappearing_settings enable row level security;
revoke all on public.conversation_disappearing_settings from anon;
grant select,insert,update on public.conversation_disappearing_settings to authenticated;
drop policy if exists "Conversation members read disappearing settings" on public.conversation_disappearing_settings;
create policy "Conversation members read disappearing settings" on public.conversation_disappearing_settings for select to authenticated using (private.is_conversation_member(conversation_id));
drop policy if exists "Conversation members create disappearing settings" on public.conversation_disappearing_settings;
create policy "Conversation members create disappearing settings" on public.conversation_disappearing_settings for insert to authenticated with check (updated_by=(select auth.uid()) and private.is_conversation_member(conversation_id));
drop policy if exists "Conversation members update disappearing settings" on public.conversation_disappearing_settings;
create policy "Conversation members update disappearing settings" on public.conversation_disappearing_settings for update to authenticated using (private.is_conversation_member(conversation_id)) with check (updated_by=(select auth.uid()) and private.is_conversation_member(conversation_id));
create or replace function private.apply_disappearing_message_expiry() returns trigger language plpgsql set search_path='' as $$
declare v_duration integer;
begin
 select duration_seconds into v_duration from public.conversation_disappearing_settings where conversation_id=new.conversation_id;
 if coalesce(v_duration,0)>0 then new.expires_at:=coalesce(new.expires_at,new.created_at+make_interval(secs=>v_duration)); else new.expires_at:=null; end if;
 return new;
end; $$;
drop trigger if exists messages_apply_disappearing_expiry on public.messages;
create trigger messages_apply_disappearing_expiry before insert on public.messages for each row execute function private.apply_disappearing_message_expiry();
drop policy if exists "conversation members read messages" on public.messages;
create policy "conversation members read messages" on public.messages for select to authenticated using (
 private.is_conversation_member(conversation_id) and (expires_at is null or expires_at>now()) and
 (not exists(select 1 from public.group_settings gs where gs.conversation_id=messages.conversation_id and gs.history_visibility='new_only')
 or exists(select 1 from public.conversation_members cm where cm.conversation_id=messages.conversation_id and cm.user_id=(select auth.uid()) and messages.created_at>=cm.joined_at))
);
create or replace function private.expire_disappearing_messages() returns integer language plpgsql security definer set search_path='' as $$
declare v_count integer;
begin
 update public.messages set deleted_at=coalesce(deleted_at,now()),body=null,media_path=null,media_name=null,media_mime_type=null,media_size_bytes=null
 where expires_at is not null and expires_at<=now() and deleted_at is null;
 get diagnostics v_count=row_count; return v_count;
end; $$;
revoke all on function private.expire_disappearing_messages() from public,anon,authenticated;
do $$ begin
 if not exists(select 1 from cron.job where jobname='smartchat-expire-messages-every-minute') then
  perform cron.schedule('smartchat-expire-messages-every-minute','* * * * *','select private.expire_disappearing_messages();');
 end if;
end; $$;
