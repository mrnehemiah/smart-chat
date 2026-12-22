create or replace function private.enforce_profile_block_relationship()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.profile_blocks b
    where (b.blocker_id = new.follower_id and b.blocked_id = new.following_id)
       or (b.blocker_id = new.following_id and b.blocked_id = new.follower_id)) then
    raise exception 'Following is unavailable because one account has blocked the other';
  end if;
  return new;
end;
$$;
drop trigger if exists profile_follows_respect_blocks on public.profile_follows;
create trigger profile_follows_respect_blocks before insert on public.profile_follows
for each row execute function private.enforce_profile_block_relationship();

create or replace function private.remove_follows_when_blocked()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.profile_follows
  where (follower_id = new.blocker_id and following_id = new.blocked_id)
     or (follower_id = new.blocked_id and following_id = new.blocker_id);
  return new;
end;
$$;
drop trigger if exists profile_blocks_remove_follow_relationships on public.profile_blocks;
create trigger profile_blocks_remove_follow_relationships after insert on public.profile_blocks
for each row execute function private.remove_follows_when_blocked();
revoke all on function private.enforce_profile_block_relationship() from public, anon, authenticated;
revoke all on function private.remove_follows_when_blocked() from public, anon, authenticated;