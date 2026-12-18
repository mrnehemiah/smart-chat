-- Smart Chat Groups Phase 1: atomic group creation and policy metadata.
-- Additive only. This file is committed to a feature branch; it is NOT applied to production.

create table if not exists public.group_settings (
  conversation_id uuid primary key references public.conversations(id) on delete cascade,
  visibility text not null default 'private'
    check (visibility in ('private','public')),
  join_policy text not null default 'approval'
    check (join_policy in ('instant','approval')),
  history_visibility text not null default 'all'
    check (history_visibility in ('all','new_only')),
  message_policy text not null default 'everyone'
    check (message_policy in ('everyone','admins_only')),
  roster_visibility text not null default 'members'
    check (roster_visibility in ('members','public')),
  encryption_mode text not null default 'server'
    check (encryption_mode in ('server','e2ee')),
  call_initiation text not null default 'everyone'
    check (call_initiation in ('everyone','admins_only')),
  call_mode text not null default 'interactive'
    check (call_mode in ('interactive','live_stage','both')),
  recording_policy text not null default 'disabled'
    check (recording_policy in ('disabled','host_consent','admin_consent')),
  created_at timestamptz not null default now()
);

create index if not exists group_settings_public_created_idx
  on public.group_settings (created_at desc)
  where visibility = 'public';

alter table public.group_settings enable row level security;

-- This migration depends on the existing, reviewed membership helper.
do $guard$
begin
  if to_regprocedure('private.is_conversation_member(uuid)') is null then
    raise exception 'Required helper private.is_conversation_member(uuid) is missing';
  end if;
end;
$guard$;

revoke all on table public.group_settings from anon, authenticated;
grant select on table public.group_settings to authenticated;
grant update (visibility, join_policy, history_visibility, message_policy, roster_visibility, call_initiation, call_mode, recording_policy) on table public.group_settings to authenticated;

drop policy if exists "Group settings visible to members or public" on public.group_settings;
create policy "Group settings visible to members or public"
on public.group_settings for select to authenticated
using (
  visibility = 'public'
  or private.is_conversation_member(conversation_id)
);

create or replace function private.is_conversation_admin(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $is_admin$
  select exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = (select auth.uid())
      and cm.role in ('owner','admin')
  );
$is_admin$;
revoke all on function private.is_conversation_admin(uuid) from public, anon;
grant execute on function private.is_conversation_admin(uuid) to authenticated;

drop policy if exists "Group admins update settings" on public.group_settings;
create policy "Group admins update settings"
on public.group_settings for update to authenticated
using (private.is_conversation_admin(conversation_id))
with check (private.is_conversation_admin(conversation_id));

