-- Prevent users from promoting themselves by editing their own membership row.
-- Members may only update their own personal mute/archive preferences.
-- Role changes must go through a separately audited owner/admin RPC.

revoke update on table public.conversation_members from authenticated;
grant update (muted_until, archived_at)
  on table public.conversation_members to authenticated;

-- Keep row-level ownership enforcement for the two permitted self-service fields.
drop policy if exists "members update own membership" on public.conversation_members;
create policy "members update own membership"
on public.conversation_members
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));
