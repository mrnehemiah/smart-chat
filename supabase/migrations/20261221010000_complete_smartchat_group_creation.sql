-- Complete Smart Chat group creation: atomic members, metadata, avatar access and info permissions.
alter table public.group_settings
  add column if not exists description text not null default '',
  add column if not exists info_edit_policy text not null default 'admins_only';

alter table public.group_settings
  drop constraint if exists group_settings_description_length_check,
  drop constraint if exists group_settings_info_edit_policy_check;

alter table public.group_settings
  add constraint group_settings_description_length_check
    check (char_length(description) <= 500),
  add constraint group_settings_info_edit_policy_check
    check (info_edit_policy in ('admins_only', 'everyone'));

create or replace function public.create_smartchat_group_complete(
  p_group_id uuid,
  p_title text,
  p_description text,
  p_photo_path text,
  p_participant_ids uuid[],
  p_visibility text,
  p_join_policy text,
  p_history_visibility text,
  p_message_policy text,
  p_info_edit_policy text,
  p_roster_visibility text,
  p_encryption_mode text,
  p_call_initiation text,
  p_call_mode text,
  p_recording_policy text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_participant_ids uuid[] := coalesce(p_participant_ids, '{}'::uuid[]);
  v_photo_prefix text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_group_id is null or p_title is null
     or char_length(btrim(p_title)) < 2
     or char_length(btrim(p_title)) > 70 then
    raise exception 'Group name must contain 2 to 70 characters' using errcode = '22023';
  end if;

  if char_length(coalesce(p_description, '')) > 500 then
    raise exception 'Group description must be 500 characters or fewer' using errcode = '22023';
  end if;

  if cardinality(v_participant_ids) < 1 then
    raise exception 'Choose at least one other participant' using errcode = '22023';
  end if;

  if cardinality(v_participant_ids) > 1023 then
    raise exception 'A group can contain at most 1024 members including its creator' using errcode = '22023';
  end if;

  if cardinality(v_participant_ids) <> (
    select count(distinct member_id)::integer
    from unnest(v_participant_ids) as members(member_id)
  ) then
    raise exception 'Duplicate group participants are not allowed' using errcode = '22023';
  end if;

  if v_user_id = any(v_participant_ids) then
    raise exception 'The group creator is added automatically' using errcode = '22023';
  end if;

  if exists (
    select 1
    from unnest(v_participant_ids) as members(member_id)
    left join auth.users u on u.id = members.member_id
    where u.id is null
  ) then
    raise exception 'One or more selected participants do not exist' using errcode = '22023';
  end if;

  if p_visibility is null or p_visibility not in ('private','public')
     or p_join_policy is null or p_join_policy not in ('instant','approval')
     or p_history_visibility is null or p_history_visibility not in ('all','new_only')
     or p_message_policy is null or p_message_policy not in ('everyone','admins_only')
     or p_info_edit_policy is null or p_info_edit_policy not in ('everyone','admins_only')
     or p_roster_visibility is null or p_roster_visibility not in ('members','public')
     or p_encryption_mode is null or p_encryption_mode not in ('server','e2ee')
     or p_call_initiation is null or p_call_initiation not in ('everyone','admins_only')
     or p_call_mode is null or p_call_mode not in ('interactive','live_stage','both')
     or p_recording_policy is null or p_recording_policy not in ('disabled','host_consent','admin_consent') then
    raise exception 'Invalid group settings' using errcode = '22023';
  end if;

  if p_encryption_mode = 'e2ee' then
    raise exception 'End-to-end encryption is not enabled yet; server-managed encryption is active' using errcode = '0A000';
  end if;

  if p_photo_path is not null then
    v_photo_prefix := v_user_id::text || '/groups/' || p_group_id::text || '/';
    if left(p_photo_path, char_length(v_photo_prefix)) <> v_photo_prefix
       or not exists (
         select 1 from storage.objects o
         where o.bucket_id = 'chat-media' and o.name = p_photo_path
       ) then
      raise exception 'Group photo upload could not be verified' using errcode = '22023';
    end if;
  end if;

  insert into public.conversations (id, type, title, photo_url, created_by)
  values (p_group_id, 'group', btrim(p_title), p_photo_path, v_user_id);

  insert into public.conversation_members (conversation_id, user_id, role, added_by)
  values (p_group_id, v_user_id, 'owner', v_user_id);

  insert into public.conversation_members (conversation_id, user_id, role, added_by)
  select p_group_id, member_id, 'member', v_user_id
  from unnest(v_participant_ids) as members(member_id);

  insert into public.group_settings (
    conversation_id, visibility, join_policy, history_visibility,
    message_policy, info_edit_policy, roster_visibility, encryption_mode,
    call_initiation, call_mode, recording_policy, description
  ) values (
    p_group_id, p_visibility, p_join_policy, p_history_visibility,
    p_message_policy, p_info_edit_policy, p_roster_visibility, 'server',
    p_call_initiation, p_call_mode, p_recording_policy, coalesce(btrim(p_description), '')
  );

  return p_group_id;
end;
$function$;

revoke all on function public.create_smartchat_group_complete(
  uuid,text,text,text,uuid[],text,text,text,text,text,text,text,text,text,text
) from public, anon;
grant execute on function public.create_smartchat_group_complete(
  uuid,text,text,text,uuid[],text,text,text,text,text,text,text,text,text,text
) to authenticated;

drop policy if exists "group members read group avatars" on storage.objects;
create policy "group members read group avatars"
on storage.objects for select to authenticated
using (
  bucket_id = 'chat-media'
  and (storage.foldername(name))[2] = 'groups'
  and case
    when split_part(name, '/', 3) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id = split_part(name, '/', 3)::uuid
        and cm.user_id = (select auth.uid())
    )
    else false
  end
);
