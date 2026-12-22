-- Central ZUNE system notifications for Smart Chat.
-- Additive only. Review and apply manually; never auto-deployed.
create table if not exists public.zune_identity_links (
  id uuid primary key default gen_random_uuid(),
  smart_chat_user_id uuid not null references auth.users(id) on delete cascade,
  zune_user_id uuid not null,
  linked_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists zune_identity_links_active_chat_uidx
  on public.zune_identity_links(smart_chat_user_id) where revoked_at is null;
create unique index if not exists zune_identity_links_active_zune_uidx
  on public.zune_identity_links(zune_user_id) where revoked_at is null;
create index if not exists zune_identity_links_active_zune_idx
  on public.zune_identity_links(zune_user_id) where revoked_at is null;
alter table public.zune_identity_links enable row level security;
revoke all on public.zune_identity_links from anon, authenticated, public;
grant select on public.zune_identity_links to authenticated;
grant all on public.zune_identity_links to service_role;
drop policy if exists "Users can view their own ZUNE link" on public.zune_identity_links;
create policy "Users can view their own ZUNE link"
  on public.zune_identity_links for select to authenticated
  using (smart_chat_user_id = (select auth.uid()));

create table if not exists public.zune_system_notifications (
  id uuid primary key default gen_random_uuid(),
  source_app text not null check (source_app in ('marketplace','admin','seller','delivery','account','music')),
  source_event_id text not null check (char_length(source_event_id) between 1 and 160),
  recipient_zune_user_id uuid not null,
  recipient_id uuid references auth.users(id) on delete set null,
  event_type text not null check (char_length(event_type) between 2 and 80),
  category text not null check (category in ('orders','payments','delivery','account','security','seller','admin','music','promotions','support','system')),
  priority text not null default 'normal' check (priority in ('normal','important','security')),
  title_sw text not null check (char_length(title_sw) between 1 and 160),
  body_sw text not null default '' check (char_length(body_sw) <= 1200),
  title_en text not null check (char_length(title_en) between 1 and 160),
  body_en text not null default '' check (char_length(body_en) <= 1200),
  action_path text not null default '/smart-chat/home.html' check (char_length(action_path) <= 500),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique(source_app, source_event_id)
);
create index if not exists zune_system_notifications_recipient_created_idx
  on public.zune_system_notifications(recipient_id, created_at desc);
create index if not exists zune_system_notifications_pending_link_idx
  on public.zune_system_notifications(recipient_zune_user_id, created_at)
  where recipient_id is null;
create index if not exists zune_system_notifications_unread_idx
  on public.zune_system_notifications(recipient_id, created_at desc) where read_at is null;
alter table public.zune_system_notifications enable row level security;
revoke all on public.zune_system_notifications from anon, public;
grant select, update on public.zune_system_notifications to authenticated;
grant all on public.zune_system_notifications to service_role;
drop policy if exists "Users read their ZUNE system notifications" on public.zune_system_notifications;
create policy "Users read their ZUNE system notifications"
  on public.zune_system_notifications for select to authenticated
  using (recipient_id = (select auth.uid()));
drop policy if exists "Users mark their ZUNE system notifications read" on public.zune_system_notifications;
create policy "Users mark their ZUNE system notifications read"
  on public.zune_system_notifications for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));
-- Column-level update grant prevents clients changing payload/recipient/source fields.
revoke update on public.zune_system_notifications from authenticated;
grant update (read_at) on public.zune_system_notifications to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'zune_system_notifications'
     ) then
    alter publication supabase_realtime add table public.zune_system_notifications;
  end if;
end $$;