create or replace function public.create_smartchat_group(
  p_title text,
  p_visibility text default 'private',
  p_join_policy text default 'approval',
  p_history_visibility text default 'all',
  p_message_policy text default 'everyone',
  p_roster_visibility text default 'members',
  p_encryption_mode text default 'server',
  p_call_initiation text default 'everyone',
  p_call_mode text default 'interactive',
  p_recording_policy text default 'disabled'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_conversation_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if p_title is null or char_length(btrim(p_title)) < 2 or char_length(btrim(p_title)) > 70 then
    raise exception 'Group name must contain 2 to 70 characters' using errcode = '22023';
  end if;
  if p_encryption_mode = 'e2ee' then
    raise exception 'E2EE is not enabled yet; it will be activated after Phase 4 key management is implemented' using errcode = '0A000';
  end if;
  if p_visibility not in ('private','public')
     or p_join_policy not in ('instant','approval')
     or p_history_visibility not in ('all','new_only')
     or p_message_policy not in ('everyone','admins_only')
     or p_roster_visibility not in ('members','public')
     or p_encryption_mode not in ('server','e2ee')
     or p_call_initiation not in ('everyone','admins_only')
     or p_call_mode not in ('interactive','live_stage','both')
     or p_recording_policy not in ('disabled','host_consent','admin_consent') then
    raise exception 'Invalid group settings' using errcode = '22023';
  end if;

  insert into public.conversations (type, title, created_by)
  values ('group', btrim(p_title), v_user_id)
  returning id into v_conversation_id;

  insert into public.conversation_members (conversation_id, user_id, role, added_by)
  values (v_conversation_id, v_user_id, 'owner', v_user_id);

  insert into public.group_settings (
    conversation_id, visibility, join_policy, history_visibility,
    message_policy, roster_visibility, encryption_mode, call_initiation,
    call_mode, recording_policy
  ) values (
    v_conversation_id, p_visibility, p_join_policy, p_history_visibility,
    p_message_policy, p_roster_visibility, p_encryption_mode, p_call_initiation,
    p_call_mode, p_recording_policy
  );

  return v_conversation_id;
end;
$$;

revoke all on function public.create_smartchat_group(
  text,text,text,text,text,text,text,text,text,text
) from public, anon;
grant execute on function public.create_smartchat_group(
  text,text,text,text,text,text,text,text,text,text
) to authenticated;

-- Prevent clients from bypassing the atomic group-creation RPC by inserting
-- a group conversation directly. Direct conversations retain their old path.
drop policy if exists "users create conversations" on public.conversations;
create policy "users create conversations"
on public.conversations for insert to authenticated
with check (
  created_by = (select auth.uid())
  and type = 'direct'
);

-- The first-member self-insert path is for direct conversations only.
-- Group creation inserts its owner atomically inside the SECURITY DEFINER RPC.
drop policy if exists "creator adds first member and members add others" on public.conversation_members;
create policy "creator adds first member and members add others"
on public.conversation_members for insert to authenticated
with check (
  (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_members.conversation_id
        and c.created_by = (select auth.uid())
        and c.type = 'direct'
    )
  )
  or (
    added_by = (select auth.uid())
    and private.is_conversation_member(conversation_id)
    and exists (
      select 1 from public.conversation_members mine
      where mine.conversation_id = conversation_members.conversation_id
        and mine.user_id = (select auth.uid())
        and mine.role in ('owner','admin')
    )
  )
);


-- Permission enforcement for the selected group settings. Direct chats without
-- a group_settings row retain their existing member-based behavior.
-- Reuse the is_conversation_admin(uuid) helper defined above.

drop policy if exists "members read conversations" on public.conversations;
create policy "members read conversations"
on public.conversations for select to authenticated
using (
  private.is_conversation_member(id)
  or exists (
    select 1 from public.group_settings gs
    where gs.conversation_id = conversations.id
      and gs.visibility = 'public'
  )
);

drop policy if exists "members see conversation roster" on public.conversation_members;
-- Never expose conversation_members.user_id to the public. A public roster
-- requires a separate, reviewed view exposing only approved profile fields.
-- Until that view exists, only current members may read the base roster table.
create policy "members see conversation roster"
on public.conversation_members for select to authenticated
using (private.is_conversation_member(conversation_id));

drop policy if exists "conversation members read messages" on public.messages;
create policy "conversation members read messages"
on public.messages for select to authenticated
using (
  private.is_conversation_member(conversation_id)
  and (
    not exists (
      select 1 from public.group_settings gs
      where gs.conversation_id = messages.conversation_id
        and gs.history_visibility = 'new_only'
    )
    or exists (
      select 1 from public.conversation_members cm
      where cm.conversation_id = messages.conversation_id
        and cm.user_id = (select auth.uid())
        and messages.created_at >= cm.joined_at
    )
  )
);

drop policy if exists "members send as themselves" on public.messages;
create policy "members send as themselves"
on public.messages for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and private.is_conversation_member(conversation_id)
  and (
    not exists (
      select 1 from public.group_settings gs
      where gs.conversation_id = messages.conversation_id
        and gs.message_policy = 'admins_only'
    )
    or private.is_conversation_admin(conversation_id)
  )
);
