-- Secure linked-device registry and short-lived pairing requests.
-- All access is mediated by the authenticated linked-device-pair Edge Function.
create table if not exists public.linked_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_fingerprint_hash text not null check (device_fingerprint_hash ~ '^[a-f0-9]{64}$'),
  device_name text not null,
  device_type text not null check (device_type in ('Desktop','Tablet')),
  browser text,
  platform text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (user_id, device_fingerprint_hash)
);
create index if not exists linked_devices_user_active_idx
  on public.linked_devices(user_id, last_seen_at desc) where revoked_at is null;

create table if not exists public.device_pairing_requests (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null check (code_hash ~ '^[a-f0-9]{64}$'),
  secret_hash text not null check (secret_hash ~ '^[a-f0-9]{64}$'),
  device_fingerprint_hash text not null check (device_fingerprint_hash ~ '^[a-f0-9]{64}$'),
  device_name text not null,
  device_type text not null check (device_type in ('Desktop','Tablet')),
  browser text,
  platform text,
  status text not null default 'pending'
    check (status in ('pending','approved','completing','completed','cancelled','expired')),
  approved_by uuid references auth.users(id) on delete cascade,
  device_id uuid references public.linked_devices(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  approved_at timestamptz,
  completed_at timestamptz,
  check (expires_at > created_at)
);
create index if not exists device_pairing_requests_expiry_idx
  on public.device_pairing_requests(expires_at) where status in ('pending','approved');

alter table public.linked_devices enable row level security;
alter table public.device_pairing_requests enable row level security;
revoke all on public.linked_devices from anon, authenticated;
revoke all on public.device_pairing_requests from anon, authenticated;
grant all on public.linked_devices to service_role;
grant all on public.device_pairing_requests to service_role;

comment on table public.linked_devices is
  'Linked browser/device registrations. Access only through linked-device-pair Edge Function.';
comment on table public.device_pairing_requests is
  'Short-lived one-time pairing challenges. Code and browser secret are stored only as SHA-256 hashes.';
