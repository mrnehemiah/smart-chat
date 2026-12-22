-- Secure audit trail for dual-authenticated ZUNE / Smart Chat account linking.
create table if not exists public.zune_identity_link_audit (
  id uuid primary key default gen_random_uuid(),
  smart_chat_user_id uuid not null,
  zune_user_id uuid not null,
  action text not null check (action in ('linked','unlinked')),
  created_at timestamptz not null default now()
);
create index if not exists zune_identity_link_audit_created_idx
  on public.zune_identity_link_audit(created_at desc);
alter table public.zune_identity_link_audit enable row level security;
revoke all on public.zune_identity_link_audit from public, anon, authenticated;
grant all on public.zune_identity_link_audit to service_role;
