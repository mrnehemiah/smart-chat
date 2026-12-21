create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null check (length(endpoint) between 1 and 2048),
  keys jsonb not null check (
    jsonb_typeof(keys) = 'object'
    and jsonb_typeof(keys->'p256dh') = 'string'
    and jsonb_typeof(keys->'auth') = 'string'
  ),
  device_name text not null default 'Browser device' check (length(device_name) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  constraint push_subscriptions_user_endpoint_key unique (user_id, endpoint)
);

create index if not exists push_subscriptions_active_user_idx
  on public.push_subscriptions (user_id, last_seen_at desc)
  where revoked_at is null;

alter table public.push_subscriptions enable row level security;
revoke all on table public.push_subscriptions from anon, authenticated;
grant all on table public.push_subscriptions to service_role;

comment on table public.push_subscriptions is
  'Web Push endpoints owned by authenticated Smart Chat users. Accessed only by the push-notifications Edge Function using service_role.';
