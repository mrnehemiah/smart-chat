create or replace function public.create_direct_conversation(p_other_user uuid)
returns uuid language plpgsql security definer set search_path to ''
as $function$
declare v_uid uuid := auth.uid(); v_conversation_id uuid;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_other_user is null or p_other_user = v_uid then raise exception 'Invalid conversation participant' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles p where p.id = p_other_user) then raise exception 'User not found' using errcode = 'P0002'; end if;
  if exists (select 1 from public.profile_blocks b where
    (b.blocker_id = v_uid and b.blocked_id = p_other_user) or
    (b.blocker_id = p_other_user and b.blocked_id = v_uid)) then
    raise exception 'This user cannot be contacted because a block is active' using errcode = '42501';
  end if;
  select c.id into v_conversation_id
  from public.conversations c
  join public.conversation_members mine on mine.conversation_id=c.id and mine.user_id=v_uid
  join public.conversation_members theirs on theirs.conversation_id=c.id and theirs.user_id=p_other_user
  where c.type='direct' limit 1;
  if v_conversation_id is not null then return v_conversation_id; end if;
  insert into public.conversations(type,created_by) values('direct',v_uid) returning id into v_conversation_id;
  insert into public.conversation_members(conversation_id,user_id,role,added_by)
  values (v_conversation_id,v_uid,'owner',v_uid),(v_conversation_id,p_other_user,'member',v_uid);
  return v_conversation_id;
end;
$function$;

drop policy if exists "members send as themselves" on public.messages;
create policy "members send as themselves" on public.messages for insert to authenticated
with check (
  sender_id=(select auth.uid())
  and private.is_conversation_member(conversation_id)
  and (
    not exists (select 1 from public.group_settings gs
      where gs.conversation_id=messages.conversation_id and gs.message_policy='admins_only')
    or private.is_conversation_admin(conversation_id)
  )
  and not exists (
    select 1 from public.conversations c
    join public.conversation_members peer on peer.conversation_id=c.id and peer.user_id<>(select auth.uid())
    join public.profile_blocks b
      on (b.blocker_id=peer.user_id and b.blocked_id=(select auth.uid()))
      or (b.blocker_id=(select auth.uid()) and b.blocked_id=peer.user_id)
    where c.id=messages.conversation_id and c.type='direct'
  )
);