create table if not exists public.profile_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists profile_blocks_blocked_idx on public.profile_blocks(blocked_id);
alter table public.profile_blocks enable row level security;
drop policy if exists "Users can view their own blocks" on public.profile_blocks;
create policy "Users can view their own blocks" on public.profile_blocks for select to authenticated using (auth.uid() = blocker_id);
drop policy if exists "Users can block profiles" on public.profile_blocks;
create policy "Users can block profiles" on public.profile_blocks for insert to authenticated with check (auth.uid() = blocker_id);
drop policy if exists "Users can unblock profiles" on public.profile_blocks;
create policy "Users can unblock profiles" on public.profile_blocks for delete to authenticated using (auth.uid() = blocker_id);
grant select, insert, delete on public.profile_blocks to authenticated;

create table if not exists public.profile_follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index if not exists profile_follows_following_idx on public.profile_follows(following_id, created_at desc);
alter table public.profile_follows enable row level security;
drop policy if exists "Users can view profile follow relationships" on public.profile_follows;
create policy "Users can view profile follow relationships" on public.profile_follows for select to authenticated using (auth.uid() = follower_id or auth.uid() = following_id);
drop policy if exists "Users can follow profiles" on public.profile_follows;
create policy "Users can follow profiles" on public.profile_follows for insert to authenticated with check (
 auth.uid() = follower_id and not exists (
 select 1 from public.profile_blocks b where
 (b.blocker_id = follower_id and b.blocked_id = following_id) or
 (b.blocker_id = following_id and b.blocked_id = follower_id)
 ));
drop policy if exists "Users can unfollow profiles" on public.profile_follows;
create policy "Users can unfollow profiles" on public.profile_follows for delete to authenticated using (auth.uid() = follower_id);
grant select, insert, delete on public.profile_follows to authenticated;

create table if not exists public.profile_reports (
 id uuid primary key default gen_random_uuid(),
 reporter_id uuid not null references auth.users(id) on delete cascade,
 reported_user_id uuid not null references auth.users(id) on delete cascade,
 reason text not null check (reason in ('spam','harassment','impersonation','inappropriate_content','fake_profile','other')),
 details text not null default '' check (char_length(details) <= 2000),
 status text not null default 'pending' check (status in ('pending','reviewing','resolved','dismissed')),
 created_at timestamptz not null default now(),
 check (reporter_id <> reported_user_id)
);
create index if not exists profile_reports_review_idx on public.profile_reports(status, created_at desc);
create index if not exists profile_reports_reporter_idx on public.profile_reports(reporter_id, created_at desc);
alter table public.profile_reports enable row level security;
drop policy if exists "Users can submit profile reports" on public.profile_reports;
create policy "Users can submit profile reports" on public.profile_reports for insert to authenticated with check (auth.uid() = reporter_id);
drop policy if exists "Users can view own profile reports" on public.profile_reports;
create policy "Users can view own profile reports" on public.profile_reports for select to authenticated using (auth.uid() = reporter_id or (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
grant select, insert on public.profile_reports to authenticated;

create or replace function public.get_profile_social_summary(p_target_user_id uuid)
returns table (follower_count bigint, following_count bigint, is_following boolean, is_followed_by boolean, is_blocked_by_me boolean, has_blocked_me boolean, mutual_groups_count bigint)
language sql stable security definer set search_path = ''
as $$
 select
  (select count(*) from public.profile_follows f where f.following_id=p_target_user_id),
  (select count(*) from public.profile_follows f where f.follower_id=p_target_user_id),
  exists(select 1 from public.profile_follows f where f.follower_id=auth.uid() and f.following_id=p_target_user_id),
  exists(select 1 from public.profile_follows f where f.follower_id=p_target_user_id and f.following_id=auth.uid()),
  exists(select 1 from public.profile_blocks b where b.blocker_id=auth.uid() and b.blocked_id=p_target_user_id),
  exists(select 1 from public.profile_blocks b where b.blocker_id=p_target_user_id and b.blocked_id=auth.uid()),
  (select count(*) from public.conversation_members mine
   join public.conversation_members theirs on theirs.conversation_id=mine.conversation_id
   join public.conversations c on c.id=mine.conversation_id
   where mine.user_id=auth.uid() and theirs.user_id=p_target_user_id and c.type='group')
 where auth.uid() is not null and p_target_user_id is not null;
$$;
revoke all on function public.get_profile_social_summary(uuid) from public, anon;
grant execute on function public.get_profile_social_summary(uuid) to authenticated;

create or replace function public.submit_profile_report(p_reported_user_id uuid,p_reason text,p_details text default '')
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_reported_user_id is null or p_reported_user_id=auth.uid() then raise exception 'Invalid profile'; end if;
 if p_reason not in ('spam','harassment','impersonation','inappropriate_content','fake_profile','other') then raise exception 'Invalid report reason'; end if;
 if char_length(coalesce(p_details,''))>2000 then raise exception 'Report details are too long'; end if;
 insert into public.profile_reports(reporter_id,reported_user_id,reason,details)
 values(auth.uid(),p_reported_user_id,p_reason,coalesce(p_details,'')) returning id into v_id;
 return v_id;
end;
$$;
revoke all on function public.submit_profile_report(uuid,text,text) from public, anon;
grant execute on function public.submit_profile_report(uuid,text,text) to authenticated;
