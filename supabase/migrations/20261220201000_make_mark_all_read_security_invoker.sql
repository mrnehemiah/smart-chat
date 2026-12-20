-- Avoid SECURITY DEFINER for mark-all-read: existing receipt RLS policies
-- already allow a signed-in member to update only their own receipts.
create or replace function public.mark_all_messages_read()
returns integer language plpgsql security invoker set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_count integer := 0;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  insert into public.message_receipts(message_id, user_id, delivered_at, read_at)
  select m.id, v_uid, now(), now()
  from public.messages m
  join public.conversation_members cm on cm.conversation_id = m.conversation_id and cm.user_id = v_uid
  where m.sender_id <> v_uid and m.deleted_at is null
  on conflict (message_id, user_id) do update set
    delivered_at = coalesce(public.message_receipts.delivered_at, excluded.delivered_at),
    read_at = coalesce(public.message_receipts.read_at, excluded.read_at);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.mark_all_messages_read() from public, anon;
grant execute on function public.mark_all_messages_read() to authenticated;
