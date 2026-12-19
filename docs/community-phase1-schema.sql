-- ZUNE SmartChat Community Phase 1 schema proposal.
-- REVIEW ONLY: do not run against production until explicitly approved.
-- Apply through a reviewed Supabase migration after verifying the target project and existing RLS conventions.
create table if not exists public.community_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 70),
  description text not null default '' check (char_length(description) <= 500),
  visibility text not null default 'public' check (visibility in ('public','private')),
  join_policy text not null default 'instant' check (join_policy in ('instant','approval')),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.community_members (
  community_id uuid not null references public.community_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','moderator','member')),
  status text not null default 'active' check (status in ('active','pending','banned','left')),
  joined_at timestamptz not null default now(),
  primary key (community_id,user_id)
);
create table if not exists public.community_channels (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.community_groups(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 50),
  description text not null default '' check (char_length(description) <= 240),
  slug text not null,
  channel_type text not null default 'chat' check (channel_type in ('chat','announcement','qa','news')),
  sort_order integer not null default 0,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (community_id,slug)
);
create table if not exists public.channel_permissions (
  channel_id uuid not null references public.community_channels(id) on delete cascade,
  role text not null check (role in ('owner','admin','moderator','member')),
  can_send boolean not null default true,
  can_pin boolean not null default false,
  can_delete_others boolean not null default false,
  can_manage_members boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (channel_id,role)
);
create table if not exists public.channel_messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.community_channels(id) on delete cascade,
  sender_id uuid not null references auth.users(id),
  body text not null check (char_length(body) between 1 and 4000),
  pinned_at timestamptz,
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.community_join_requests (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.community_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  unique (community_id,user_id)
);
create table if not exists public.community_reports (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.community_groups(id) on delete cascade,
  reporter_id uuid not null references auth.users(id),
  target_type text not null check (target_type in ('community','channel','message','member')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 3 and 500),
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now()
);
create table if not exists public.community_bans (
  community_id uuid not null references public.community_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  banned_by uuid not null references auth.users(id),
  reason text not null default '',
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (community_id,user_id)
);
create table if not exists public.community_audit_logs (
  id bigint generated always as identity primary key,
  community_id uuid not null references public.community_groups(id) on delete cascade,
  actor_id uuid references auth.users(id),
  action text not null,
  target_type text,
  target_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table if not exists public.community_invites (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.community_groups(id) on delete cascade,
  token_hash text not null unique,
  created_by uuid not null references auth.users(id),
  expires_at timestamptz,
  max_uses integer,
  uses integer not null default 0,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
-- RLS, policies, RPCs, indexes, seed channels, rate limiting and grants are deliberately
-- not included in this review draft. They must be designed against the actual current policies
-- before this schema can safely be enabled in the production project.
