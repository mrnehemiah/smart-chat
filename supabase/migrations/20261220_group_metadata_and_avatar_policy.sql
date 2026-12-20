-- Smart Chat group metadata and private group avatar access.
-- Staged migration: review and approve before applying to production.
alter table public.group_settings
  add column if not exists description text
  check (description is null or char_length(description) <= 500);

drop policy if exists "group avatars readable by members" on storage.objects;
create policy "group avatars readable by members"
on storage.objects for select to authenticated
using (
  bucket_id = 'chat-media'
  and (storage.foldername(name))[2] = 'groups'
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = ((storage.foldername(name))[3])::uuid
      and cm.user_id = auth.uid()
  )
);
